import { ChapterPage, PASSAGES_PER_PAGE, PassageLocation, ReadApi, ReadingPath, Volume } from './types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  const data = await res.json();
  if (data?.error) throw new Error(data.error);
  return data;
}

interface PathModule {
  title: string;
  description?: string;
  search_criteria?: { keywords?: string[] };
}

function buildPrompt(m: PathModule): string {
  const kw = m.search_criteria?.keywords?.filter(Boolean).join(', ');
  return `Show me the passage about ${m.title}${kw ? ` (${kw})` : ''}.`;
}

/** Reads the book from the FastAPI backend. */
export const readApi: ReadApi = {
  startAt: { volume: 1, chapter: 'Overture', page: 0 },

  getToc: lang => getJson<Volume[]>(`/api/read/toc?lang=${lang}`),

  getChapter: (volume, chapter, page, lang) => {
    const params = new URLSearchParams({
      volume: volume.toString(),
      chapter,
      offset: (page * PASSAGES_PER_PAGE).toString(),
      limit: PASSAGES_PER_PAGE.toString(),
      lang,
    });
    return getJson<ChapterPage>(`/api/read/chapter?${params}`);
  },

  locate: index => getJson<PassageLocation>(`/api/read/locate?index=${index}`),

  getPaths: async () => {
    const data = await getJson<{ paths?: Record<string, Omit<ReadingPath, 'steps'> & { modules?: PathModule[] }> }>(
      '/api/read/paths',
    );
    return Object.values(data.paths ?? {})
      .filter(path => path.modules?.length)
      .map(({ modules, ...path }) => ({
        ...path,
        steps: modules!.map(m => ({ title: m.title, description: m.description, prompt: buildPrompt(m) })),
      }));
  },
};
