# -*- coding: utf-8 -*-
"""双材质 glb 产出（ch5 实战）：金属球 + 木立方，Principled BSDF 显式参数，导出 GLB。

入口行为（幂等：先清同名旧对象/旧材质再重建，重复运行不残留旧态）：
  blender.exe --background --python scripts/blender/make_pbr.glb.py [-- OUT=<路径>]
  空白场景启动即建 PBR_Metal（金属球）与 PBR_Wood（木立方），导出 GLB 到 assets/。

可配参数（KEY=VALUE，可省略）：
  OUT=<路径>  .glb 保存位置，默认 <lab根>/assets/pbr-roundtrip.glb

版本口径：Blender 5.2 LTS（书仓 version-lock.json blender 条目，verified=measured）。
只使用裁决件实测过的 API 面：primitive_uv_sphere_add / primitive_cube_add /
bpy.data.materials + Principled BSDF 套接字直赋（Base Color/Metallic/Roughness）/
export_scene.gltf(GLB)。节点查找按 type='BSDF_PRINCIPLED' 而非节点名——节点名受
界面语言影响，type 不受。导出走默认导出配置，只显式 export_format 与 use_selection。
"""
import os
import sys

import bpy

DEFAULT_SCENE_OBJECTS = ("Cube", "Light", "Camera")
# 导出前记录：三项显式值与 src/roundtrip.ts 的 RECORDED 常量逐字段对应（改这里须同步改 TS）
RECORDS = {
    "PBR_Metal": {"base_color": (1.0, 0.766, 0.336), "metallic": 1.0, "roughness": 0.25},
    "PBR_Wood": {"base_color": (0.55, 0.35, 0.18), "metallic": 0.0, "roughness": 0.6},
}


def parse_kv_args():
    """取 blender 透传的 '--' 之后的 KEY=VALUE 参数（无则返回空表）。"""
    argv = sys.argv
    if "--" not in argv:
        return {}
    kv = {}
    for token in argv[argv.index("--") + 1:]:
        if "=" in token:
            key, value = token.split("=", 1)
            kv[key.strip().upper()] = value.strip()
    return kv


def lab_root():
    # lab 根 = 本脚本上两级（scripts/blender/ -> lab/ch05/pbr-material/）
    return os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def remove_object(name):
    """删对象并回收零用户的网格数据（幂等清理的单元操作）。
    默认场景的 Light/Camera 的 data 是灯光/相机数据而非网格，只有 Mesh 类型
    才进 bpy.data.meshes 回收（5.2 默认灯光=PointLight，直接塞会 TypeError）。"""
    obj = bpy.data.objects.get(name)
    if obj is None:
        return
    data = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    if isinstance(data, bpy.types.Mesh) and data.users == 0:
        bpy.data.meshes.remove(data)


def purge_default_scene():
    """清掉启动场景残留的默认 Cube/Light/Camera（ch4 判例：残留 Cube 会让
    --background 下的场景自检与后续导出面对脏现场）。"""
    for name in DEFAULT_SCENE_OBJECTS:
        remove_object(name)


def assert_scene_empty():
    """空画面自检（ch4 判例第二件）：清场后场景必须无残留对象，否则带着脏现场
    往下走会污染 use_selection 之外的统计口径——直接失败停止，不静默继续。"""
    leftover = [o.name for o in bpy.data.objects]
    if leftover:
        raise RuntimeError(f"清场后仍有残留对象：{leftover}")
    print("[make_pbr] 空画面自检通过：场景零对象")


def purge_stale_workpieces():
    """清本工程同名旧工件（对象 + 零用户材质），保证幂等重跑。"""
    for name in RECORDS:
        remove_object(name)
        mat = bpy.data.materials.get(name)
        if mat is not None and mat.users == 0:
            bpy.data.materials.remove(mat)


def build_material(name):
    """按 RECORDS 显式赋 Principled BSDF 三参数（base_color 为线性场景参照色）。"""
    record = RECORDS[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*record["base_color"], 1.0)
    bsdf.inputs["Metallic"].default_value = record["metallic"]
    bsdf.inputs["Roughness"].default_value = record["roughness"]
    return mat


def build_workpiece(name, obj_add):
    """建对象并赋材质，返回对象名供选中导出。"""
    obj_add()
    obj = bpy.context.active_object
    obj.name = name
    obj.data.name = name
    obj.data.materials.append(build_material(name))
    return obj


def main():
    kv = parse_kv_args()
    out = kv.get("OUT") or os.path.join(lab_root(), "assets", "pbr-roundtrip.glb")
    out = out if os.path.isabs(out) else os.path.abspath(out)

    purge_default_scene()
    assert_scene_empty()
    purge_stale_workpieces()

    build_workpiece("PBR_Metal", lambda: bpy.ops.mesh.primitive_uv_sphere_add(
        segments=64, ring_count=32, radius=0.8, location=(-1.2, 0.0, 0.0)))
    build_workpiece("PBR_Wood", lambda: bpy.ops.mesh.primitive_cube_add(
        size=1.4, location=(1.2, 0.0, 0.0)))

    # 导出前记录（回环验证的对照基准）：打印即留档，参数语义以这份记录为准
    for name, rec in RECORDS.items():
        print(f"[make_pbr] recorded {name}: metallic={rec['metallic']} "
              f"roughness={rec['roughness']} base_color={rec['base_color']}")

    # 只选两件工件导出（use_selection=True）：显式圈定范围，不依赖场景内无其他对象
    bpy.ops.object.select_all(action="DESELECT")
    for name in RECORDS:
        bpy.data.objects[name].select_set(True)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True)
    print(f"[make_pbr] done: {sorted(RECORDS)} -> {out}")


main()
