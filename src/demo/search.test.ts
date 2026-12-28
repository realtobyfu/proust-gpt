import { describe, expect, it } from 'vitest';
import { excerpt, PassageIndex, SearchLanguage } from './search';

function indexOf(lang: SearchLanguage, texts: string[]) {
  const index = new PassageIndex(lang);
  texts.forEach((text, i) => index.add({ index: i + 1, volume: 1, chapter: 'Overture', page: 0, text }));
  return (query: string) => index.search(query, 10);
}
const ids = (result: ReturnType<ReturnType<typeof indexOf>>) => result.passages.map(p => p.index);

describe('search', () => {
  const english = indexOf('en', [
    'The hawthorns were in flower; she loved every hawthorn.',
    'He had a little phrase in mind.',
    'For a long time I used to go to bed early.',
    'The phrase of Vinteuil, the little phrase, returned.',
    '',
  ]);

  it('lists a single word in the order of the book, with the full count', () => {
    expect(ids(english('phrase'))).toEqual([2, 4]);
    expect(english('phrase').total).toBe(2);
  });

  it('matches singular and plural', () => {
    expect(ids(english('Hawthorn'))).toEqual([1]);
    expect(ids(english('hawthorns'))).toEqual([1]);
  });

  it('puts the passage with all the words first', () => {
    expect(ids(english("Vinteuil's little phrase"))[0]).toBe(4);
  });

  it('finds a remembered line, even one made of common words', () => {
    expect(ids(english('used to go to bed early'))[0]).toBe(3);
    expect(ids(english('for a long time I'))[0]).toBe(3);
  });

  it('takes quotation marks literally', () => {
    expect(ids(english('“the little phrase”'))).toEqual([4]);
    expect(ids(english('"phrase little"'))).toEqual([]);
  });

  it('returns nothing for an unknown word or no words', () => {
    expect(ids(english('telescope'))).toEqual([]);
    expect(ids(english(' ?! '))).toEqual([]);
  });

  it('handles French accents, ligatures and elision', () => {
    const french = indexOf('fr', [
      'L’odeur des aubépines entrait par la fenêtre.',
      'Sa sœur parlait de l’amour.',
    ]);
    expect(ids(french('aubepine'))).toEqual([1]);
    expect(ids(french("d'amour"))).toEqual([2]);
    expect(ids(french('soeur'))).toEqual([2]);
  });
});

describe('excerpt', () => {
  it('marks the matches and loses no text', () => {
    const segments = excerpt('The *Figaro* and the hawthorns.', 'hawthorn', 'en');
    expect(segments.filter(s => s.hit).map(s => s.text)).toEqual(['hawthorns']);
    expect(segments.map(s => s.text).join('')).toBe('The Figaro and the hawthorns.');
  });

  it('shows the part of a long passage that has the match', () => {
    const text = `${'before '.repeat(200)}madeleine ${'after '.repeat(200)}`;
    const shown = excerpt(text, 'madeleine', 'en').map(s => s.text).join('');
    expect(shown).toContain('madeleine');
    expect(shown.length).toBeLessThan(440);
    expect(shown.startsWith('… ') && shown.endsWith(' …')).toBe(true);
  });

  it('finds a very common word as it is written, instead of claiming it is absent', () => {
    const index = new PassageIndex('fr');
    const at = { volume: 1, chapter: 'c', page: 0 };
    index.add({ ...at, index: 1, text: 'Une scène.' });
    index.add({ ...at, index: 2, text: 'Un arbre.' });
    expect(index.search('scène', 10)).toMatchObject({ total: 1, passages: [{ index: 1 }] });
    expect(excerpt('Une scène.', 'scène', 'fr').find(s => s.hit)?.text).toBe('scène');
  });
});
