import { defineConfig } from 'vite';

export default defineConfig({
  // 相对路径，确保部署到任意 GitHub Pages 子路径（https://<user>.github.io/<repo>/）都能正常加载资源
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
