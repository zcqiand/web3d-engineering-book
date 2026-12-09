import { defineConfig } from 'vite';

// 最小配置即可跑通 dev/build/preview；server 显式开启 HMR，
// 让「改 params.ts 即时生效」成为可依赖的演示路径，而非隐式默认行为。
export default defineConfig({
  server: {
    hmr: true,
  },
});
