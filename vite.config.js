import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// "/" is the isometric diorama game, "/classic.html" the original perspective version ("/iso.html" redirects to "/").
export default defineConfig({
  base: './',
  server: { host: true },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 800,
    rollupOptions: { input: { main: resolve(__dirname, 'index.html'), classic: resolve(__dirname, 'classic.html') } },
  },
});
