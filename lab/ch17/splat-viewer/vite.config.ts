import { defineConfig } from 'vite';

// 与前序章 lab 同一口径：dev 起服务即可演示，build 走 tsc + vite build 双检。
// splat 资产体积偏大，把 assetsDir 固定，方便 lab README 指认产物位置。
export default defineConfig({
  build: {
    assetsDir: 'assets',
  },
});
