import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Keeps strict `script-src 'self'` CSP in production builds while allowing Vite HMR preamble during local dev
function devCspPlugin() {
  return {
    name: 'dev-csp-relax',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace(
        /script-src 'self'[^;]*;/,
        "script-src 'self' 'unsafe-inline' blob:;"
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), devCspPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
  },
  preview: {
    host: '0.0.0.0',
    port: 4174,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) return 'react-vendor';
          if (id.includes('node_modules/jspdf')) return 'pdf-export';
          if (id.includes('node_modules/pdfjs-dist')) return 'pdf-parser';
          if (id.includes('node_modules/jszip')) return 'docx-zip';
          if (id.includes('node_modules/lucide-react')) return 'icons';
        },
      },
    },
  },
  optimizeDeps: {
    include: ['jspdf', 'lucide-react', 'jszip'],
  },
});
