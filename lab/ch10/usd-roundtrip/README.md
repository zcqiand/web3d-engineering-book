# lab/ch10/usd-roundtrip — 最小 USD 跨软件往返

第 10 章实战件：以一份小规模基准资产走「软件 A 导出 → 软件 B 导入再导出 → 送回软件 A 回导再导出」的三腿闭环，按往返一致性检查清单逐项比对属性值与层的结构。

## 目录

```
usd-roundtrip/
├── blender/
│   ├── build_usd_asset.py      # 基准资产导出（Blender 无头运行）
│   └── reexport_in_blender.py  # 第三腿执行件（由检查脚本经子进程调用，不单独手跑）
├── assets/                     # 逐步产物（baseline / roundtrip-legB / roundtrip-legA2）
├── usd_roundtrip_check.py      # 往返一致性检查脚本（闭环编排 + 清单逐项比对）
└── README.md
```

## 复现三步

第 1 步，导出基准资产（软件 A，无头模式，产出 `assets/baseline.usda`）：

```powershell
& "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b --python blender/build_usd_asset.py -- "OUT_DIR=<本目录>/assets"
```

第 2 步，安装软件 B 的 Python 读层（`pxr` 模块，随 `usd-core` 包提供；实测精确版本见章回执）：

```powershell
python -m pip install usd-core
```

第 3 步，跑往返闭环与清单比对（第二腿与第三腿由脚本内部编排）：

```powershell
cd <本目录>
python usd_roundtrip_check.py
```

预期末行：`总结：两腿合计 16/16 项 PASS`（8 项清单 × 两腿）。

## 工具依赖

- Blender（内置 USD 导出/导入器，无头模式运行；精确版本见章回执）
- Python + usd-core（提供 `pxr` 读层；若宿主进程环境带代理变量，安装前先清空 `HTTP_PROXY`/`HTTPS_PROXY`/`http_proxy`/`https_proxy` 再走镜像源）

## 基准资产规模

单网格基板一件：8 顶点、6 个四边形面（折合 12 个三角形），变换三件套（平移/旋转/非均匀缩放）各赋非平凡值。ASCII 文本格式（`.usda`），人可读、便于正文摘录。

## 已知实测口径

- 角度以度写文本层只有约 7 位有效数字、float32 单精度存缩放存在分解漂移，容差按 1e-5 档取（实测差分别约 2e-6 度与 2e-7），超档才判信息变化。
- pxr 的 Stage 须以具名变量持有到写盘完成：单表达式链式写法（`Open(...).GetRootLayer().Export(...)`）会让临时 Stage 提前析构，触发本地崩溃（实测复现），脚本内已按具名变量写法规避。
- 基准资产的网格数据名与对象名取同名（`BasePanel`）：软件 A 的导出器把对象写成变换 prim、网格数据写成子 prim，回导时中间纯变换 prim 会并入网格对象，异名会导致 prim 路径序列在清单上 FAIL（探针实测）。
