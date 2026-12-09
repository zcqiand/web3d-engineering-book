# -*- coding: utf-8 -*-
"""往返第三腿的执行件：无头导入一份 USD 层、随即原样再导出。

由 usd_roundtrip_check.py 经子进程调用，不单独手跑：
  blender.exe -b --python blender/reexport_in_blender.py -- <入层> <出层>
导入即建场（无头空白场景），再以与基准导出同一套参数写出，保证两腿的
导出口径一致——口径不一致会在清单上制造假差异，混淆真实的信息变化。
"""
import bpy
import sys

argv = sys.argv[sys.argv.index("--") + 1:]
src, dst = argv[0], argv[1]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.usd_import(filepath=src)

bpy.ops.wm.usd_export(
    filepath=dst,
    convert_orientation=False,
    convert_scene_units="METERS",
    meters_per_unit=1.0,
    export_normals=False,
    export_uvmaps=False,
    export_materials=False,
    root_prim_path="/Stage",
    author_blender_name=False,
)
print("REEXPORT_DONE:", dst)
