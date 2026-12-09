# -*- coding: utf-8 -*-
"""构件族批量导出（ch13 实战：遍历参数档位 -> 逐档导出 glTF）。

打开 build_rail_family.py 产出的 .blend 工程，按三档参数档位改档，
逐档求值出真实网格后导出 .glb，导出读数（顶点数/面数/字节数）落
_work/export-report.json，供实测回执对账。

复现（在本目录 lab/ch13/param-family/ 下）：
  blender.exe --background --factory-startup --python blender/export_variants.py

幂等：重跑覆盖旧 glb 与读数清单。
"""
import json
import os

import bpy

TARGET_NAME = "RailFamily"
MODIFIER_NAME = "RailFamilyModifier"

# 三档变体与 build 脚本逐字同口径（档位值即全部参数输入，两脚本可独立复现）
VARIANTS = {
    "compact": {"立柱档距": 0.8, "栏杆高度": 1.05, "扶手截面": 0.04, "立柱数量": 6},
    "standard": {"立柱档距": 1.0, "栏杆高度": 1.10, "扶手截面": 0.05, "立柱数量": 10},
    "wide": {"立柱档距": 1.4, "栏杆高度": 1.20, "扶手截面": 0.06, "立柱数量": 14},
}


def lab_root():
    # lab 根 = 本脚本上一级（blender/ -> param-family/）
    return os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def ident_of(tree, name):
    """按显示名查 socket 标识符：修改器参数通道以标识符为键。"""
    for item in tree.interface.items_tree:
        if item.item_type == 'SOCKET' and item.name == name:
            return item.identifier
    raise KeyError(f"参数树里找不到 socket：{name}")


def set_params(mod, values):
    """按档位写参数：新通道形态 = properties.inputs[标识符]["value"]。"""
    tree = mod.node_group
    for name, value in values.items():
        mod.properties.inputs[ident_of(tree, name)]["value"] = value


def realize_variant(obj, mod, tree, values):
    """改档后求值出真实网格（落实例的最终形态），返回持有该网格的临时对象。"""
    set_params(mod, values)
    # 缓存击穿：后台改参数不自动标脏，重指派节点组逼修改器整套重算
    mod.node_group = None
    mod.node_group = tree
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    obj_eval = obj.evaluated_get(dg)
    mesh_eval = bpy.data.meshes.new_from_object(obj_eval)
    export_obj = bpy.data.objects.new(f"{TARGET_NAME}_Export", mesh_eval)
    bpy.context.scene.collection.objects.link(export_obj)
    return export_obj


def export_glb(filepath, export_obj):
    """导出配置照抄第 9 章 compress-pipeline 工程口径（INV-04：禁自创选项）；
    产物为 .glb（glTF 的二进制容器形态，第 9 章已立全链口径）。"""
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    export_obj.select_set(True)
    bpy.context.view_layer.objects.active = export_obj
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        use_selection=True,
        export_materials="EXPORT",
    )


def main():
    root = lab_root()
    blend_path = os.path.join(root, "assets", "param-family.blend")
    bpy.ops.wm.open_mainfile(filepath=blend_path)

    obj = bpy.data.objects[TARGET_NAME]
    mod = obj.modifiers[MODIFIER_NAME]
    tree = mod.node_group

    report = []
    for key, values in VARIANTS.items():
        export_obj = realize_variant(obj, mod, tree, values)
        out_glb = os.path.abspath(os.path.join(root, "assets", "glb",
                                               f"rail-{key}.glb"))
        export_glb(out_glb, export_obj)
        mesh = export_obj.data
        entry = {
            "variant": key,
            "file": os.path.basename(out_glb),
            "bytes": os.path.getsize(out_glb),
            "verts": len(mesh.vertices),
            "faces": len(mesh.polygons),
            "params": values,
        }
        report.append(entry)
        # 临时对象用完即拆：场景里只留参数化原件
        mesh = export_obj.data
        bpy.data.objects.remove(export_obj, do_unlink=True)
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)
        print(f"[export_variants] {key} -> {out_glb} "
              f"verts={entry['verts']} faces={entry['faces']} bytes={entry['bytes']}")

    report_path = os.path.join(root, "_work", "export-report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print(f"[export_variants] report={report_path} variants={len(report)}")


main()
