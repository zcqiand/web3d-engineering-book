# 资产质检报告

共 6 件：合格 3，警告级 2，阻断级 1；退出码 2。

| 文件 | 判定 |
| --- | --- |
| D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/defect-degenerate.glb | PASS |
| D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/defect-nonmanifold.glb | PASS |
| D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/defect-texdangling.glb | WARN |
| D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/prop-crate-a.glb | PASS |
| D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/prop-ruin-c.glb | FAIL |
| D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/prop-statue-b.glb | WARN |

## D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/defect-degenerate.glb

判定：合格（零阻断零警告）

| 项 | 判定 | 读数 | 建议 |
| --- | --- | --- | --- |
| 面数 | PASS | 三角面数实测 3（警告线 30000，阻断线 50000） | — |
| 命名 | PASS | 文件名与节点/网格/材质共 4 个名称均符合小写连字符风格 | — |
| 贴图尺寸 | PASS | 资产无贴图，本项无对象可核（视为通过） | — |
| 材质完整性 | PASS | 1 个网格图元全部挂接有效材质且基础色通道有值 | — |
| 破面 | SUSPECT | 实测 1/3 面退化（零面积或面内重复顶点索引，confidence 1.0） | 走 ch16 精修线「几何清理」工序（blender/clean_high.py：剔尖刺、丢碎屑、统一绕向）后复检 |

## D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/defect-nonmanifold.glb

判定：合格（零阻断零警告）

| 项 | 判定 | 读数 | 建议 |
| --- | --- | --- | --- |
| 面数 | PASS | 三角面数实测 3（警告线 30000，阻断线 50000） | — |
| 命名 | PASS | 文件名与节点/网格/材质共 4 个名称均符合小写连字符风格 | — |
| 贴图尺寸 | PASS | 资产无贴图，本项无对象可核（视为通过） | — |
| 材质完整性 | PASS | 1 个网格图元全部挂接有效材质且基础色通道有值 | — |
| 非流形 | SUSPECT | 实测 1 条边被 3 个以上面共用（共 7 条不同边，confidence 1.0） | 走 ch16 精修线「体素重拓扑」工序（blender/voxel_topo.py：体素重网格根治）后复检 |

## D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/defect-texdangling.glb

判定：警告级（可入库须整改）

| 项 | 判定 | 读数 | 建议 |
| --- | --- | --- | --- |
| 面数 | PASS | 三角面数实测 1（警告线 30000，阻断线 50000） | — |
| 命名 | PASS | 文件名与节点/网格/材质共 4 个名称均符合小写连字符风格 | — |
| 贴图尺寸 | WARN | defect-albedo | 边长不是 2 的幂：按 2 的幂档位重导出后复检 |
| 材质完整性 | PASS | 1 个网格图元全部挂接有效材质且基础色通道有值 | — |
| 贴图缺失 | SUSPECT | defect-albedo 外链文件 defect-albedo.png 缺失或零字节（confidence 1.00） | 先走 ch16 精修线「诊断」工序（blender/diagnose.py）定位引用来源：色贴图重导出补齐，法线/AO 通道可走「法线/AO 烘焙」工序（blender/bake.py）补齐 |

## D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/prop-crate-a.glb

判定：合格（零阻断零警告）

| 项 | 判定 | 读数 | 建议 |
| --- | --- | --- | --- |
| 面数 | PASS | 三角面数实测 12（警告线 30000，阻断线 50000） | — |
| 命名 | PASS | 文件名与节点/网格/材质共 4 个名称均符合小写连字符风格 | — |
| 贴图尺寸 | PASS | crate-texture 1024×1024 | — |
| 材质完整性 | PASS | 1 个网格图元全部挂接有效材质且基础色通道有值 | — |

## D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/prop-ruin-c.glb

判定：阻断级（不可入库）

| 项 | 判定 | 读数 | 建议 |
| --- | --- | --- | --- |
| 面数 | FAIL | 三角面数实测 80012，超过阻断线 50000 | 面数超阻断线：简化网格或拆分资产，回落后复检 |
| 命名 | FAIL | 5 个名称不合小写连字符风格：节点名「Ruin_Post」、节点名「Ruin_Wall」、网格名「Ruin_Post」、网格名「Ruin_Wall」、材质名「Ruin_Base」 | 名称不合小写连字符风格：统一改名后复检 |
| 贴图尺寸 | FAIL | ruin-texture 4096×4096 单边超过上限 2048 | 贴图单边超上限：降档重导出后复检 |
| 材质完整性 | FAIL | 1/2 个网格图元材质完整性不达标：Ruin_Post 第 0 个图元未挂接材质 | 网格图元材质完整性不达标：补挂材质或补基础色通道后复检 |

## D:/qiand-life/1-projects/xr-knowledge-suite/output/xr-know-023/code/web3d-engineering-book/lab/ch27/quality-gate-demo/assets/prop-statue-b.glb

判定：警告级（可入库须整改）

| 项 | 判定 | 读数 | 建议 |
| --- | --- | --- | --- |
| 面数 | WARN | 三角面数实测 34848，落在警告区间（30000，50000]，可入库须整改 | 面数落警告区间：压缩面数至警告线以内后复检 |
| 命名 | PASS | 文件名与节点/网格/材质共 4 个名称均符合小写连字符风格 | — |
| 贴图尺寸 | WARN | statue-texture 1536×1536 边长不是 2 的幂 | 边长不是 2 的幂：按 2 的幂档位重导出后复检 |
| 材质完整性 | PASS | 1 个网格图元全部挂接有效材质且基础色通道有值 | — |
| 面数超标 | SUSPECT | 三角面数实测 34848，落警告线 30000 与阻断线 50000 之间的预警带（confidence 0.47），建议复核 | 走 ch16 精修线「体素重拓扑」工序（blender/voxel_topo.py：重网格降面）后复检 |
