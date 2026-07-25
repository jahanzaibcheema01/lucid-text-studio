import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the build works both at a domain root and under the
// /lucid-text-studio/ subpath that GitHub Pages serves from.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
