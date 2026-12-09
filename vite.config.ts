import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Relative base so the build works at https://<owner>.github.io/captain-laundry/ and locally.
// Two pages: the survivor game at the root and the adventure game at /quest/.
export default defineConfig({
  base: './',
  build: {
    target: 'es2019',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        quest: resolve(__dirname, 'quest/index.html'),
      },
    },
  },
});
