import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Relative base so the build works at https://<owner>.github.io/captain-laundry/ and locally.
// Five pages: the survivor game at the root, the adventure game at /quest/, the climbing
// platformer at /tower/, the side-scroller at /suds-run/ and the first-person blaster at
// /spin-cycle/.
export default defineConfig({
  base: './',
  build: {
    target: 'es2019',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        quest: resolve(__dirname, 'quest/index.html'),
        tower: resolve(__dirname, 'tower/index.html'),
        run: resolve(__dirname, 'suds-run/index.html'),
        spin: resolve(__dirname, 'spin-cycle/index.html'),
      },
    },
  },
});
