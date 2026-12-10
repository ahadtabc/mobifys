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
