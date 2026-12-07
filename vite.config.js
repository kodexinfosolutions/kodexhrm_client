import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/erp/',

  server: {
    host: '0.0.0.0',
    port: 5174,
    allowedHosts: true,

    proxy: {
      '/erp/api': {
        target: 'http://localhost:3005',
        changeOrigin: true,
        secure: false,
      },

      '/apm-api': {
        target: 'https://apmconnect.app',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/apm-api/, '/api'),
        secure: true,
      },
    },
  },

  plugins: [react(), tailwindcss()],

  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react-router-dom') || id.includes('/react-dom/') || id.includes('\\react-dom\\') || id.includes('/react/') || id.includes('\\react\\')) {
              return 'vendor-react';
            }
            if (id.includes('antd') || id.includes('@ant-design')) {
              return 'vendor-antd';
            }
            if (id.includes('@tanstack/react-query')) {
              return 'vendor-query';
            }
            if (id.includes('jspdf') || id.includes('html2canvas') || id.includes('xlsx')) {
              return 'vendor-export';
            }
          }
        },
      },
    },
  },
})
