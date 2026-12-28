/// <reference types="vite/client" />

/** Built by scripts/demo-data.mjs. Only exists in the browser-only demo. */
declare module 'virtual:demo-manifest' {
  interface Bilingual {
    en: string;
    fr: string;
  }
  const manifest: {
    totalPassages: number;
    withoutFrench: number;
    volumes: {
      volume: number;
      name: string;
      /** The English is left out of the demo: see FRENCH_ONLY in demo-data.mjs. */
      frenchOnly: boolean;
      chapters: { name: string; count: number; first: number; last: number; en?: string; fr: string }[];
    }[];
    paths: {
      id: string;
      title: Bilingual;
      description: Bilingual;
      steps: {
        title: Bilingual;
        description: Bilingual;
        index: number;
        volume: number;
        chapter: string;
        page: number;
      }[];
    }[];
  };
  export default manifest;
}
