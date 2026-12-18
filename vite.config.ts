import { defineConfig } from 'vite';
import { localFixtureApi } from './src/fixture-server';
import { resolve } from 'node:path';

export default defineConfig(({ mode }) => ({
  plugins: mode === 'pages' ? [] : [localFixtureApi()],
  base: '/',
  optimizeDeps: { include: ['@bryntum/scheduler-enterprise'] },
  build: {
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        scheduling: resolve(
          import.meta.dirname,
          'revogrid-vs-bryntum-scheduling/index.html',
        ),
      },
    },
  },
}));
