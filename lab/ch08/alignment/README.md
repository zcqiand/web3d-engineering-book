# alignment — ch08 全链零偏差对齐实验工程

一句话定位：第 8 章「坐标系与单位对齐」实验工程（卷二开篇章）。加载 Blender 导出的两份同源 glb（错误配置 / 正确配置各一份），与门式参照物并排渲染，跑「轴向 / 单位 / Pivot」三对账逐项断言——错误导出的两处偏差（躺倒 90 度、缩小 100 倍）各落在其中一项上，对账后导出三项全对上。工程底座克隆 ch01 的 scene-template（场景三件套 + HMR 通路），不重新搭工程；相机复用 ch7 的 camera-rig 组件（只消费不改接口）；演示资产由本工程 `blender/build_alignment_assets.py` 程序化产出（门体带顶部尖标与单侧门把的刻意不对称性，躺倒后一眼可辨）。

## 运行命令（npm 三步 + Blender 产出一步）

```bash
git clone <本书随书仓地址>                                        # 第一步：整仓一次克隆，各章在同一底座上展开
cd web3d-engineering-book/lab/ch08/alignment                      # 第二步：进工程目录
npm install && npm run dev                                        # 第三步：装依赖（零 ^/~，装出来即实测版本）并起 dev server
```

浏览器打开默认加载正确导出资产（`?variant=fixed`），地址栏改为 `?variant=wrong` 加载错误导出资产做偏差对照。若 `public/assets/` 下缺 glb，用本机 Blender 5.2 补产：

```bash
blender.exe --background --python blender/build_alignment_assets.py
```

> 版本说明：与 ch01-ch07 完全同锁——`three@0.187.0` / `typescript@7.0.2` / `vite@8.4.1` / `@types/three@0.187.0`（version-lock.json 实测口径）。GLTFLoader 为 three 包内 examples/jsm API，零新增依赖。

## 文件导览

- `src/main.ts`：渲染入口。加载 `public/assets/alignment-<variant>.glb` → 挂到待验资产挂点 → 跑三对账逐项断言并落进面板 → camera-rig 一键取景（复用 ch7 组件，跨章 import 见 `vite.config.ts` 的 fs.allow 说明）。
- `src/alignment.ts`：三对账渲染侧断言（轴向 / 单位 / Pivot 三函数 + `runAlignmentChecks` 一次跑齐）。每项返回「对上 / 对不上」与实测数值；单位项失配时补报最长边与预期之比——0.01 这一比值就是缩小 100 倍的量化指纹。
- `src/compare-scene.ts`：对照场景。门式参照物（按 Blender 侧同一套建模数值程序化复刻，天生零偏差）与待验资产挂点并排；`REFERENCE_X` / `ASSET_X` 只管摆放，不参与判定。
- `src/params.ts`：两态由 URL 决定（`?variant=wrong|fixed`），切态即改地址栏。
- `blender/build_alignment_assets.py`：程序化建门并按两种导出配置各导一份 glb。脚本头注释逐项写明导出配置与三对账三项的对应关系（export_yup / 节点缩放 0.01 等效厘米档 / 原点归零到门底中点）。
- `public/assets/alignment-fixed.glb`：正确配置（export_yup=True，缩放 1.0）。
- `public/assets/alignment-wrong.glb`：错误配置（export_yup=False，缩放 0.01）。

## 验收清单（对照第 8 章交付口径相关面）

1. **fixed 态三项全对上**：默认打开页面，面板三行（轴向 / 单位 / Pivot）均「对上」，参照门与加载资产并排等高、尖标同指天、原地贴地——全链零偏差对齐的成立面。
2. **wrong 态偏差逐项落位**：切到 `?variant=wrong`，资产明显躺倒且缩成一点；面板「轴向」与「单位」两项「对不上」，detail 里立轴落在 Z（躺倒 90 度）、最长边比例 ≈0.01（缩小 100 倍）；Pivot 项数值上仍对上（两处偏差都不动原点位置），恰好演示三对账逐项核对的价值——肉眼一眼惨烈，逐项才知病灶在哪两项。
3. **参照物与资产同源**：两份 glb 由同一扇门导出，几何完全同源，并排对照的差异只有导出配置一个变量。
4. **断言函数可独立复用**：`alignment.ts` 只依赖 three 与传入的 Object3D，`runAlignmentChecks(object3D)` 即完整接口面，后续章节资产进场可原样引用。
