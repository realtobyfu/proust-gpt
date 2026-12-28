import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// https://vitejs.dev/config/
// The browser-only demo has its own config: vite.demo.config.mjs.
export default defineConfig({
    plugins: [react()],
    define: { 'import.meta.env.VITE_DEMO': JSON.stringify('false') },
    resolve: {
        alias: {
            '@read-api': fileURLToPath(new URL('./src/api/http.ts', import.meta.url)),
            '@explore-page': fileURLToPath(new URL('./src/ChatPage.tsx', import.meta.url)),
        },
    },
});
