/**
 * Word search over the passages, in the browser.
 *
 * This matches words, not meanings. Text is lower-cased, accents are dropped
 * and common endings removed. A single word lists every passage that has it, in
 * the order of the book. Several words are ranked with BM25, and passages that
 * contain the whole query word for word come first.
 */

export type SearchLanguage = 'en' | 'fr';

export interface IndexedPassage {
  index: number;
  volume: number;
  chapter: string;
  page: number;
  text: string;
}

export interface SearchResult {
  passages: IndexedPassage[];
  /** How many passages match, when that is a meaningful number. */
  total: number | null;
}

export interface Segment {
  text: string;
  hit: boolean;
}

const STOP_WORDS: Record<SearchLanguage, Set<string>> = {
  en: new Set(
    `a about above after again all also am an and any are as at be because been before being but by can could
    did do does doing don down during each few for from had has have having he her here hers herself him himself
    his how i if in into is it its itself just ll me more most my myself no nor not now of off on once only or
    other our ours out over own re s same shall she should so some such t than that the their theirs them then
    there these they this those through to too under until up us ve very was we were what when where which while
    who whom why will with would you your yours
    describe explain find passage passages proust scene show tell`.split(/\s+/),
  ),
  fr: new Set(
    `a ai ainsi alors as au aucun aussi autre aux avaient avait avec avoir c car ce ceci cela celle celles celui
    ces cet cette ceux chaque chez ci comme comment d dans de des donc dont du elle elles en encore entre est et
    etaient etait etant ete etes etre eu eut fut ici il ils j je jusqu l la le les leur leurs lorsqu lui m ma mais
    me meme memes mes moi mon n ne ni nos notre nous on ont ou par parce pas plus pour pourquoi puis puisqu qu
    quand que quel quelle quelles quels qui quoi s sa sans se sera ses si soi son sont sous sur t ta te tes toi
    ton tous tout toute toutes tres tu un une vers vos votre vous y
    decrire decrivez expliquez montre montrez parlez passage passages proust scene trouver`.split(/\s+/),
  ),
};

/** Lower-case, without accents or ligatures. */
function fold(word: string): string {
  return word
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

function stemEnglish(word: string): string {
  let w = word;
  if (w.length > 4 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  const verb = /^(.*[aeiouy].*)(ing|ed)$/.exec(w);
  if (verb && verb[1].length >= 3) {
    w = verb[1].replace(/([bdfgmnprt])\1$/, '$1');
  }
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith('y')) w = `${w.slice(0, -1)}i`;
  return w;
}

/** Savoy's minimal French stemmer: plurals, then final r, e and doubled letters. */
function stemFrench(word: string): string {
  if (word.length < 5) return word;
  let w = word;
  if (w.endsWith('x')) w = w.endsWith('aux') ? `${w.slice(0, -2)}l` : w.slice(0, -1);
  if (w.endsWith('s')) w = w.slice(0, -1);
  if (w.endsWith('r')) w = w.slice(0, -1);
  if (w.endsWith('e')) w = w.slice(0, -1);
  if (w.endsWith('e')) w = w.slice(0, -1);
  return w.replace(/(\p{L})\1$/u, '$1');
}

interface Token {
  word: string;
  start: number;
  end: number;
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
    tokens.push({ word: fold(match[0]), start: match.index!, end: match.index! + match[0].length });
  }
  return tokens;
}

const stem = (word: string, lang: SearchLanguage) => (lang === 'fr' ? stemFrench(word) : stemEnglish(word));

/** Distinct search terms of a query, without the words that carry no meaning. */
export function queryTerms(query: string, lang: SearchLanguage): string[] {
  const words = tokenize(query).map(t => t.word).filter(w => !STOP_WORDS[lang].has(w));
  return [...new Set(words.map(w => stem(w, lang)))];
}

const K1 = 1.2;
const B = 0.75;
const PHRASE_WORDS = 3;
/** Beyond this, a ranked list has only stray matches left. */
const MAX_RANKED = 50;

export class PassageIndex {
  private passages: IndexedPassage[] = [];
  private lengths: number[] = [];
  private totalLength = 0;
  /** Folded words joined by spaces, for word-for-word matches. */
  private plain: string[] = [];
  /** term -> [passage position, count, passage position, count, ...] */
  private postings = new Map<string, number[]>();

  constructor(readonly lang: SearchLanguage) {}

  get size() {
    return this.passages.length;
  }

  add(passage: IndexedPassage): void {
    if (!passage.text) return;
    const id = this.passages.length;
    const words = tokenize(passage.text).map(t => t.word);
    const counts = new Map<string, number>();
    let length = 0;
    for (const word of words) {
      if (STOP_WORDS[this.lang].has(word)) continue;
      const term = stem(word, this.lang);
      counts.set(term, (counts.get(term) || 0) + 1);
      length += 1;
    }
    for (const [term, count] of counts) {
      const list = this.postings.get(term);
      if (list) list.push(id, count);
      else this.postings.set(term, [id, count]);
    }
    this.passages.push(passage);
    this.lengths.push(length);
    this.totalLength += length;
    this.plain.push(` ${words.join(' ')} `);
  }

  /** Words in quotation marks must appear exactly. */
  search(query: string, limit: number): SearchResult {
    const quoted = /^\s*["“«]\s*(.+?)\s*["”»]\s*$/.exec(query);
    const words = tokenize(query).map(t => t.word);
    const phrase = ` ${words.join(' ')} `;
    const scores = new Map<number, number>();
    const n = this.passages.length;
    if (n === 0 || words.length === 0) return { passages: [], total: 0 };
    const averageLength = this.totalLength / n || 1;

    const terms = queryTerms(query, this.lang);
    const matched = new Map<number, number>();
    for (const term of terms) {
      const list = this.postings.get(term);
      if (!list) continue;
      const documents = list.length / 2;
      const idf = Math.log(1 + (n - documents + 0.5) / (documents + 0.5));
      for (let i = 0; i < list.length; i += 2) {
        const id = list[i];
        const count = list[i + 1];
        const norm = K1 * (1 - B + (B * this.lengths[id]) / averageLength);
        scores.set(id, (scores.get(id) || 0) + (idf * count * (K1 + 1)) / (count + norm));
        matched.set(id, (matched.get(id) || 0) + 1);
      }
    }
    // A passage with all the words should beat one that repeats a single word.
    for (const [id, score] of scores) {
      scores.set(id, score * (0.5 + 0.5 * (matched.get(id)! / terms.length)));
    }

    // Only very common words, which are not indexed: look for them as written.
    const common = terms.length === 0;
    if (quoted || common || words.length >= PHRASE_WORDS) {
      this.plain.forEach((text, id) => {
        const found = text.includes(phrase);
        if (found) scores.set(id, (scores.get(id) || 0) + 1000);
        else if (quoted) scores.delete(id);
      });
    }

    const inBookOrder = quoted !== null || common || words.length === 1;
    const ids = [...scores.keys()];
    const byIndex = (a: number, b: number) => this.passages[a].index - this.passages[b].index;
    ids.sort(inBookOrder ? byIndex : (a, b) => scores.get(b)! - scores.get(a)! || byIndex(a, b));
    return {
      passages: ids.slice(0, inBookOrder ? limit : Math.min(limit, MAX_RANKED)).map(id => this.passages[id]),
      total: inBookOrder ? ids.length : null,
    };
  }
}

const EXCERPT_LENGTH = 420;

/** The part of a passage with the most matches, cut between words, with hits marked. */
export function excerpt(text: string, query: string, lang: SearchLanguage): Segment[] {
  const clean = text.replace(/\*/g, '');
  const terms = new Set(queryTerms(query, lang));
  const tokens = tokenize(clean);
  const asWritten = new Set(terms.size ? [] : tokenize(query).map(t => t.word));
  const hits = tokens.filter(t =>
    asWritten.has(t.word) || (!STOP_WORDS[lang].has(t.word) && terms.has(stem(t.word, lang))));

  let start = 0;
  let end = clean.length;
  if (clean.length > EXCERPT_LENGTH) {
    let best = 0;
    for (const hit of hits) {
      const inside = hits.filter(h => h.start >= hit.start && h.end <= hit.start + EXCERPT_LENGTH * 0.7).length;
      if (inside > best) {
        best = inside;
        start = Math.max(0, hit.start - EXCERPT_LENGTH * 0.25);
      }
    }
    start = Math.min(start, clean.length - EXCERPT_LENGTH);
    end = start + EXCERPT_LENGTH;
    if (start > 0) start = tokens.find(t => t.start >= start)!.start;
    if (end < clean.length) end = tokens.filter(t => t.end <= end).pop()!.end;
  }

  const segments: Segment[] = [];
  const push = (value: string, hit: boolean) => {
    if (value) segments.push({ text: value, hit });
  };
  push(start > 0 ? '… ' : '', false);
  let cursor = start;
  for (const hit of hits) {
    if (hit.start < start || hit.end > end) continue;
    push(clean.slice(cursor, hit.start), false);
    push(clean.slice(hit.start, hit.end), true);
    cursor = hit.end;
  }
  push(clean.slice(cursor, end) + (end < clean.length ? ' …' : ''), false);
  return segments;
}
