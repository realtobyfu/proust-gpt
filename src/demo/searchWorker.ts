/// <reference lib="webworker" />
import { fetchChapterFile } from './chapterFile';
import { excerpt, PassageIndex, SearchLanguage, Segment } from './search';

export interface SearchSource {
  url: string;
  volume: number;
  chapter: string;
}

export interface SearchRequest {
  id: number;
  lang: SearchLanguage;
  query: string;
  limit: number;
  pageSize: number;
  sources: SearchSource[];
}

export interface SearchHit {
  index: number;
  volume: number;
  chapter: string;
  page: number;
  segments: Segment[];
}

export interface SearchResults {
  hits: SearchHit[];
  /** All matches, for a list in the order of the book; null for a ranked list. */
  total: number | null;
}

export type SearchReply =
  | { id: number; type: 'progress'; loaded: number; total: number }
  | { id: number; type: 'results'; results: SearchResults }
  | { id: number; type: 'error' };

const indexes: Partial<Record<SearchLanguage, Promise<PassageIndex>>> = {};
const reply = (message: SearchReply) => self.postMessage(message);
let latest = 0;
let latestLang: SearchLanguage | undefined;

async function build({ lang, sources, pageSize }: SearchRequest): Promise<PassageIndex> {
  const index = new PassageIndex(lang);
  let loaded = 0;
  await Promise.all(sources.map(async source => {
    const file = await fetchChapterFile(source.url);
    file.text.forEach((text, i) => index.add({
      index: file.index[i],
      volume: source.volume,
      chapter: source.chapter,
      page: Math.floor(i / pageSize),
      text,
    }));
    loaded += 1;
    if (lang === latestLang) reply({ id: latest, type: 'progress', loaded, total: sources.length });
  }));
  return index;
}

self.onmessage = async ({ data }: MessageEvent<SearchRequest>) => {
  const { id, lang, query, limit } = data;
  latest = id;
  latestLang = lang;
  try {
    const index = await (indexes[lang] ??= build(data));
    if (id !== latest) return;
    const { passages, total } = index.search(query, limit);
    const hits = passages.map(({ text, ...where }) => ({
      ...where,
      segments: excerpt(text, query, lang),
    }));
    reply({ id, type: 'results', results: { hits, total } });
  } catch (error) {
    console.error('Search failed:', error);
    delete indexes[lang]; // so that trying again downloads it again
    reply({ id, type: 'error' });
  }
};
