import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Relative base so the build works at https://<owner>.github.io/captain-laundry/ and locally.
// Three pages: the survivor game at the root, the adventure game at /quest/ and the climbing
// platformer at /tower/.
export default defineConfig({
  base: './',
  build: {
    target: 'es2019',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        run: resolve(__dirname, 'suds-run/index.html'),
        main: resolve(__dirname, 'index.html'),
        quest: resolve(__dirname, 'quest/index.html'),
        tower: resolve(__dirname, 'tower/index.html'),
      },
    },
  },
});
