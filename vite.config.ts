import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, so the same build works at a domain root and under /openmct-dmars/.
  base: './',
  build: { target: 'es2022', rollupOptions: { input: ['index.html', 'room.html'] } },
  test: { include: ['tests/**/*.test.ts'] }
});
