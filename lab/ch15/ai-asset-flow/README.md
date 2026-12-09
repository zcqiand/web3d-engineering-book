# ai-asset-flow - AI 生成资产的入库前管线（ch15）

图转 3D 全流程的仓内两站：生成产物（工具侧产出落档）经格式转换进
全链统一 .glb 口径，再进 Web 场景渲染并自动化截图。生成环节在工具侧
执行、不入本仓代码清单——本工程只认生成件落档后的转换与预览两站。

## 目录

- `assets/reference/` —— 提示词对照两档的参考图（同一组基线描述、
  同一种子，仅差一句话；高档多出一句表面细节描述）
- `assets/generated/` —— 生成工具直出产物（原始落档，删后按工具侧
  命令再生，见下方复现）
- `convert_to_glb.py` —— 格式转换：trimesh 中转读数 + 重导出
  .glb（第 9 章已立全链统一用 .glb 口径）+ 压缩流水线接入
- `assets/glb/` —— 转换后产物（不入库，删后重跑转换再生）
- `web/` —— 第 1 章工程模板克隆叠加：GLTFLoader 加载转换后 glb，
  按包围盒取景，读数面板供截图链判定加载完成
- `assets/screenshots/` —— 自动化截图（同机位同光照，重跑像素一致）
- `_work/` —— 工具侧生成脚本、截图链与转换读数（临时区，不入库）

## 压缩流水线接入（第 9 章口径回指）

转换脚本调 compress-pipeline 出压缩档，四个适配点：

1. 输入侧：compress.mjs 本就支持 `--input 任意.glb`，AI 产物直接喂入，
   工程零改动；
2. 输出位：compress.mjs 无输出位参数，产物固定落在输入文件同目录、
   词干加方案后缀（`robot-tier-a-draco.glb`），脚本按该约定认领；
3. 贴图面：图转 3D 几何档产物通常无贴图，KTX2 方案对其无收益，
   接入实例取 draco（只压几何）；如换带贴图的产物，按第 9 章的压缩
   取舍矩阵（表 9-1）选型，compress-pipeline 直接可用；
4. 面数面：生成件面数显著高于程序化产物，压缩收益读数以 stats 同源
   口径进转换读数文件，判定阈值回指第 11 章红线口径，不在此复算。

## 复现

```bash
# 0. 工具侧生成（脚本在临时区，依赖本地 ComfyUI 服务与已就位模型；
#    两档参考图先出，再串行出两档网格——串行纪律见 _work/_gen/comfy_api.py 头注）
cd _work/_gen
python gen_reference.py
python gen_3d.py

# 1. 格式转换 + 压缩接入 + Web 侧落位
cd ../..
python convert_to_glb.py

# 2. Web 加载验证（工程模板克隆，依赖已随仓就位，起本地服务）
cd web
npx vite --port 5257 --strictPort

# 3. 无头浏览器截图（前置：上一步服务已在 5257 端口）
cd ../_work/_harness
node grab.mjs
```

Web 端加载链与既有 glTF 导入口径一致（第 8/9 章）；转换后的 glb
未经压缩，加载端用不上解码器。全流程验收的正式过检动作回指第 11
章自动检查脚本 asset-check。
