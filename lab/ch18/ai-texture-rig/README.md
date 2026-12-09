# lab/ch18/ai-texture-rig — AI 贴图组接入与绑定角色动画预览

第 18 章「AI 贴图与动画赋能」配套验证工程。两条验证线共用一套场景与光照：

1. **贴图组接入材质链**（`?mode=textured`）：载入 `assets/robot-tier-a-textured.glb`
   （AI 生成式贴图线产物，trimesh 导出），逐张实读内嵌贴图的
   `texture.colorSpace`，对照第 4 章口径（albedo=sRGB、normal/roughness=linear），
   不符则在装载端纠偏并把纠偏事实写进读数面板。
2. **绑定角色动画预览**（`?mode=rigged` / `?mode=bonetest`）：载入
   `assets/robot-tier-a-rigged.glb`（UniRig auto-rig 产物，34 骨 100% 蒙皮，
   无动画剪辑），SkeletonHelper 骨骼可视化；`bonetest` 档做单骨程序化转动
   ——不给 AnimationMixer 播剪辑，直接驱动一根骨，用蒙皮顶点位移实测
   「网格跟骨」是否成立。

## 运行

```bash
cd web
npm install
npm run dev        # http://localhost:5173/?mode=textured|rigged|bonetest
npm run build      # tsc + vite build
```

## 目录

```
assets/          AI 产物留档（文件名保持生成端原名，与 chapters/_work/ch018-data/products/ 对应）
screenshots/     无头截图三张（textured 渲染 / 骨骼初始态 / 单骨转动后变形态）
web/             Vite + three@0.187.0 验证工程
_work/_harness/  截图链（puppeteer-core，临时区不入库；前置：dev 于 5288 端口）
```

## AI 产物口径（如实注记）

- `robot-tier-a-textured.glb`：生成式=albedo 一张（ComfyUI dreamshaper_8 +
  焊缝后处理）；normal 为 albedo 亮度派生（sobel）、metallicRoughness 为
  常数（roughness 0.85 / metallic 0.0）——派生张非生成式。
- `robot-tier-a-rigged.glb`：articulationxl 模板 34 骨（bone_0..bone_33，
  非人形命名），蒙皮覆盖 100%，20492 三角零丢失，无动画剪辑。

版本口径以 `version-lock.json` tech_stack 为准（AI 工具版本为写作时注记，
禁数值化进正文）。
