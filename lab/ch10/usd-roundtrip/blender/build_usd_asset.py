# -*- coding: utf-8 -*-
"""基准 USD 资产产出（ch10 实战）：最小场景一件，供跨软件往返一致性检查使用。

入口行为（幂等：先清同名旧对象再重建，重复运行不残留旧态）：
  blender.exe --background --python blender/build_usd_asset.py [-- OUT_DIR=<目录>]
  空白场景启动即建一块带平移/旋转/非均匀缩放的基板（单网格 + 变换属性），
  以 ASCII 文本格式导出 baseline.usda 落 assets/，人可读、便于正文摘录。

资产刻意保持小规模：8 顶点、6 个四边形面（折合 12 个三角形），变换三件套
（平移/旋转/缩放）各赋一个非平凡值，让往返比对的每一项都有真实数字可对。
网格数据名与对象名取同名，是往返能保持结构稳定的关键：软件 A 的导出器把
对象写成变换 prim、把网格数据写成子 prim，两处同名，回导时中间变换才会
原样还原、不并入网格对象（探针实测：异名时回导会把纯变换 prim 合并掉）。

导出参数口径：不做纵轴指派转换（场景内部纵轴原样写进层元数据）、单位取
米制、不导出法线/贴图坐标/材质（本章深度控制：只对几何与变换做比对）。
版本口径见书仓 version-lock.json（版本数字只进回执，不进注释）。
"""
import os
import sys

import bpy

# 无头模式残留的默认场景件会污染导出范围，先整场清空（ch4/ch5 判例）
bpy.ops.wm.read_factory_settings(use_empty=True)

# 单网格基板：原点在底面中心、向纵轴抬半格，附非均匀缩放与水平旋转，
# 让「变换属性」这一比对项拿到三个非零分量，比对的失败才有分辨力
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.5))
ob = bpy.context.active_object
ob.name = "BasePanel"
ob.data.name = "BasePanel"  # 与对象同名：回导后 prim 路径序列保持一致的前提
ob.scale = (2.0, 1.0, 0.25)
ob.rotation_euler = (0.0, 0.0, 0.4)

out_dir = os.path.join(os.path.dirname(__file__), "..", "assets")
for arg in sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []:
    if arg.startswith("OUT_DIR="):
        out_dir = arg.split("=", 1)[1]
os.makedirs(out_dir, exist_ok=True)

bpy.ops.wm.usd_export(
    filepath=os.path.join(out_dir, "baseline.usda"),
    convert_orientation=False,        # 纵轴口径原样入层元数据，比对才有依据
    convert_scene_units="METERS",     # 米制口径固定，与第 8 章对照表同口径
    meters_per_unit=1.0,
    export_normals=False,
    export_uvmaps=False,
    export_materials=False,
    root_prim_path="/Stage",
    author_blender_name=False,
)
print("BUILD_USD_ASSET_DONE:", os.path.join(out_dir, "baseline.usda"))
