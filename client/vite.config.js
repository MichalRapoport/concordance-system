import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// API_PROXY_TARGET (client/.env or the shell) points the dev proxy at the API
// server; it defaults to the server's default PORT.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': env.API_PROXY_TARGET || 'http://localhost:3001',
      },
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.js'],
    },
  };
});
