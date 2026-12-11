import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { globals: true, include: ['test/**/*.test.ts'] },
  resolve: { alias: { '@': new URL('./', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') } },
});
