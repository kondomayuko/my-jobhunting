import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: { assetsInlineLimit: 0 }, // 小さなフォント片をCSSに埋め込むと、最初の表示が重くなる
  server: { port: 5183, strictPort: true },
});
