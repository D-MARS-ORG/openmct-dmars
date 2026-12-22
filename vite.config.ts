import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: 'src',
  publicDir: '../public',
  // Relative paths, so the same build works at a domain root and under /openmct-dmars/.
  base: './',
  build: {
    target: 'es2022',
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: { input: ['src/index.html', 'src/room.html'] }
  },
  test: { root: '.', include: ['tests/unit/**/*.test.ts'] }
});
