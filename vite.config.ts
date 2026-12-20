import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';

const dmrcProxy = {
  '/dmrc-api': {
    target: 'https://dmrc-rest-api.vercel.app',
    changeOrigin: true,
    rewrite: (url: string) => url.replace(/^\/dmrc-api/, '/api'),
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: { allowedHosts: ['.trycloudflare.com'], proxy: dmrcProxy },
  preview: { allowedHosts: ['.trycloudflare.com'], proxy: dmrcProxy },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
