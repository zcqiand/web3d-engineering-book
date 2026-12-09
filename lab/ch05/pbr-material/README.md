# pbr-material — ch05 PBR 材质与光照实验工程

一句话定位：第 5 章「PBR 材质与光照」实验工程。Web 接入侧：双材质对照（金属球 = `MeshStandardMaterial` 零贴图纯参数，金属度满档、粗糙度滑条驱动；木立方 = 程序化贴图组材质，四槽位——基色 / 金属度-粗糙度（G 通道）/ 法线 / AO——全数落位，色彩空间按第 4 章分设规则：基色=sRGB、其余=Linear 数据档）+ IBL 配光（`PMREMGenerator` 预处理 + `RoomEnvironment` 程序化环境贴图，on/off 开关做缺环境照明的显影对照，off 档保留一盏直射灯）。Blender 侧：双工件显式 Principled BSDF 参数导出 GLB，Three.js 加载回环逐项对位验证——「白模之谜」的本章内验证口径：参数语义与导出口径错位即丢失，验证成立 = 双材质的 metalness/roughness/baseColor 与导出前记录一致。工程底座沿用 ch01 的 scene-template（场景三件套 + HMR 通路），不重新搭工程。

> 承接第 4 章末的承诺口径：贴图携带的参数语义在本章由金属度-粗糙度数据贴图兑现（Linear 档承载参数），表面与光的互动由 PBR 参数 + IBL 环境照明补齐。

## 运行命令

Web 侧（双材质对照 + IBL 开关 + 回环验证）：

```bash
npm install
npm run dev
```

Blender 侧（产出回环验证用的 glb；由实测臂执行留档）：

```bash
blender.exe --background --python scripts/blender/make_pbr.glb.py
```

> 版本说明：Web 侧与 ch01-ch04 完全同锁——`three@0.187.0` / `typescript@7.0.2` / `vite@8.4.1` / `@types/three@0.187.0`；Blender 侧为 `5.2 LTS`（version-lock.json blender 条目，verified=measured），脚本只用该裁决件实测过的 API 面（primitive 建件 / Principled BSDF 套接字直赋 / export_scene.gltf GLB / 清场+空画面自检工艺沿 ch4 判例）。回环验证的 glb（`assets/pbr-roundtrip.glb`）以运行期 URL 引入——glb 缺失时页面仍能正常打开，仅验证环节报加载失败，先跑 Blender 侧命令补件即可。

## 文件导览

- `src/main.ts`：渲染入口。双材质场景 + 粗糙度滑条（0.1-0.6 连续可调，两端为双态对照点）+ IBL on/off 开关（off 档 `scene.environment` 置空，单一变量对照）+ 回环验证调用。
- `src/params.ts`：`roughness` 与 `ibl` 两个参数，HMR 通路与 ch01-ch04 模板同形态。
- `src/textures.ts`：程序化贴图组（零外部资产）。一个木纹高度场函数同源驱动四张贴图：基色图（CanvasTexture，sRGB）、金属度-粗糙度数据贴图（G 通道承载粗糙度，B 通道写 0 即合法 ORM 形状）、法线图（高度场中心差分 → 切线空间编码）、AO 近似图（高度场反推遮蔽量，R 通道）。
- `src/roundtrip.ts`：glTF 回环验证——`GLTFLoader` 加载 `assets/pbr-roundtrip.glb`，与 `RECORDED` 常量（对应 Blender 脚本的 print 记录）逐材质逐参数对位，console 输出参数存活清单，任一项丢失即抛错。
- `scripts/blender/make_pbr.glb.py`：建金属球（metallic=1.0 / roughness=0.25）+ 木立方（metallic=0.0 / roughness=0.6）双工件，Principled BSDF 显式赋值并打印导出前记录，清场 + 空画面自检内建，`export_scene.gltf` GLB 默认导出配置落 `assets/pbr-roundtrip.glb`；幂等（同名旧对象/旧材质先清）。

## 验收清单

1. **金属/木材双材质还原成立**：`npm run dev` 后左侧金属球呈金属光泽（金属度满档、零贴图纯参数），右侧木立方基色/法线/AO 三层贴图效果齐备（木纹清晰、沟槽暗部与法线起伏可见）。
2. **PMREM 环境配光完成**：页面无控制台报错，金属球表面呈现环境反射（`PMREMGenerator.fromScene(RoomEnvironment)` 产物挂 `scene.environment`），Ibl 开关文案显示 `IBL: on`。
3. **IBL on-off 显影对照可见**：点击 `IBL` 按钮切到 off——金属球反射几乎消失、仅剩直射灯高光（缺环境照明无法正确显影），木立方明暗变平；切回 on 立即复原。
4. **roughness 0.1-0.6 手感可调**：拖动滑条到 0.1 金属球反射锐利、拖到 0.6 反射明显模糊，中间连续过渡；修改 `src/params.ts` 的 `roughness` 保存，HMR 即时生效不重置场景。
5. **glTF 回环参数不丢失验证成立**：先跑 make_pbr.glb.py 产出 glb，刷新页面后 console 出现 `[roundtrip]` 清单——PBR_Metal / PBR_Wood 各 5 项（metalness/roughness/baseColor.xyz）全部「存活」，末行「回环验证通过：双材质参数语义对位成立，导出不丢失」；若 glb 缺失或参数丢失，console 报错且抛出失败。
