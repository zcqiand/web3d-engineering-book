import { defineConfig } from 'vite';

// 与 ch01-ch03 模板同构的最小配置：显式开启 HMR，让「改 params.ts 即时生效」
// 成为可依赖的演示路径，而非隐式默认行为（模板底座口径回指第 1 章）。
export default defineConfig({
  server: {
    hmr: true,
  },
});
