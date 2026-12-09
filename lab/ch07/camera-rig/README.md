# camera-rig — ch07 相机投影与视口控制实验工程

一句话定位：第 7 章「相机投影与视口控制」实验工程（卷一收官章）。可复用相机组件 `camera-rig`（透视/正交双相机持有与无跳变切换、包围盒自动取景）+ OrbitControls 阻尼交互配置（环绕/平移/缩放手感参数面）+ 视锥裁剪面失当故障对照（near 过大切模型 / far 过小裁尾，同一开关两态切换）。工程底座克隆 ch01 的 scene-template（场景三件套 + HMR 通路），不重新搭工程；取景对象复用 ch6 三层门场景物件（回指 lab/ch06/scene-graph，不重讲层级原理）。本章无 Blender 侧。

> 承接第 6 章末的口径：场景的骨架与基准点立稳之后，还差一双看场景的眼睛——本章补上这双眼睛（场景相机一级定义位），`camera-rig` 组件接口干净、参数化、与场景解耦，第 25 章与第 28 章的案例将原样引用本文件。

## 运行命令（npm 三步）

```bash
git clone <本书随书仓地址>                                        # 第一步：整仓一次克隆，各章在同一底座上展开
cd web3d-engineering-book/lab/ch07/camera-rig && npm install      # 第二步：按锁定版本装依赖（零 ^/~，装出来即实测版本）
npm run dev                                                       # 第三步：起 dev server，浏览器打开即见自动取景后的门装
```

> 版本说明：与 ch01-ch06 完全同锁——`three@0.187.0` / `typescript@7.0.2` / `vite@8.4.1` / `@types/three@0.187.0`（version-lock.json 实测口径）。相机 API 面（`Box3.setFromObject` / `OrthographicCamera` / `updateProjectionMatrix` / OrbitControls）均取 0.187.0 稳定形态；OrbitControls 由 three 包内 examples/jsm 提供，零新增依赖。

## 文件导览

- `src/main.ts`：渲染入口。场景搭建 + 三控件（投影切换按钮 / 一键取景按钮 / 裁剪演示开关）+ 模板遗产参数（fov 60 / near 0.1 / far 100）落位 + HMR 通路。
- `src/camera-rig.ts`：可复用相机组件（本章核心交付，第 25/28 章原样引用）。`CameraRig` 类持有 PerspectiveCamera + OrthographicCamera 双相机；`switchProjection()` 无跳变切换（由透视 fov + 距离反算正交视口高度：`2·d·tan(fov/2)`）；`frameObject()` 包围盒自动取景（`Box3.setFromObject` 算中心与尺寸 → 按最大维度与 fov 反算距离 → 相机与 OrbitControls target 同步）。
- `src/controls-setup.ts`：OrbitControls 阻尼配置。`enableDamping` / `dampingFactor` / 环绕-平移-缩放三交互速度面 + 缩放限位，注释标注每个手感参数的取舍理由；`DEFAULT_TUNING` 集中调校。
- `src/demo-scene.ts`：演示场景。复用 ch6 三层门装作取景对象（保持 frame→leaf→handle 挂接结构，全关姿态）+ 地面参照物；`CLIPPING_PRESETS` 两态预设与 `applyClippingMode`（把 near/far 写进双相机并刷新投影矩阵）。
- `src/params.ts`：`clippingMode` 单参数（`'ok' | 'broken'`），HMR 通路与 ch01-ch06 模板同形态。

## 验收清单（对照 exec.deliverable 五项）

1. **双相机切换无跳变**：点「投影」按钮在透视/正交间切换，切换瞬间门装取景框位置与大小不变（画面纹丝不动只改变成像规律——透视近大远小、正交平行线保持平行）；若先在正交档滚轮缩放再切回透视，画面尺寸同样连续（zoom 折算回机位距离）。
2. **包围盒自动取景一键成立**：启动首屏与点「一键取景」后，门装整体收进视口、轮廓不贴边（留 25% 呼吸空间），当前观察角度保留（只修正远近与对中，不擅自换机位）。
3. **阻尼交互手感可调**：拖动环绕有惯性滑行、松手缓停不生硬；`src/controls-setup.ts` 的 `DEFAULT_TUNING` 中改 `dampingFactor`（如 0.05 ↔ 0.15）保存后 HMR 即时生效，手感差异肉眼可辨。
4. **裁剪面失当对照可见**：点「裁剪」切到失当档——门装前半段被近裁剪面削掉（near 2.4 过大）、地面远端与梁顶被远裁剪面裁尾（far 4.5 过小）；切回正常档（near 0.1 / far 100）画面完整恢复。
5. **camera-rig 组件可被外部工程 import 复用**：`src/camera-rig.ts` 只依赖 three 与 `controls-setup.ts`，不引用场景内容；`new CameraRig(domElement, { fov, near, far, aspect })` + `frameObject` / `switchProjection` / `handleResize` / `update` 四方法即完整接口面，参数化入口干净（第 25/28 章引用即为此口径）。
