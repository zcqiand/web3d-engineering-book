# normal-lab — ch03 法线实验工程

一句话定位：第 3 章「法线与着色关系 / 黑面诊断」实验工程——同一份 BoxGeometry 预制件提供两种致黑原因可切换的故障档（法线朝内「倒扣」/ 绕序翻转），配平滑组与硬边两态对照圆柱、黑面诊断决策树（`diagnoseBlackFace` 两步排查）与 `computeVertexNormals` 修复按钮。工程底座沿用 ch01 的 scene-template（场景三件套 + 双光源 + HMR 通路），不重新搭工程。

## 运行命令

```bash
npm install
npm run dev
```

> 版本说明：与 ch01/ch02 完全同锁——`three@0.187.0` / `typescript@7.0.2` / `vite@8.4.1` / `@types/three@0.187.0`，均为 version-lock.json 实测值（2026-12-07）。

## 文件导览

- `src/fault.ts`：故障件工厂 `buildFaultyMesh(kind)`。故障材质显式 `DoubleSide`——单面材质下绕序翻转的封闭体会整面消失（第 2 章现象），开双面后面还在、朝向数据原样参与光照，才呈现为本章的黑面。
- `src/main.ts`：渲染入口。顶部 `MODE` 三档开关 + 平滑/硬边两态圆柱 + 修复按钮；控制台入口 `__normalLab.repair()` / `__normalLab.diagnose()`。
- `src/diagnose.ts`：`diagnoseBlackFace(mesh)` 两步排查（先绕序后法线），文件头注释即决策树文本。
- `src/params.ts`：颜色参数与 `LabMode` 类型（模式开关本体在 main.ts，改它触发整页刷新正好重建故障件）。

## 验收清单

1. **两致黑原因切换成立**：`MODE = 'healthy'` 左侧方块受光正常；改 `'inward-normal'` 保存——方块仍在但异常暗色（黑面），开场诊断打印 `step 2`（法线朝内）；改 `'flipped-winding'`——同样黑面，但开场诊断打印 `step 1`（绕序翻转）。同一方块、同一灯、同一材质，只有数据层病因不同。
2. **平滑/硬边两态观感差异可见**：右侧两根同尺寸圆柱共用同一份几何——靠前者柱面明暗连续过渡（平滑组态），靠后者按面取朝向、棱线分明（硬边态）。
3. **diagnose 两步可复述可实操**：判定顺序固定先绕序后法线（绕序错误是倒扣的直接根因，且读 index 书写顺序成本最低）；控制台执行 `__normalLab.diagnose()` 可反复取证，两步的证据口径见 `src/diagnose.ts` 文件头注释。
4. **computeVertexNormals 修复生效且边界注明**：`inward-normal` 档点「修复」按钮——画面复亮，修复后诊断 `step 0` 嫌疑排除；`flipped-winding` 档点同一按钮——仍然黑面，诊断仍判 `step 1`。适用边界：`computeVertexNormals` 从绕序推导顶点朝向数据，绕序本身有错时推导结果同样朝内（须先修 index 再重算）；导入资产已带 normal 时不覆盖；需要顶点级精细控制（如自定义几何手工指定法线）时不适用。
5. **版本锁定同前章**：`node_modules/three/package.json` version 为 `0.187.0`，typescript 为 `7.0.2`，vite 为 `8.4.1`，`@types/three` 为 `0.187.0`。
