/* global process */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Override with API_URL to point at a backend on another port.
      '/api': process.env.API_URL || 'http://localhost:3001',
    },
  },
});
