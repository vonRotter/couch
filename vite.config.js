import { defineConfig } from 'vite';

// Relative base so the build works from any GitHub Pages sub-path.
export default defineConfig({
  base: './',
  // visit.html: the page that holds a guest game from another site (src/visit.js)
  build: { chunkSizeWarningLimit: 1200, rolldownOptions: { input: ['index.html', 'visit.html'] } },
});
