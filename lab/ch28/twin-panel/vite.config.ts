import { defineConfig } from 'vite';

// 挂载页在 web/，源码在 src/——vite 根指向 web，构建产物出 ../dist（不入 git）
// （挂载页与装配接线在装配批次落地，本件先锁构建口径）
export default defineConfig({
  root: 'web',
  build: { outDir: '../dist', emptyOutDir: true },
});
