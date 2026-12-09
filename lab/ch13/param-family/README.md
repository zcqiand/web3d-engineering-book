# param-family - 栏杆构件族（ch13）

Geometry Nodes 程序化生成的参数化构件族：一棵节点树 + 四个暴露参数，
拖动参数即可改型，三档规格变体批量导出。工程与产物全部可由脚本再生。

## 参数树（四个可调项）

| 参数 | 类型 | 范围 | 默认档位 |
| :--- | :--- | :--- | :--- |
| 立柱档距 | 浮点（距离） | 0.4 ~ 1.6 | 0.8 |
| 栏杆高度 | 浮点（距离） | 0.6 ~ 1.5 | 1.05 |
| 扶手截面 | 浮点（距离） | 0.02 ~ 0.08 | 0.04 |
| 立柱数量 | 整数 | 2 ~ 24 | 6 |

三档规格变体：紧凑（6 柱 × 0.8）/ 标准（10 柱 × 1.0）/ 跨宽（14 柱 × 1.4）。

## 目录

- `blender/build_rail_family.py` —— 节点树搭建 + .blend 工程落盘 + 三档对照截图
  （同机位同光源：正交相机按各档包围盒取景，渲染前清默认场景残留、渲染后做空画面自检）
- `blender/export_variants.py` —— 遍历参数档位逐档导出 .glb
  （导出配置照抄第 9 章 compress-pipeline 工程口径，本章不另立导出口径）
- `assets/param-family.blend` —— GN 工程（重开即默认档位构件）
- `assets/screenshots/` —— 三档变体对照图（自动化截图，重跑像素一致）
- `assets/glb/` —— 三档导出产物（不入库，删后按下列命令重出）
- `_work/gn-tree.json` / `_work/export-report.json` —— 节点树结构与导出读数（回执对账输入）

## 复现

```bash
# 1. 搭建节点树 + 出 .blend 工程 + 三档对照截图
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup ^
    --python blender/build_rail_family.py

# 2. 批量导出三档 .glb + 导出读数
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup ^
    --python blender/export_variants.py
```

导出的 glb 接入 Web 端与既有 glTF 导入链一致（第 8/9 章口径）；压缩按第 9 章的
压缩取舍矩阵（表 9-1）选型，compress-pipeline 流水线直接可用。

产物（glb 与截图）均为可再生件，不入库；脚本幂等，删除重跑产物一致
（glb 逐字节一致，截图像素一致）。
