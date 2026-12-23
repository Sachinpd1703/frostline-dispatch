import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { lanApiPlugin } from './lanApiPlugin';

export default defineConfig({
  plugins: [react(), lanApiPlugin()],
  server: {
    host: true,
    port: 5173,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
  },
});
