# webgpu-dual（ch22 核心实测工程）

WebGPU 双轨回退开关的最小可运行工程。

- `src/gpu-detect.ts` 能力检测（navigator.gpu 存在性 + requestAdapter 失败路径全覆盖，探针可注入）
- `src/dual-track.ts` 双轨切换器（WebGPURenderer 增强轨 / WebGLRenderer 基线轨，成对实现）
- `src/fallback-switch.ts` 回退开关通用模板（`attachFallbackSwitch(入口)` 外层接入，宿主 API 面零改动）
- `src/wgsl-demo.ts` 最小 WGSL 示例（wgslFn 路线，【实验性】，仅增强轨加载）
- `src/selftest.ts` 自测断言组（`npm run selftest`，纯 Node）
- `scripts/smoke.mjs` 源级纪律 + three 实态导出冒烟（`npm run smoke`）

纪律：源码零版本号字面量（依赖锁定见 package.json）；回退开关标识符 camelCase，注释词面用中文原词「回退开关」。
