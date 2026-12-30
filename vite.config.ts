import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Relative base so the build works at https://<owner>.github.io/captain-laundry/ and locally.
// One page per game: the survivor game at the root, the adventure game at /quest/, the climbing
// platformer at /tower/, the side-scroller at /suds-run/, the first-person blaster at
// /spin-cycle/, the tower defense game at /wash-defense/, the kart racer at /suds-kart/, the
// folding arcade game at /fold-rush/, the block puzzle at /fold-stack/, the time-management game at
// /laundromat/, the match-3 puzzle at /sock-match/, the vertical shooter at /suds-squadron/, the
// property board game at /suds-empire/, the Othello game at /suds-flip/, and the cat platformer at /percy-schmoe/.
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
        wash: resolve(__dirname, 'wash-defense/index.html'),
        kart: resolve(__dirname, 'suds-kart/index.html'),
        fold: resolve(__dirname, 'fold-rush/index.html'),
      stack: resolve(__dirname, 'fold-stack/index.html'),
      laundromat: resolve(__dirname, 'laundromat/index.html'),
      sock: resolve(__dirname, 'sock-match/index.html'),
      squadron: resolve(__dirname, 'suds-squadron/index.html'),
      empire: resolve(__dirname, 'suds-empire/index.html'),
      flip: resolve(__dirname, 'suds-flip/index.html'),
      percy: resolve(__dirname, 'percy-schmoe/index.html'),
      },
    },
  },
});
