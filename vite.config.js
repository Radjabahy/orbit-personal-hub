import { defineConfig } from 'vite';

// base: './' penting supaya website bisa dibuka di GitHub Pages
// (alamatnya nanti seperti https://username.github.io/nama-repo/)
export default defineConfig({
  base: './',
  server: {
    port: 5173,
    open: false
  }
});
