import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// The browser app builds to dist/. In development, API calls go to the Node server on port 3000.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
  // No file is inlined as a data address, so the content security policy can allow this site only.
  build: { outDir: 'dist', sourcemap: false, assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'], environment: 'node', fileParallelism: false }
});
