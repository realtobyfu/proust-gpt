import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { demoData } from './scripts/demo-data.mjs';

// The browser-only demo, committed in demo/ and served by GitHub Pages.
// Kept apart from vite.config.ts, which the Docker build uses without scripts/.
export default defineConfig({
    plugins: [react(), demoData()],
    // Relative paths, so the folder works wherever it is hosted.
    base: './',
    define: { 'import.meta.env.VITE_DEMO': JSON.stringify('true') },
    resolve: {
        alias: {
            '@read-api': fileURLToPath(new URL('./src/demo/api.ts', import.meta.url)),
            '@explore-page': fileURLToPath(new URL('./src/demo/SearchPage.tsx', import.meta.url)),
        },
    },
    // .env.development points the normal dev server at a local API.
    envDir: 'scripts',
    build: { outDir: 'demo', emptyOutDir: true },
    worker: { format: 'es' },
});
