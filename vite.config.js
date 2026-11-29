import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  // Dev server — proxy /api to local FastAPI backend
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },

  // Production build — increase chunk size warning limit (Plotly is large)
  build: {
    chunkSizeWarningLimit: 6000,
    rollupOptions: {
      output: {
        manualChunks: {
          'plotly': ['plotly.js-dist-min'],
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'axios': ['axios'],
        },
      },
    },
  },
});
