import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // REACT_APP_ stays readable so an existing hosting setup keeps working.
  envPrefix: ['VITE_', 'REACT_APP_'],
  server: { port: 3000 },
  // Same output folder as Create React App, so deploy settings don't change.
  build: { outDir: 'build' },
});
