import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development (npm run dev) the API calls are forwarded to the Express server on port 3000,
// so the front-end can always call the relative path /api.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
