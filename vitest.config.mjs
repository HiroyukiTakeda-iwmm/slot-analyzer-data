import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // スクリプトを子プロセスで何度も動かすテストがあり、Mac が混んでいると既定の5秒を超える
    testTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['scripts/**/*.mjs'],
      exclude: ['scripts/generate-template.mjs'],
      thresholds: {
        statements: 80,
        branches: 70,
        functions: 80,
        lines: 80,
      },
    },
  },
});
