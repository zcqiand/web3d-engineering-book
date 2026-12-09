# uv-map — ch04 UV 展开与贴图流转实验工程

一句话定位：第 4 章「UV 展开与贴图流转」实验工程，双软件协同的起点。Web 接入侧：程序化棋盘格贴图（DataTexture，零外部图片资产）+ 色彩空间两档对照（`texture.colorSpace` 切 `SRGBColorSpace` / `NoColorSpace`，错位档呈现可复现的发灰/过亮故障态）。Blender 侧：同一演示模型两种接缝策略展开（Smart UV Project 自动路径 / mark_seam+follow_active 手动路径）+ 逐面拉伸热力图验证（零拉伸留档）。工程底座沿用 ch01 的 scene-template（场景三件套 + HMR 通路），不重新搭工程。

> 承接第 3 章末的承诺口径：属性清单的新成员是 uv 属性（几何属性，逐顶点一条、与顶点对齐）；贴图是图像资源，走的是资源侧流转链——两路数据在本工程里分属 `BoxGeometry` 与 `Texture.colorSpace`，互不混写。

## 运行命令

Web 侧（色彩空间对照）：

```bash
npm install
npm run dev
```

Blender 侧（展开两策略 + 热力图验证；`.blend` 与热力图 PNG 落 `assets/`，由实测臂执行留档）：

```bash
blender.exe --background --python scripts/blender/unwrap_smart.py
blender.exe --background --python scripts/blender/unwrap_manual.py
blender.exe --background assets/uv-smart.blend --python scripts/blender/stretch_heatmap.py -- STRATEGY=smart
blender.exe --background assets/uv-manual.blend --python scripts/blender/stretch_heatmap.py -- STRATEGY=manual
```

> 版本说明：Web 侧与 ch01-ch03 完全同锁——`three@0.187.0` / `typescript@7.0.2` / `vite@8.4.1` / `@types/three@0.187.0`；Blender 侧为 `5.2 LTS`（version-lock.json blender 条目，verified=measured），三个脚本只用该裁决件实测过的 API 面（smart_project / mark_seam / follow_active_quads / save_as_mainfile）。

## 文件导览

- `src/main.ts`：渲染入口。程序化棋盘格贴图 + 左参照/右对照双方块（同一张贴图，唯一变量是 colorSpace）+ 顶部档位提示行；切档与改平铺数都走 HMR 即时生效。
- `src/params.ts`：`colorSpaceTier`（`'srgb' | 'linear'`）与 `repeat` 两个参数，HMR 通路与 ch01 模板同形态。
- `scripts/blender/unwrap_smart.py`：策略一——`uv.smart_project`（angle_limit=66°、island_margin=0.03）自动展开，保存 `assets/uv-smart.blend`。
- `scripts/blender/unwrap_manual.py`：策略二——`mark_seam` 标赤道整圈 + 一条经线，`follow_active_quads` 展开，保存 `assets/uv-manual.blend`。
- `scripts/blender/stretch_heatmap.py`：热力图验证——逐面算 UV 面积与 3D 面积之比（全局对齐后取 `max(r, 1/r)`，1.0=零拉伸），绿→黄→红梯度写成顶点色 + 自发光材质直出，渲染 `assets/heatmap-<策略名>.png`。判读口径与两策略对照用法见该文件头注释。
- 三个 Blender 脚本均幂等（重复运行先清同名旧对象/旧接缝/旧输出，并清场启动场景残留的默认 Cube/Light/Camera——5.2 实测残留 Cube 会让 `--background` 下 EEVEE 渲染整帧空白），文件头写明「空白场景」与「从 .blend 打开」两种入口行为。

## 验收清单

1. **Blender 5.2 展开完成**：`unwrap_smart.py` 与 `unwrap_manual.py` 在 `--background` 下零报错跑完，`assets/uv-smart.blend` 与 `assets/uv-manual.blend` 落盘且各含一个带有效 UV 层的 `UVLab_Target`（在 Blender 里开 UV Editor 可见两种明显不同的岛布局——smart 多岛随面夹角剖分，manual 两半球岛由赤道缝决定）。
2. **热力图零拉伸验证成立**：两条 `stretch_heatmap.py` 命令各产出 `assets/heatmap-smart.png` / `assets/heatmap-manual.png`；判读口径=颜色均匀（绿）为零拉伸、黄/红为拉伸区，两图并排比对取更均匀者为更优接缝策略。
3. **贴图显示正确且色彩空间配置无误**：`npm run dev` 后左块棋盘格蓝/橙饱和正常（sRGB 正确档），无发灰或过亮现象；页面顶部提示行标注「sRGB 正确档」。
4. **sRGB-Linear 两档对照可切换**：把 `src/params.ts` 的 `colorSpaceTier` 改为 `'linear'` 保存——HMR 即时生效，右块呈现可复现的过亮/发灰故障态（同一份棋盘数据被当作线性数值跳过解码），提示行同步变为「错位：发灰/过亮」；改回 `'srgb'` 立即复原。对照基准=左侧恒定的 sRGB 参照块。
5. **版本锁定同前章**：`node_modules/three/package.json` version 为 `0.187.0`，typescript 为 `7.0.2`，vite 为 `8.4.1`，`@types/three` 为 `0.187.0`；Blender 实测 `blender.exe --version` 为 5.2.x LTS 系列。
