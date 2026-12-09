# ch17 splat-viewer

第 17 章（AI 摄影测量与 3DGS）Web 端 splat 查看器：three@0.187.0 + @sparkjsdev/spark@2.4.0，验证「splat 资产加载 → 相机交互 → 与网格管线共存」接入链。

## 运行

```bash
npm install
npm run dev      # 开发预览（默认 fixture 冒烟夹具）
npm run build    # tsc + vite build 双检
```

## 资产切换

- 默认（无查询参数）：渲染**程序化冒烟夹具**——固定种子生成的彩虹环面 + 球核（约 900 splat），见 `src/fixture-splats.ts`。**夹具不是真实重建产出**，章节正文不引用它。
- 真实资产：训练环节产出落位后，把 `.ply`（也支持 `.spz`/`.splat`/`.ksplat`）放进 `public/assets/`，以 `?asset=assets/<文件名>.ply` 打开即切换，`src/main.ts` 无需改动。
- **已接入真实产出**（2026-12-08）：bonsai_7k.ply（301 MB，1,215,607 splats）落 `public/assets/splats/`。该大件属临时区产物，`.gitignore` 已排除（`public/assets/splats/*.ply`），源件在 `chapters/_work/ch017-data/bonsai-train/`。真实资产分支会按场景包围盒重设相机取景（fixture 分支保持原相机）。

## 共存形态

`src/main.ts` 把 `SparkRenderer` 与普通 `THREE.Mesh`（蓝盒参照物）放进同一 scene、同一台相机、同一次 `render` 调用：splat 颜色烘焙在高斯点里不受灯光影响，网格走 `MeshStandardMaterial` + 灯光常规路径——两管线并行的实物支撑。

## 截图

`screenshots/` 下为无头截图证据，两组：

- `smoke-fixture-torus*.png`：夹具冒烟（非真实重建画面）
- `bonsai-load.png` / `bonsai-render.png` / `bonsai-orbit.png`：**真实 bonsai 资产三步截图**（加载中 HUD 实况 → 整树渲染成立 → 轨道交互后），真实 GPU headless（Chrome 新无头 + ANGLE D3D11，Intel UHD 630），零 console 错误
