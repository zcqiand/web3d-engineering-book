# shader-fx — 边缘高亮扫描特效组件

lab/ch21/shader-fx 配套工程。手写 GLSL 顶点/片元着色器实现边缘高亮扫描特效，
接入 EffectComposer 后处理链。three 基线沿全书锁定的 three 版本口径（package.json 内 three@0.187.0）。

## 运行

```bash
npm install
npm run dev        # 浏览器演示：程序化角色模型，扫描环自底向上循环推进
npm run build      # tsc && vite build
npm run selftest   # Node 侧自测断言，输出落 selftest-result.txt
```

## 组件 API 面（纯函数式接线，ch28 回用约束）

`src/scan-fx.ts`：

```ts
attachScanFx(target: THREE.Object3D, options?: ScanFxOptions): ScanFxHandle
```

- 场景/模型进、特效出：`target` 可以是单个 Mesh 或整棵 Group，组件遍历挂载，不夹带任何本章专属场景状态。
- `ScanFxHandle`：`material`（挂载好的 ShaderMaterial）、`uniforms`（实时 uniform 句柄）、
  `update(dt)`（推进 uTime，autoAdvance 模式下同步推进 uProgress）、
  `setProgress(0..1)`（扫描进度，uScanCenter 随包围盒纵向跨度映射）、
  `refreshSpan()`（模型变化后重算扫描跨度）、`dispose()`（还原原材质并释放，幂等，可重复挂载）。
- 重复挂载同一 target 返回同一句柄（WeakMap 登记）；卸载后再挂载得到全新句柄。

## GLSL 两段职责（src/shaders.ts）

- **顶点着色器** `scanVertexSource`：顶点变换 + 准备片元所需数据。
  世界坐标 y 写入 `vWorldY`（扫描环的测量轴），世界法线与视线方向写入 `vNormal`/`vViewDir`（fresnel 项的输入）。
- **片元着色器** `scanFragmentSource`：fresnel 边缘高亮项 + 扫描环推进项。
  边缘高亮 = 视线掠射面（`1-dot(n,v)` 幂次）加 `uEdgeColor`；
  扫描环 = `vWorldY` 与 `uScanCenter` 的 smoothstep 软边横带，亮度随 `uProgress` 渐强、随 `uTime` 呼吸。
  零贴图采样：全部输入来自几何（法线/视线/世界高度），任何 mesh 挂上即用。

## uniform 清单

| uniform | 类型 | 作用 |
|---------|------|------|
| `uTime` | float | 时间入口，扫描带呼吸脉冲 |
| `uProgress` | float | 扫描进度 0→1，扫描带亮度渐强 |
| `uScanCenter` | float | 扫描环中心的世界 y（由 setProgress 按包围盒跨度映射） |
| `uScanWidth` | float | 扫描带半高（世界单位，smoothstep 软边） |
| `uBaseColor` | vec3 | 基础表面色 |
| `uEdgeColor` | vec3 | fresnel 边缘高亮色 |
| `uScanColor` | vec3 | 扫描带颜色 |

varying 数据流：`vWorldY` / `vNormal` / `vViewDir` 顶点→片元（自测 A2 断言两段声明一致且片元全部消费）。

## EffectComposer 后处理链（src/composer.ts）

`buildPasses()` 纯函数按固定顺序构建 pass 列表，`createComposerChain()` 接上 renderer 组装：

**RenderPass（先渲染场景）→ UnrealBloomPass（特效 pass，扫描带与边缘泛光）→ OutputPass（链尾输出转换）**

最小链，禁堆砌；链序在 Node 侧可运行时断言（自测 A7）。

## 自测断言（src/selftest.ts，Node 下运行，零 WebGL 依赖）

A1 GLSL 零 sampler2D/texture()；A2 varying 两段一致且片元全消费；A3 uniform 面 GLSL↔组件对齐；
A4 uProgress 0→1 扫描环中心逐帧严格单调且端点锚定包围盒；A5 整树 mesh 共享同一 ShaderMaterial；
A6 重复挂载同一句柄/卸载还原原材质/二次卸载无副作用/再挂载全新句柄；
A7 pass 链序 RenderPass→UnrealBloomPass→OutputPass 运行时断言（经纯函数 buildPasses）。

## 注记

扫描推进三时刻截图与验收清单在整合臂（本章验收口径=逐帧可复现，扫描由 uniform 参数驱动可复述）。
