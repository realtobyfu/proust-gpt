export interface ChapterFile {
  index: number[];
  text: string[];
}

/** Fetch one gzipped chapter file. Used by the page and by the search worker. */
export async function fetchChapterFile(url: string): Promise<ChapterFile> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status} for ${url}`);
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
