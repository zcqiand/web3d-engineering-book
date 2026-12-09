# 修复报告实例：prop-statue-b.glb「面数超标」疑似项

来源：`reports/quality-report.json`（quality-gate/report@1.0）全链运行中的
一条 AI 辅助引擎谱面项。本报告为消费端成文制式示范：位置 / 读数 / 谱面项 /
建议 四段，读数与建议逐字取自报告，不加不减。

## 位置

`assets/prop-statue-b.glb`（出处：ch11 check-demo 样本库）。规则引擎侧同步
状态：命名、材质完整性 PASS；面数 WARN（可入库须整改）；贴图尺寸 WARN
（statue-texture 1536×1536 边长不是 2 的幂，与本疑似项独立，另行处置）。
文件级判定 WARN。

## 读数

三角面数实测 34848，落警告线 30000 与阻断线 50000 之间的预警带
（confidence 0.47），建议复核。

## 谱面项

`面数超标`（id=ai-facecount，verdict=SUSPECT）。判定分立口径：本项由 AI
辅助引擎启发式产出，只提示人工复核，不判 FAIL/WARN、不影响文件级判定与
退出码；面数的规则判级（本件 WARN）归规则引擎，两者读数同源
（asset_check.THRESHOLDS）。

## 建议

走 ch16 精修线「体素重拓扑」工序（blender/voxel_topo.py：重网格降面）
后复检。（逐字取自报告 suggest 字段，映射表见 quality-gate/qg/ai_assist.py
的 AI_REFINEMENT_MAPPING。）
