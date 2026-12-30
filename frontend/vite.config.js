// Build & Dev Server Configuration File (Vite)

import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// --- Vite Configuration & Backend Proxy ---
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://localhost:3001';

  const proxyConfig = {
    '/api/products/events': {
      target: proxyTarget,
      changeOrigin: true,
      xfwd: true,
      timeout: 0,
      proxyTimeout: 0,
    },
    '/api': {
      target: proxyTarget,
      changeOrigin: true,
      xfwd: true,
    },
    '/uploads': {
      target: proxyTarget,
      changeOrigin: true,
      xfwd: true,
    },
  };

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    build: {
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/three/') || id.includes('\\three\\')) {
              return 'three-vendor';
            }
            if (id.includes('/lucide-react/') || id.includes('\\lucide-react\\')) {
              return 'icons-vendor';
            }
            if (
              id.includes('/react/') ||
              id.includes('\\react\\') ||
              id.includes('/react-dom/') ||
              id.includes('\\react-dom\\') ||
              id.includes('/react-router') ||
              id.includes('\\react-router')
            ) {
              return 'react-vendor';
            }
            if (
              id.includes('/@reduxjs/') ||
              id.includes('\\@reduxjs\\') ||
              id.includes('/react-redux/') ||
              id.includes('\\react-redux\\') ||
              id.includes('/axios/') ||
              id.includes('\\axios\\')
            ) {
              return 'state-vendor';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      open: true,
      allowedHosts: true,
      proxy: proxyConfig,
    },
    preview: {
      allowedHosts: true,
      proxy: proxyConfig,
    },
  };
});
