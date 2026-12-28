/** What the reading pages need from the book, wherever it is served from. */

export const PASSAGES_PER_PAGE = 20;

export type TextLanguage = 'en' | 'fr' | 'both';

export interface ReadPassage {
  book: string;
  chapter: string;
  text: string;
  text_fr?: string | null;
  /** The French was asked for and is missing; `text` is the English instead. */
  text_unavailable?: boolean;
  volume: number;
  index: number;
}

export interface ChapterNav {
  volume: number;
  chapter: string;
}

export interface ChapterPage {
  passages: ReadPassage[];
  total_in_chapter: number;
  volume_name: string;
  chapter_name: string;
  chapter_name_en?: string;
  /** The English of this volume is not offered here; `text` is the French. */
  french_only?: boolean;
  prev_chapter: ChapterNav | null;
  next_chapter: ChapterNav | null;
}

export interface Volume {
  volume: number;
  volume_name: string;
  chapter_count: number;
  total_passages: number;
  /** Its English is not offered here. */
  french_only?: boolean;
  chapters: {
    name: string;
    display_name?: string;
    passage_count: number;
    first_index: number;
    last_index: number;
  }[];
}

export interface PassageLocation {
  volume: number;
  chapter: string;
  page: number;
  /** Scrolls to this passage and highlights it. */
  passageIndex?: number;
  french_only?: boolean;
}

export interface PathStep {
  title: string;
  description?: string;
  /** Opens the reader at this passage. */
  location?: PassageLocation;
  /** Otherwise, the question to send to Explore. */
  prompt?: string;
}

export interface ReadingPath {
  id: string;
  title: string;
  description: string;
  duration?: string;
  difficulty?: string;
  steps: PathStep[];
}

export interface ReadApi {
  /** Where "start here" on the first page leads. */
  startAt: PassageLocation;
  /** Some volumes are offered in French only. */
  hasFrenchOnly?: boolean;
  getToc(lang: string): Promise<Volume[]>;
  getChapter(volume: number, chapter: string, page: number, lang: TextLanguage): Promise<ChapterPage>;
  locate(index: number): Promise<PassageLocation>;
  getPaths(lang: string): Promise<ReadingPath[]>;
}

/** Address of the reader at a passage. */
export function readUrl({ volume, chapter, page, passageIndex }: PassageLocation): string {
  const params = new URLSearchParams({ volume: volume.toString(), chapter, page: page.toString() });
  if (passageIndex != null) params.set('passageIndex', passageIndex.toString());
  return `/read?${params}`;
}
