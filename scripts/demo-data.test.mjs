import { readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildDemoData, loadDemoData } from './demo-data.mjs';

const passage = (index, text, extra = {}) => ({
  index, text, text_fr: `fr ${text}`, volume: 1, chapter: 'Overture', book: 'Swann’s Way', ...extra,
});
const path = anchor => [{ id: 'p', title: {}, description: {}, steps: [{ anchor, title: {}, description: {} }] }];

describe('demo data', () => {
  it('locates a reading step by its words, on the right page', () => {
    const corpus = Array.from({ length: 45 }, (_, i) => passage(i * 2 + 1, i === 41 ? 'the tea' : `text ${i}`));
    const { manifest } = buildDemoData(corpus, path('the tea'));
    expect(manifest.paths[0].steps[0]).toMatchObject({ index: 83, volume: 1, chapter: 'Overture', page: 2 });
  });

  it('refuses a step whose words are missing or ambiguous', () => {
    expect(() => buildDemoData([passage(1, 'a')], path('tea'))).toThrow(/0 passages/);
    expect(() => buildDemoData([passage(1, 'tea'), passage(2, 'tea')], path('tea'))).toThrow(/2 passages/);
  });

  it('contains every passage of the corpus, once, in both languages', () => {
    const { manifest, files } = loadDemoData();
    const chapters = manifest.volumes.flatMap(v => v.chapters);
    const read = name => JSON.parse(gunzipSync(files.get(name)).toString());
    const total = lang => chapters.reduce((sum, c) => {
      const file = read(c[lang]);
      expect(file.index).toHaveLength(c.count);
      expect(file.text).toHaveLength(c.count);
      return sum + file.text.length;
    }, 0);
    expect(manifest.volumes).toHaveLength(7);
    expect(total('en')).toBe(manifest.totalPassages);
    expect(total('fr')).toBe(manifest.totalPassages);
  });

  // File names carry a hash of their contents. If this fails, the corpus or
  // demo-paths.json changed: run `npm run build:demo` and commit demo/.
  it('matches the committed demo', () => {
    const committed = readdirSync(new URL('../demo/data', import.meta.url)).map(name => `data/${name}`);
    expect(committed.sort()).toEqual([...loadDemoData().files.keys()].sort());
  });
});
