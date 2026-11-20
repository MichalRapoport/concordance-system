import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// The API server the dev proxy forwards to; e2e runs point it at a test server.
const API_TARGET = process.env.VITE_API_TARGET || 'http://localhost:3001';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: {
    // WSL can't watch files on a Windows drive (/mnt/c), so edits never
    // reach the dev server there; polling picks them up. Linux-side checkouts
    // keep native watching.
    watch:
      process.env.WSL_DISTRO_NAME && __dirname.startsWith('/mnt/')
        ? { usePolling: true, interval: 1000 }
        : undefined,
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true },
      '/auth': { target: API_TARGET, changeOrigin: true },
    },
  },
});
