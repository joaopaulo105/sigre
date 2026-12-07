import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' permite abrir a pasta dist em qualquer servidor estático (ex.: Live Server)
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        // Agrupa as bibliotecas em poucos arquivos (menos arquivos soltos na pasta dist)
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('lucide-react')) return 'icones';
          if (id.includes('xlsx')) return 'excel';
          if (/jspdf|html2canvas|dompurify|canvg|fflate|fast-png|iobuffer|pako|stackblur|rgbcolor|svg-pathdata|core-js|raf/.test(id)) return 'pdf';
          if (id.includes('chart.js') || id.includes('react-chartjs') || id.includes('@kurkle')) return 'graficos';
          return 'vendor';
        },
      },
    },
  },
});
