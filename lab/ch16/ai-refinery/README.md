# ch016 ai-refinery —— AI 资产精修与烘焙

对第 15 章文生 3D 管线产出的基准档资产（含足底尖刺实录瑕疵）做一轮完整的精修与烘焙：
诊断 → 几何清理 → 体素重拓扑 → 法线/AO 烘焙 → 第 11 章红线过检 → Web 对照场景上屏。

## 目录说明

```
ai-refinery/
├── README.md                 本文件
├── blender/
│   ├── diagnose.py           诊断：四类缺陷逐项读数 → _work/diagnosis.json
│   ├── clean_high.py         几何清理：剔尖刺、丢碎屑、统一绕向 → _work/cleaned-high.glb
│   ├── voxel_topo.py         重拓扑：体素重网格 + UV 展开 → _work/robot-tier-a-lowpoly.glb
│   └── bake.py               烘焙：法线/AO 预计算 + 精修件导出 + 三帧对照渲染
├── web/                      Web 对照场景（第 1 章底座模板克隆叠加）
│   ├── src/main.ts           加载精修后资产，内嵌法线贴图材质原样渲染
│   └── public/assets/glb/    上屏资产副本（坯件 gen-tier-a + 精修件 robot-tier-a-refined）
├── assets/
│   ├── refined/              robot-tier-a-refined.glb（精修后正式产物）
│   ├── baked/                法线贴图与 AO 贴图（烘焙产出）
│   ├── screenshots/          重拓扑前/烘焙前/烘焙后三帧 + Web 前后对照两帧
│   ├── check-report.json     第 11 章 asset-check 过检报告
│   └── refinement-log.md     精修登记件：缺陷归类档案 + 过检三件登记 + 烘焙参数
└── _work/                    过程件（临时区，不入库）：诊断记录、清理件、低模中间件、各报告
```

## 复现命令

前置：Blender 与 Python 环境按仓库 version-lock 口径（写作时版本以 version-lock.json 为准）；
`diagnose.py` / `clean_high.py` 依赖 trimesh 与 numpy；pip 安装前先清空四项代理变量。

```bash
# 0) 进入主仓 code/ 目录
cd web3d-engineering-book 的上级 code/ 目录

# 1) 诊断（主仓 code/ 目录下运行）
python web3d-engineering-book/lab/ch16/ai-refinery/blender/diagnose.py

# 2) 几何清理（主仓 code/ 目录下运行）
python web3d-engineering-book/lab/ch16/ai-refinery/blender/clean_high.py

# 3) 重拓扑（任意目录运行，内部按自身路径取件）
blender --background --factory-startup --python web3d-engineering-book/lab/ch16/ai-refinery/blender/voxel_topo.py

# 4) 烘焙 + 精修件导出 + 三帧对照渲染（任意目录运行）
blender --background --factory-startup --python web3d-engineering-book/lab/ch16/ai-refinery/blender/bake.py

# 5) 过检（主仓 code/ 目录下运行，调用第 11 章检查工具，不另写检查器）
python asset-pipeline-scripts/asset-check/asset_check.py \
  web3d-engineering-book/lab/ch16/ai-refinery/assets/refined/robot-tier-a-refined.glb \
  --report web3d-engineering-book/lab/ch16/ai-refinery/assets/check-report.json

# 6) Web 对照场景
cd web3d-engineering-book/lab/ch16/ai-refinery/web
npm install          # node_modules 已随目录就位，重装亦可
npx tsc --noEmit     # 零错误
npx vite --port 5258 --strictPort   # 起服务（另开终端）
# 浏览器地址参数选资产：?variant=raw（坯件，默认）| refined（精修件），
# 两档共用一套渲染代码，切换只换加载路径

# 7) 截图链（另开终端，_work/_harness/ 下）
node grab.mjs        # 出 assets/screenshots/web-refined.png 与读数快照 grab-results.json
```

## 判例注记（本次实录沉淀）

- 体素重网格前置：焊接重复顶点 + 补开放边界。尖刺切口是开放边界，不补洞会让体素化体积失效，重网格直接毁件。
- 本机写作时 Blender 版本的烘焙投射语义：selected_to_active 下 selected=投射源（高模）、active=持图目标（低模），与旧版教程口口相传的方向相反，实测判例见回执。
- 法线烘焙产物修瑕：打进高模壳体内壁的射线会烘出 Z 为负的切线法线（渲染成黑斑），落盘前把这类 texel 钳回中性值，判定与替换均为确定性操作。
- 烘焙对照帧互斥渲染：高模只作投射源、全程不参与渲染，三帧同机位共用一个固定取景。
