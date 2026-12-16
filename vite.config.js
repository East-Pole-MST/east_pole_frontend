import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves /east_pole_frontend/; the deploy workflow sets VITE_BASE_PATH.
  base: process.env.VITE_BASE_PATH || '/',
});
