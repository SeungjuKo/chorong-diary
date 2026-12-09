import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 700 },
  server: {
    // 로컬 개발 시 api/ 함수는 운영 배포본으로 프록시
    proxy: { '/api': { target: 'https://chorong-diary.vercel.app', changeOrigin: true } },
  },
});
