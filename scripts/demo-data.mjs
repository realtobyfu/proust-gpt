/**
 * Data for the browser-only demo (`npm run build:demo`).
 *
 * Reads backend/parsed_clean_bilingual.json, the same file the API serves, and
 * splits it into one gzipped file per chapter and language so a visitor only
 * downloads the chapter they open. The table of contents and the reading paths
 * are small enough to go straight into the JavaScript bundle, through the
 * virtual module `virtual:demo-manifest`.
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const CORPUS = new URL('../backend/parsed_clean_bilingual.json', import.meta.url);
const PATHS = new URL('./demo-paths.json', import.meta.url);

// Must match PASSAGES_PER_PAGE in src/api.ts.
export const PASSAGES_PER_PAGE = 20;

const VIRTUAL_ID = 'virtual:demo-manifest';

/**
 * Volumes whose English is left out of the public demo. Stephen Hudson's translation
 * of the last volume was published in 1931, so its US copyright runs through 2026.
 * From 1 January 2027: empty this list, run `npm run build:demo` and commit demo/.
 */
export const FRENCH_ONLY = [7];

/** Line breaks inside a passage come from the source files, not from Proust. */
const tidy = text => (text || '').replace(/\s+/g, ' ').trim();

export function buildDemoData(corpus, pathDefinitions, frenchOnly = FRENCH_ONLY) {
  /** @type {Map<string, Uint8Array>} */
  const files = new Map();
  const volumes = [];
  const located = [];
  let previousIndex = -Infinity;

  for (const p of corpus) {
    if (!(p.index > previousIndex)) {
      throw new Error(`Passage indices must increase: ${p.index} follows ${previousIndex}`);
    }
    previousIndex = p.index;

    // Blank in both languages: the number is kept in the corpus, but there is nothing to read.
    if (!tidy(p.text) && !tidy(p.text_fr)) continue;

    let volume = volumes.find(v => v.volume === p.volume);
    if (!volume) volumes.push(volume = { volume: p.volume, name: p.book, chapters: [] });
    let chapter = volume.chapters.find(c => c.name === p.chapter);
    if (!chapter) volume.chapters.push(chapter = { name: p.chapter, passages: [] });

    const passage = { index: p.index, en: tidy(p.text), fr: tidy(p.text_fr) };
    located.push({
      ...passage,
      volume: p.volume,
      chapter: p.chapter,
      page: Math.floor(chapter.passages.length / PASSAGES_PER_PAGE),
    });
    chapter.passages.push(passage);
  }

  const addFile = (name, lang, passages) => {
    const json = JSON.stringify({ index: passages.map(p => p.index), text: passages.map(p => p[lang]) });
    // Hash the text, not the gzipped bytes: those differ between versions of Node.
    const hash = createHash('sha256').update(json).digest('hex').slice(0, 8);
    const body = gzipSync(json, { level: 9 });
    // Not named .gz: some servers would then decompress it for the browser and
    // others would not. The page always does it itself.
    const path = `data/${name}-${lang}-${hash}.bin`;
    files.set(path, body);
    return path;
  };

  const manifest = {
    totalPassages: located.length,
    withoutFrench: located.filter(p => p.en && !p.fr).length,
    volumes: volumes.map(v => ({
      volume: v.volume,
      name: v.name,
      frenchOnly: frenchOnly.includes(v.volume),
      chapters: v.chapters.map((c, i) => ({
        name: c.name,
        count: c.passages.length,
        first: c.passages[0].index,
        last: c.passages[c.passages.length - 1].index,
        ...(!frenchOnly.includes(v.volume) && { en: addFile(`v${v.volume}c${i + 1}`, 'en', c.passages) }),
        fr: addFile(`v${v.volume}c${i + 1}`, 'fr', c.passages),
      })),
    })),
    // Steps are pinned by a few words of the English text, not by number, so
    // they survive a renumbered corpus and fail loudly if the words are gone.
    paths: pathDefinitions.map(path => ({
      ...path,
      steps: path.steps.map(({ anchor, ...step }) => {
        const hits = located.filter(p => p.en.includes(anchor));
        if (hits.length !== 1) {
          throw new Error(`Reading path "${path.id}": ${hits.length} passages contain "${anchor}"`);
        }
        const { index, volume, chapter, page } = hits[0];
        return { ...step, index, volume, chapter, page };
      }),
    })),
  };

  return { manifest, files };
}

export function loadDemoData() {
  return buildDemoData(
    JSON.parse(readFileSync(CORPUS, 'utf8')),
    JSON.parse(readFileSync(PATHS, 'utf8')),
  );
}

/** Vite plugin: serves the data in dev, writes it into the output on build. */
export function demoData() {
  let data;
  const get = () => (data ??= loadDemoData());
  return {
    name: 'proust-demo-data',
    resolveId: id => (id === VIRTUAL_ID ? `\0${VIRTUAL_ID}` : undefined),
    load(id) {
      if (id !== `\0${VIRTUAL_ID}`) return undefined;
      return `export default ${JSON.stringify(get().manifest)}`;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const body = get().files.get((req.url || '').split('?')[0].replace(/^\//, ''));
        if (!body) return next();
        res.setHeader('Content-Type', 'application/octet-stream');
        res.end(body);
      });
    },
    generateBundle() {
      for (const [fileName, source] of get().files) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  };
}
