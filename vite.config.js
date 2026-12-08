import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // The path the app is served under. GitHub Pages serves this repository at
  // /east_pole_frontend/, and the deploy workflow sets VITE_BASE_PATH to match.
  // Local development and plain `npm run build` use the site root.
  base: process.env.VITE_BASE_PATH || '/',
});
