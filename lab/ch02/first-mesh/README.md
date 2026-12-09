# first-mesh — ch02 手工三角面工程

一句话定位：第 2 章的 BufferGeometry 手工构造最小网格工程——脱离 BoxGeometry 等现成几何，亲手敲 position 数组与 index，同一组顶点提供逆时针（ccw）/顺时针（cw）两种绕序排列，用于正文「绕序→朝向→可见性」对照实验。工程底座沿用 ch01 的 scene-template（场景三件套 + HMR 通路），不重新搭工程。

## 运行命令

```bash
npm install
npm run dev
```

> 版本说明：与 ch01 模板完全同锁——`three@0.187.0` / `typescript@7.0.2` / `vite@8.4.1` / `@types/three@0.187.0`，均为 version-lock.json 实测值（2026-12-07）。

## 文件导览

- `src/geometry.ts`：手工构造三角面。`buildTriangle(winding)` 为索引式写法（翻转 index 即翻转绕序）；`buildTriangleFromPositionOrder(winding)` 为无索引式对照写法（position 排列顺序本身就是绕序）。
- `src/main.ts`：渲染入口。底部 `WINDING` 常量即对照实验开关。
- `src/params.ts`：三角面颜色参数，保持与 ch01 相同的 HMR 通路形态。

## 验收清单

1. `WINDING = 'ccw'` 时三角形正面可见：深蓝底色中可见一个蓝色实心三角面，双光源下有明暗。
2. 把 `src/main.ts` 底部的 `WINDING` 改为 `'cw'` 后保存：同样的三个顶点，三角形从画面上消失（反面被默认剔除），证明背面剔除生效；改回 `'ccw'` 即恢复。
3. `src/geometry.ts` 中 `VERTICES` 顶点数组每顶点一行、注释与正文逐行对读一致（顶点 0 左下 / 顶点 1 右下 / 顶点 2 顶）。
4. 版本锁定与 ch01 一致：`node_modules/three/package.json` 的 version 为 `0.187.0`，typescript 为 `7.0.2`，vite 为 `8.4.1`。
