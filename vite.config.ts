import { defineConfig } from 'vite';

// Relative base so the build works at https://<owner>.github.io/captain-laundry/ and locally.
export default defineConfig({
  base: './',
  build: {
    target: 'es2019',
    assetsInlineLimit: 0,
  },
});
