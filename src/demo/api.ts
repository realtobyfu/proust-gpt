import manifest from 'virtual:demo-manifest';
import { ChapterNav, PASSAGES_PER_PAGE, ReadApi, ReadPassage } from '../api/types';
import { displayName } from '../utils/frenchNames';
import { ChapterFile, fetchChapterFile } from './chapterFile';
import type { SearchReply, SearchRequest, SearchResults } from './searchWorker';
import type { SearchLanguage } from './search';

/** Absolute, because the search worker resolves addresses from its own folder. */
const dataUrl = (path: string) => new URL(import.meta.env.BASE_URL + path, document.baseURI).href;

const chapters = manifest.volumes.flatMap(v =>
  v.chapters.map(c => ({ ...c, volume: v.volume, volumeName: v.name, frenchOnly: v.frenchOnly })),
);

export const isFrenchOnly = (volume: number) => manifest.volumes.some(v => v.volume === volume && v.frenchOnly);

const files = new Map<string, Promise<ChapterFile>>();

function loadFile(path: string): Promise<ChapterFile> {
  let file = files.get(path);
  if (!file) {
    file = fetchChapterFile(dataUrl(path));
    files.set(path, file);
    file.catch(() => files.delete(path)); // a failed download can be tried again
  }
  return file;
}

const asNav = (chapter?: { volume: number; name: string }): ChapterNav | null =>
  chapter ? { volume: chapter.volume, chapter: chapter.name } : null;

const pathSteps = manifest.paths.flatMap(path => path.steps);
const madeleine = pathSteps.find(step => step.title.en === 'The madeleine') ?? pathSteps[0];

/** Reads the book from the static files next to the page. */
export const readApi: ReadApi = {
  startAt: {
    volume: madeleine.volume,
    chapter: madeleine.chapter,
    page: madeleine.page,
    passageIndex: madeleine.index,
  },

  hasFrenchOnly: manifest.volumes.some(v => v.frenchOnly),

  getToc: async lang => manifest.volumes.map(v => ({
    volume: v.volume,
    volume_name: displayName(v.name, lang),
    chapter_count: v.chapters.length,
    french_only: v.frenchOnly,
    total_passages: v.chapters.reduce((sum, c) => sum + c.count, 0),
    chapters: v.chapters.map(c => ({
      name: c.name,
      display_name: displayName(c.name, lang),
      passage_count: c.count,
      first_index: c.first,
      last_index: c.last,
    })),
  })),

  getChapter: async (volume, chapter, page, lang) => {
    const at = chapters.findIndex(c => c.volume === volume && c.name === chapter);
    if (at < 0) throw new Error(`No chapter "${chapter}" in volume ${volume}`);
    const found = chapters[at];

    // English is always needed: it stands in where the French is missing.
    const [en, fr] = await Promise.all([
      loadFile(found.en ?? found.fr),
      lang === 'en' ? null : loadFile(found.fr),
    ]);

    const from = page * PASSAGES_PER_PAGE;
    const passages = en.index.slice(from, from + PASSAGES_PER_PAGE).map((index, i): ReadPassage => {
      const english = en.text[from + i];
      const french = fr?.text[from + i];
      const passage = { book: found.volumeName, chapter: found.name, volume, index, text: english };
      if (found.frenchOnly) return passage; // `en` holds the French here
      if (lang === 'both') return { ...passage, text_fr: french };
      if (lang === 'fr') return { ...passage, text: french || english, text_unavailable: !french };
      return passage;
    });

    const nameLang = lang === 'en' && !found.frenchOnly ? 'en' : 'fr';
    return {
      passages,
      total_in_chapter: found.count,
      volume_name: displayName(found.volumeName, nameLang),
      chapter_name: displayName(found.name, nameLang),
      chapter_name_en: displayName(found.name, 'en'),
      french_only: found.frenchOnly,
      prev_chapter: asNav(chapters[at - 1]),
      next_chapter: asNav(chapters[at + 1]),
    };
  },

  locate: async index => {
    const chapter = chapters.find(c => index >= c.first && index <= c.last);
    const position = chapter ? (await loadFile(chapter.en ?? chapter.fr)).index.indexOf(index) : -1;
    if (!chapter || position < 0) throw new Error(`No passage ${index}`);
    return {
      volume: chapter.volume,
      chapter: chapter.name,
      page: Math.floor(position / PASSAGES_PER_PAGE),
      passageIndex: index,
    };
  },

  getPaths: async lang => {
    const pick = (text: { en: string; fr: string }) => (lang === 'fr' ? text.fr : text.en);
    return manifest.paths.map(path => ({
      id: path.id,
      title: pick(path.title),
      description: pick(path.description),
      steps: path.steps.map(step => ({
        title: pick(step.title),
        description: pick(step.description),
        location: { volume: step.volume, chapter: step.chapter, page: step.page, passageIndex: step.index, french_only: isFrenchOnly(step.volume) },
      })),
    }));
  },
};

// ── Search ────────────────────────────────────────────────────────────────────

let worker: Worker | null = null;
let requestId = 0;

/**
 * Search the whole book in one language. The first search in a language
 * downloads its text; later ones are immediate. A newer search replaces an
 * older one, whose promise then never settles.
 */
export function searchPassages(
  query: string,
  lang: SearchLanguage,
  limit: number,
  onProgress: (loaded: number, total: number) => void,
): Promise<SearchResults> {
  worker ??= new Worker(new URL('./searchWorker.ts', import.meta.url), { type: 'module' });
  const current = worker;
  const id = ++requestId;

  return new Promise((resolve, reject) => {
    current.onmessage = ({ data }: MessageEvent<SearchReply>) => {
      if (data.id !== id) return;
      if (data.type === 'progress') onProgress(data.loaded, data.total);
      else if (data.type === 'results') resolve(data.results);
      else reject(new Error('Search failed'));
    };
    current.onerror = () => {
      worker = null; // the script itself did not load
      reject(new Error('Search could not start'));
    };
    const request: SearchRequest = {
      id,
      lang,
      query,
      limit,
      pageSize: PASSAGES_PER_PAGE,
      sources: chapters.flatMap(c => {
        const file = c[lang];
        return file ? [{ url: dataUrl(file), volume: c.volume, chapter: c.name }] : [];
      }),
    };
    current.postMessage(request);
  });
}
