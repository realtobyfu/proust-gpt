/**
 * French translations for English volume and chapter names.
 * Mirrors backend/corpus.py _FRENCH_NAMES.
 */
const FRENCH_NAMES: Record<string, string> = {
  // Volume names (both straight and curly apostrophe variants)
  "Swann's Way": "Du côté de chez Swann",
  "Swann\u2019s Way": "Du côté de chez Swann",
  "Within a Budding Grove": "À l\u2019ombre des jeunes filles en fleurs",
  "The Guermantes Way": "Le Côté de Guermantes",
  "Sodom and Gomorrah": "Sodome et Gomorrhe",
  "Cities of the Plain": "Sodome et Gomorrhe",
  "The Captive": "La Prisonnière",
  "The Fugitive": "Albertine disparue",
  "The Sweet Cheat Gone": "Albertine disparue",
  "Time Regained": "Le Temps retrouvé",
  // Chapter names (Vol 1)
  "Overture": "Combray",
  "Swann in Love": "Un amour de Swann",
  "Place-Names: The Name": "Noms de pays : le nom",
  // Chapter names (Vol 2)
  "Madame Swann at Home": "Autour de Mme Swann",
  "Place-Names: The Place": "Noms de pays : le pays",
  // Moncrieff's own division: in French this is still "Noms de pays : le pays".
  "Seascape, with Frieze of Girls": "Noms de pays : le pays (suite)",
  // Generic chapter names
  "Part 1": "Première partie",
  "Part 2": "Deuxième partie",
  "Part 3": "Troisième partie",
  "Chapter 1": "Chapitre 1",
  "Chapter 2": "Chapitre 2",
  "Chapter 3": "Chapitre 3",
  "Chapter 4": "Chapitre 4",
  "Introduction": "Introduction",
  // Chapter names (Vols 5-7)
  "Chapter 1 — Life with Albertine": "Chapitre 1 — Vie en commun avec Albertine",
  "Chapter 2 — The Verdurins Quarrel with M. De Charlus": "Chapitre 2 — Les Verdurin se brouillent avec M. de Charlus",
  "Chapter 3 — Flight of Albertine": "Chapitre 3 — Disparition d\u2019Albertine",
  "Chapter 1 — Grief and Oblivion": "Chapitre 1 — Le chagrin et l\u2019oubli",
  "Chapter 2 — Mademoiselle De Forcheville": "Chapitre 2 — Mademoiselle de Forcheville",
  "Chapter 3 — Venice": "Chapitre 3 — Séjour à Venise",
  "Chapter 4 — A Fresh Light Upon Robert De Saint-Loup": "Chapitre 4 — Nouvel aspect de Robert de Saint-Loup",
  "Chapter 1 — Tansonville": "Chapitre 1 — Tansonville",
  "Chapter 2 — M. de Charlus During the War, His Opinions, His Pleasures": "Chapitre 2 — M. de Charlus pendant la guerre",
  "Chapter 3 — An Afternoon Party at the House of the Princesse de Guermantes": "Chapitre 3 — Matinée chez la princesse de Guermantes",
};

/**
 * Translate an English volume/chapter name to French.
 * Returns the original string if no translation exists.
 */
export function frenchName(enName: string): string {
  // Try direct lookup, then normalize curly apostrophes to straight
  return FRENCH_NAMES[enName] ?? FRENCH_NAMES[enName.replace(/\u2019/g, "'")] ?? enName;
}

/** Volume 3's parts are stored under their French names in the corpus. */
const ENGLISH_NAMES: Record<string, string> = {
  "Première partie": "Part 1",
  "Deuxième partie": "Part 2",
  "Troisième partie": "Part 3",
};

/** A volume or chapter name as a reader of the given language expects it. */
export function displayName(name: string, lang: string): string {
  return lang === 'fr' ? frenchName(name) : ENGLISH_NAMES[name] ?? name;
}
