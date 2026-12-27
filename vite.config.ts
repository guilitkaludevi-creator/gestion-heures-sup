import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const isGhPages = process.env.GITHUB_PAGES === '1';

export default defineConfig({
  base: isGhPages ? '/gestion-heures-sup/' : '/',
  plugins: [react()],
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('exceljs')) return 'excel';
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'firebase';
          }
          return undefined;
        }
      }
    }
  }
});
