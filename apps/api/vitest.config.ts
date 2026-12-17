import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Vitest transpiles with esbuild, which doesn't emit decorator metadata. Nest's
// dependency injection needs it, so tests are compiled with SWC instead.
export default defineConfig({
  test: {
    globals: true,
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
  },
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
