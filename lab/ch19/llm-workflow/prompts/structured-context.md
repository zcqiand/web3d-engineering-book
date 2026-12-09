# 结构化上下文骨架（提示→场景工作流的第一落点）

> 用途：正误对照实验的「结构化提示」侧输入。三段固定：依赖版本 / API 基线 / 约束清单。
> 骨架本身可复用：换需求时只换具体条目，三段结构不变。

## 需求描述（第一段之前，先一句话说清要什么）

生成一个可构建的 Three.js 网页工程：场景中带一个自转的网格物体，有光照，支持鼠标轨道控制（拖拽旋转、滚轮缩放）。

## 一、依赖版本

| 依赖 | 版本（以 package.json 实装为准） |
|------|----------------------------------|
| three | 0.187.0 |
| @types/three | 0.187.0 |
| vite | 8.4.1 |
| typescript | 7.0.2 |

构建命令：`npm run build`（= `tsc && vite build`），TypeScript strict 全开（含 noUnusedLocals / noUnusedParameters）。

## 二、API 基线（当前版本的官方写法）

- 颜色管理：`renderer.outputColorSpace` 取 `THREE.SRGBColorSpace`；旧的 `outputEncoding` / `sRGBEncoding` 已移除，禁用。
- 控制器：从 `three/addons/controls/OrbitControls.js` 导入 `OrbitControls`；旧的 `examples/js` 目录已不存在。
- 渲染循环：`renderer.setAnimationLoop(fn)`，帧间隔用 `clock.getDelta()`，不用自算时间戳。
- 尺寸：`renderer.setSize(innerWidth, innerHeight)`，像素比 `setPixelRatio(Math.min(devicePixelRatio, 2))`；窗口 resize 事件要接。
- 网格线框物体用 `THREE.Mesh` + `wireframe: true` 材质，或 `EdgesGeometry` + `LineSegments`，二选一并保持一致。

## 三、约束清单（验收红线，逐条可判）

1. **可跑**：`npm run build` 退出码 0；运行时不抛错（控制器、光照、动画循环全部接通）。
2. **可读**：命名可审（变量/函数名表意）；关键段落有一句级注释说明「为什么」；无魔法数字裸奔（常量提名）。
3. **可维护**：职责分层——场景搭建 / 光照 / 控制器 / 渲染循环各归各的函数，改一处不动全局；无跨段共享的可变临时状态。

## 工程形态

标准 vite + TypeScript 工程：`index.html` + `src/main.ts` + `vite.config.ts` + `tsconfig.json` + `package.json`。
