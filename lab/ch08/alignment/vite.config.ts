import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    hmr: true,
    // 相机组件跨章复用（只消费不改接口）：import 指向 ch07 工程的源文件，
    // 落在本工程根之外，dev server 默认拒绝对根外文件投喂模块，
    // 显式放行到 lab/ 一级，跨章 import 才能真正跑通
    fs: {
      allow: ['../..'],
    },
  },
});
