# scene-graph — ch06 场景图与变换层级实验工程

一句话定位：第 6 章「场景图与变换层级」实验工程。三层可开合门场景（门框=父 → 门扇=子 → 把手=孙，Object3D 层级承载、逐级传播变换）+ Pivot 两态演示（`wrong` = 基准点留在几何中心，门扇绕自身中心打转的滑稽场面；`zeroed` = Pivot 归零到铰链边线，绕原点正确开合）+ 矩阵级联调试输出（`updateWorldMatrix` 刷新后逐级打印局部空间/世界空间的 position 与 localMatrix/matrixWorld 数值对照）。工程底座克隆 ch01 的 scene-template（场景三件套 + HMR 通路），不重新搭工程。本章无 Blender 侧。

> 承接第 5 章末的承诺口径：材质参数齐备之后，资产入场的下一道关口是位置与编组——本章以门的「编组」面（场景图/父子层级）与「位置」面（变换空间/Pivot）两面兑现。

## 四组示例局部坐标（与正文图 6-1 对码一致）

| 层级 | 局部坐标 | 说明 |
| --- | --- | --- |
| 门框 frame | (0, 0, 0) | 父层原点，即门框挂接 scene 根的位置 |
| 门扇 leaf 挂门框 | (0.9, 1.05, 0) | 铰链线（左柱内缘 x=0.9）× 扇高中点 y=1.05 |
| 把手 handle 挂门扇 | (0.45, 0, 0) | 门扇自由边一侧的挂接位 |
| 把手旋钮几何中心（门扇坐标表现值） | (0.38, 0, 0.06) | 相对挂接点偏移 (-0.07, 0, 0.06)：自由边内收 0.07、凸出面 0.06 |

## 运行命令（npm 三步）

```bash
git clone <本书随书仓地址>                                        # 第一步：整仓一次克隆，各章在同一底座上展开
cd web3d-engineering-book/lab/ch06/scene-graph && npm install     # 第二步：按锁定版本装依赖（零 ^/~，装出来即实测版本）
npm run dev                                                       # 第三步：起 dev server，浏览器打开即见三层门
```

> 版本说明：与 ch01-ch05 完全同锁——`three@0.187.0` / `typescript@7.0.2` / `vite@8.4.1` / `@types/three@0.187.0`（version-lock.json 实测口径）。矩阵 API 面（`updateWorldMatrix` / `matrixWorld` / `matrix`）均取 0.187.0 稳定形态。

## 文件导览

- `src/main.ts`：渲染入口。场景搭建 + 开/关门按钮（缓动动画驱动 `setOpenT`）+ Pivot 两态切换（切档即换几何并打印矩阵对照）+ 「打印矩阵级联」按钮 + HMR 通路。
- `src/scene-graph.ts`：三层门装本体。头部注释标注三层挂接关系、四组示例局部坐标与矩阵级联传播路径（`handle.matrixWorld = frame.matrixWorld × leaf.matrix × handle.matrix`）；`setOpenT(t)` 只写 `leaf.rotation.y` 单分量。
- `src/pivot-demo.ts`：Pivot 两态。`wrong` 档几何中心压在门扇原点（绕原点打转）；`zeroed` 档 `g.translate(PANEL_W/2)` 把铰链边平移到原点（正确开合）；把手挂接位随几何同量随动（(0.45,0,0) → (0.90,0,0)）。
- `src/matrix-debug.ts`：矩阵级联调试辅助。`updateWorldMatrix(true, true)` 刷新三层后，逐级打印局部空间 position / 世界空间 position / localMatrix / matrixWorld，末尾附对照锚点（leaf 局部恒为 (0.90, 1.05, 0.00)、handle 全关局部 (0.45, 0.00, 0.00)），说明两级读数怎么分开看。
- `src/params.ts`：`doorOpen` 与 `pivotMode` 两参数，HMR 通路与 ch01-ch05 模板同形态。

## Pivot 归零校验清单（三项，逐项核对）

1. **原点挂接**：门扇层原点钉在铰链线 × 扇高中点 (0.9, 1.05, 0)——`scene-graph.ts` 中 `leaf.position.set(0.9, 1.05, 0)`（左柱内缘），面板与把手都挂它之下。
2. **几何与基准点对位**：`zeroed` 档几何整体平移 `PANEL_W/2`（`pivot-demo.ts` 的 `g.translate`），门扇铰链边压在对象原点上；`wrong` 档则中心压原点——两档差异只有这一处。
3. **轴向**：开合动画只写 `leaf.rotation.y` 一个分量（`setOpenT`），门扇基准方向不掺其他轴分量（只查本资产基准摆放方向，不涉跨软件对照）。

## 验收清单

1. **三层可开合门场景成立可开合**：`npm run dev` 后深蓝场景中门框/门扇/把手三层齐备；点「开门」门扇绕铰链一侧缓动开合约 100°、把手随动；点「关门」复位；控制台无报错。
2. **Pivot 错轴 vs 归零两态对照可见**：首屏为 `Pivot: wrong` 档，点「开门」门扇绕自身中心打转（错轴的滑稽场面）；点 `Pivot` 按钮切到 `zeroed`，再开门即绕铰链边线正确开合；每次切档控制台同步打印两态矩阵对照（局部数值不变、画面大变）。
3. **矩阵级联调试输出可读**：点「打印矩阵级联」（或开/关门前打印）后 console 输出 frame/leaf/handle 三层的两空间 position 与 localMatrix/matrixWorld 数值块，列对齐可读、与画面同帧；leaf 局部 position 恒为 (0.90, 1.05, 0.00) 不随开合变，handle 全关局部 (0.45, 0.00, 0.00)，可作第一处对照点。
4. **Pivot 归零校验清单三项**：上节三项逐项核对通过（三项都落在盘上代码的具名位置，可直接指认）。
5. **三层错位形态可对号入座**：门扇带着把手整体乱动 → 挂接层（看动的是父层还是子层，改挂接位置即修复）；门扇绕自身中心打转 → Pivot 档（切 `zeroed` 即修复）；数值与画面对不上 → 拿局部数值套了世界坐标系语境（按 matrix-debug 两套数分开读即修复）。每层一句本章内验证即收束。
