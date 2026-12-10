import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import electron from 'vite-plugin-electron/simple';
import path from 'node:path';

// CrossView Studio build pipeline:
//  - renderer  -> dist/          (React + Tailwind + Monaco)
//  - main      -> dist-electron/main.js
//  - preload   -> dist-electron/preload.js
export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
    electron({
      main: {
        entry: 'electron/main.ts',
        vite: {
          build: {
            outDir: 'dist-electron',
            rollupOptions: {
              external: [
                'electron',
                'ws',
                'chokidar',
                'node:child_process',
                'node:fs',
                'node:fs/promises',
                'node:path',
                'node:os',
                'node:http',
                'node:net',
                'node:url',
                'node:events',
              ],
            },
          },
        },
      },
      preload: {
        input: path.join(__dirname, 'electron/preload.ts'),
        vite: {
          build: {
            outDir: 'dist-electron',
          },
        },
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 4096,
  },
  server: {
    port: 5199,
    strictPort: true,
  },
});
