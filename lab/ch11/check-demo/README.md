# check-demo - 质检红线三档样本与跑分（ch11）

asset-check 自动检查脚本的实战样本集：合格/踩线/违规三档对照件各一件，
供全量跑分出检查报告（`report-sample.json` / `report-sample.md`）。

## 三档与两级分级的映射声明

三档是**样本集的分档**，判级仍只有两级（与第 11 章红线 checklist 同表）：

| 样本文件 | 档位 | 判级 | 退出码 | 触发点（实测） |
| :--- | :--- | :--- | :--- | :--- |
| `prop-crate-a.glb` | 合格 | 零阻断零警告 | 0 | 12 三角面 / 1024²贴图 / 命名合规 / 材质完整 |
| `prop-statue-b.glb` | 踩线 | 警告级（可入库须整改） | 1 | 34848 三角面落警告区间 + 1536²边长非 2 的幂 |
| `prop-ruin-c.glb` | 违规 | 阻断级（不可入库） | 2 | 80012 三角面超线 + 4096²贴图 + 命名违例 + 图元未挂材质 |

「踩线」与「违规」不是第三种判级档位：踩线件仅触发警告级条目，违规件至少
触发一条阻断级条目，判级口径只有阻断级/警告级两级。

## 目录

- `assets/` —— 三档 glb 样本（Blender 无头导出，重跑覆盖，过程确定性）
- `blender/make_samples.py` —— 样本生成脚本（面数档位=细分密度，贴图档位=生成边长）
- `report-sample.json` / `report-sample.md` —— 全量跑分报告（结构化/可读两版）

## 复现

```bash
# 1. 生成三档样本（在 check-demo 目录下）
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background ^
    --factory-startup --python blender/make_samples.py -- --out assets

# 2. 全量跑分（在主仓 code/ 目录下）
python asset-pipeline-scripts/asset-check/asset_check.py \
    web3d-engineering-book/lab/ch11/check-demo/assets \
    --report web3d-engineering-book/lab/ch11/check-demo/report-sample.json

# 3. 三态退出码逐件验证：对三件样本分别运行，退出码应为 0 / 1 / 2
```

产物（assets/ 三件 glb 与报告）为可再生件，不入库；删后按上列命令重出。
