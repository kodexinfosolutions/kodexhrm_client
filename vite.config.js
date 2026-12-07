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
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-antd': ['antd', '@ant-design/icons'],
          'vendor-query': ['@tanstack/react-query'],
          'vendor-export': ['jspdf', 'jspdf-autotable', 'html2canvas', 'xlsx'],
        },
      },
    },
  },
})
