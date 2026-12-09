# scene-lab - 故障现场资产与修复对照（ch12）

四类典型故障的现场件与修复对照件，外加一件双故障叠加现场（混合实录用）。
排查定位输入复用第 11 章 asset-check 的输出，本工程不另写检查脚本；
viewer 只挂渲染侧读数（包围盒/节点缩放/材质/法线朝向抽样）。

## 资产清单（public/assets/，11 件，全部可再生）

| 文件 | 类目 | 注入点 | 定位读数（asset-check / glbkit） |
| :--- | :--- | :--- | :--- |
| `fault-flip.glb` / `fixed-flip.glb` | 倒扣 | NORMAL 逐条取反（绕序不动） | 法线朝向抽样 −0.57 → +0.57；asset-check 合格（资产侧零红线违例，排查转渲染侧） |
| `fault-dark.glb` / `fixed-dark.glb` | 发黑 | 每三角形索引后两个引用对调（法线数据保持朝外） | 绕序符号 −0.57 → +0.57；asset-check 合格（同上） |
| `fault-material.glb` / `fixed-material.glb` | 材质丢失 | 导出关闭材质段 | 材质完整性项阻断级 → 修复后合格（退出码 2 → 0） |
| `fault-scale.glb` / `fixed-scale.glb` | 缩放异常 | 节点缩放 0.01（缩小 100 倍） | 节点缩放读数 0.01 → 1.0，包围盒 0.009 米 → 0.7 米；asset-check 合格（排查走建模侧读数） |
| `fault-multi.glb` → `multi-step1.glb` → `fixed-multi.glb` | 叠加（倒扣+材质丢失） | 双故障注入，按排查顺序逐层剥离 | 第一步材质剥离后朝向抽样仍 −0.57（残留在场），第二步归正 |

生成手法沿既有判例：倒扣/发黑沿第 3 章两档手法（GLB 数据层注入），材质丢失
沿第 9 章机制反向构造，缩放异常沿第 8 章错档现象。

## 目录

- `blender/glbkit.py` —— GLB 零依赖读写工具（注入与自检共用一套解析口径）
- `blender/build_fault_assets.py` —— 故障现场资产产出器（脚本参数=故障类型）
- `blender/fix-flip.py` / `fix-dark.py` / `fix-material.py` / `fix-scale.py` —— 四件修复脚本，与正文修复步骤一一对应
- `blender/fixlib.py` —— 修复动作共享库（先修绕序再重算法线的动作链落在这里）
- `public/assets/` —— 11 件 glb（不入库，删后按下列命令重出）
- `screenshots/` —— 无头截图 11 张（修复对照四组 ×2 + 叠加过程三帧）
- `_work/check-report.json` —— asset-check 全量跑分报告（定位输入）

## 复现

```bash
# 1. 故障现场资产五件（在 scene-lab 目录下，--fault= 参数即故障类型）
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup ^
    --python blender/build_fault_assets.py -- --fault=flip     # 其余取值 dark|material|scale|multi

# 2. 修复对照四件 + 叠加链两件（修复脚本通用参数 --in/--out）
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup ^
    --python blender/fix-flip.py -- --in=public/assets/fault-flip.glb --out=public/assets/fixed-flip.glb
#    fix-dark / fix-material / fix-scale 同式；叠加链：
#    fix-material --in=fault-multi.glb --out=multi-step1.glb
#    fix-flip     --in=multi-step1.glb  --out=fixed-multi.glb

# 3. 定位输入：asset-check 全量跑分（在主仓 code/ 目录下）
python asset-pipeline-scripts/asset-check/asset_check.py ^
    web3d-engineering-book/lab/ch12/scene-lab/public/assets ^
    --report web3d-engineering-book/lab/ch12/scene-lab/_work/check-report.json

# 4. viewer（在 scene-lab 目录下）
npm install && npm run dev   # ?variant=flip|fixed-flip|dark|... 十一变体切换

# 5. 自动化截图（_work/_harness 下，前置：vite dev 已起）
npm install && node grab.mjs
```

产物（glb 与截图）均为可再生件，不入库；脚本幂等，删除重跑产物一致。
