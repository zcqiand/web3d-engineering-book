# scene-template — ch01 模板工程

一句话定位：第 1 章的 Three.js 最小可跑场景模板（scene/camera/renderer + 立方体参照物 + 基础光照），同时是全书 HMR 开发流的演示载体——改 `src/params.ts` 中的 `rotateSpeed` / `cubeColor`，浏览器即时生效且不中断动画。

## 运行命令

```bash
npm install
npm run dev
```

> 版本说明：`package.json`（JSON 不支持注释字段）在此登记依赖锁定口径——`three@0.187.0` / `typescript@7.0.2` / `vite@8.4.1` 均为 version-lock.json 实测值（2026-12-07，npm view 实测）；`@types/three@0.187.0` 取与 three 同代口径，保证类型定义与运行时 API 一致。

## 验收清单

1. `npm install` 零报错完成，无 peer 依赖冲突警告。
2. `npm run dev` 启动后浏览器打开页面：深蓝底色中可见一个蓝色立方体，双光源下有明暗面，持续自转。
3. 渲染最小场景成立：控制台无 WebGL 报错，窗口缩放后画面自适应（resize 分支生效）。
4. HMR 生效：运行中编辑 `src/params.ts`（如改 `cubeColor` 为 `'#e74c3c'`），立方体颜色即时变化且**不整页刷新、旋转不重置**。
5. 版本锁定三项核对：`node_modules/three/package.json` 的 version 为 `0.187.0`，typescript 为 `7.0.2`，vite 为 `8.4.1`。
