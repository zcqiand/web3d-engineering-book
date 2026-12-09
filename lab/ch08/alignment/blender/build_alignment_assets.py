# -*- coding: utf-8 -*-
"""对齐验证资产产出（ch8 实战）：同一扇门按错误配置与正确配置各导一份 glb。

入口行为（幂等：先清同名旧对象/旧材质再重建，重复运行不残留旧态）：
  blender.exe --background --python blender/build_alignment_assets.py [-- OUT_DIR=<目录>]
  空白场景启动即建一扇带不对称标记的门（顶部尖标 + 单侧门把），先后导出：
    alignment-wrong.glb  错误配置：节点缩放 0.01 + 不做 Y-up 转换
    alignment-fixed.glb  正确配置：缩放 1.0 + Y-up 转换开启
  两份文件落 public/assets/，Web 工程按 ?variant=wrong|fixed 分别加载。

导出配置与「轴向/单位/Pivot 三对账」逐项对应（正文对照表的实操落点）：
  轴向 —— Blender 内部 Z-up（纵轴指派给 z），glTF 约定 Y-up（纵轴指派给 y）。
          export_yup=True 让导出器完成纵轴指派转换；关掉它，顶点的 z 值原样写进
          文件，Three.js 把 z 当纵深轴读，门整体绕水平轴倾倒 90 度（躺倒 90 度）。
  单位 —— Blender 内部计量是米制，glTF 也是米制，导出器本身没有单位档选项；
          厘米档错位发生在建模/缩放侧：数值按厘米心算、模型却按米交付，
          等效于给节点写入 0.01 缩放，Web 端看到的就是缩小 100 倍。
          这里用节点缩放 0.01 复现该错档的现象，两份 glb 的差异因此可量化。
  Pivot —— 对象原点落在门底中点（游标归零后 origin_set），几何体向 +Z（正确档
          转换后为 +Y）生长，加载后原点贴地、原地可转，无须再手工挪回场景。

版本口径：Blender 5.2 LTS（书仓 version-lock.json blender 条目，verified=measured）。
只使用实测过的 API 面：primitive_cube_add / export_scene.gltf（含 export_yup）；
primitive_cone_add 与 primitive_cube_add 同属 mesh 基元一族。清场与空画面自检
沿 ch4/ch5 判例（无头模式下残留默认场景件会污染导出范围）。
"""
import os
import sys

import bpy

DEFAULT_SCENE_OBJECTS = ("Cube", "Light", "Camera")
DOOR_NAME = "AlignmentDoor"
# 门体尺寸（米）：总高 2.45 = 门框 2.2 + 顶尖 0.25；总宽 1.14。
# 顶部尖标与 +x 侧门把是刻意保留的不对称性——躺倒后尖标指向水平方向，
# 肉眼一眼可辨，无须借助测量工具。
PARTS = [
    # (名称, 尺寸(x,y,z), 中心位置(x,y,z))
    ("PostL", (0.12, 0.14, 2.2), (-0.51, 0.0, 1.10)),
    ("PostR", (0.12, 0.14, 2.2), (0.51, 0.0, 1.10)),
    ("Lintel", (1.14, 0.14, 0.12), (0.0, 0.0, 2.14)),
    ("Panel", (0.90, 0.06, 2.10), (0.0, 0.0, 1.05)),
    ("Handle", (0.16, 0.10, 0.06), (0.33, 0.08, 1.05)),
]
# 预期总高：Web 端断言与对齐检查脚本共用这一个基准值
EXPECTED_HEIGHT = 2.45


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


def asset_dir():
    # 输出根 = 本脚本上一级（blender/ -> lab/ch08/alignment/）下的 public/assets/
    return os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "assets"))


def remove_object(name):
    """删对象并回收零用户的网格数据（幂等清理的单元操作，ch5 判例同款）。"""
    obj = bpy.data.objects.get(name)
    if obj is None:
        return
    data = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    if isinstance(data, bpy.types.Mesh) and data.users == 0:
        bpy.data.meshes.remove(data)


def purge_default_scene():
    """清掉启动场景残留的默认 Cube/Light/Camera（J100 判例：无头模式下
    残留件会混进 use_selection 之外的统计口径与自检）。"""
    for name in DEFAULT_SCENE_OBJECTS:
        remove_object(name)


def assert_scene_empty():
    """空画面自检（ch4 判例第二件）：清场后必须零残留，否则直接失败停止。"""
    leftover = [o.name for o in bpy.data.objects]
    if leftover:
        raise RuntimeError(f"清场后仍有残留对象：{leftover}")
    print("[build_alignment] 空画面自检通过：场景零对象")


def purge_stale_workpieces():
    """清本工程旧工件（对象 + 零用户材质），保证幂等重跑。"""
    names = [name for name, _, _ in PARTS] + ["Spike", DOOR_NAME]
    for name in names:
        remove_object(name)
    mat = bpy.data.materials.get("DoorMat")
    if mat is not None and mat.users == 0:
        bpy.data.materials.remove(mat)


def build_door():
    """程序化拼装门体：各部件按尺寸建块、缩放烘进网格后合并为单对象，
    原点用游标归零到门底中点（三对账 Pivot 项的建模侧动作）。"""
    mat = bpy.data.materials.new("DoorMat")
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    # 材质只给一个底色便于在 Web 端辨认；参数语义的完整链路在第 9 章展开
    bsdf.inputs["Base Color"].default_value = (0.23, 0.46, 0.78, 1.0)

    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)
    created = []
    for name, size, location in PARTS:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
        part = bpy.context.active_object
        part.name = name
        part.scale = size
        # 缩放先烘进网格数据：合并后的门体节点变换保持单位缩放，
        # 导出配置里的 0.01 错档缩放才是唯一变量，对照不被噪声污染
        bpy.ops.object.transform_apply(scale=True)
        part.data.materials.append(mat)
        created.append(part)

    # 顶部尖标（躺倒可见的不对称标记）：锥体基元，落在门框上沿
    bpy.ops.mesh.primitive_cone_add(
        radius1=0.15, radius2=0.0, depth=0.25, location=(0.0, 0.0, 2.325))
    spike = bpy.context.active_object
    spike.name = "Spike"
    spike.data.materials.append(mat)
    created.append(spike)

    # 合并前逐一显式选中：基元添加操作会把先前对象移出选择集，
    # 依赖「建完还在选」会只剩最后一件进 join（首跑实测踩到的坑）
    bpy.ops.object.select_all(action="DESELECT")
    for part in created:
        part.select_set(True)
    bpy.context.view_layer.objects.active = created[0]
    bpy.ops.object.join()

    door = bpy.context.active_object
    door.name = DOOR_NAME
    door.data.name = DOOR_NAME
    # 原点吸附到游标（世界原点 = 门底中点）：Pivot 归零的建模侧落地动作
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return door


def export_glb(door, filepath, yup, scale):
    """按给定配置导出单份 glb：scale 写进节点变换，yup 决定是否做纵轴转换。"""
    bpy.ops.object.select_all(action="DESELECT")
    door.select_set(True)
    bpy.context.view_layer.objects.active = door
    door.scale = (scale, scale, scale)
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=yup,
        use_selection=True,
    )
    print(f"[build_alignment] 导出 {os.path.basename(filepath)}: "
          f"export_yup={yup} node_scale={scale}")


def main():
    kv = parse_kv_args()
    out_dir = kv.get("OUT_DIR") or asset_dir()
    out_dir = out_dir if os.path.isabs(out_dir) else os.path.abspath(out_dir)

    purge_default_scene()
    assert_scene_empty()
    purge_stale_workpieces()

    door = build_door()

    # 先导错误配置再复位：顺序无所谓，两份文件用同一扇门保证几何完全同源，
    # Web 端对照的唯一差异就是导出配置本身
    export_glb(door, os.path.join(out_dir, "alignment-wrong.glb"),
               yup=False, scale=0.01)
    export_glb(door, os.path.join(out_dir, "alignment-fixed.glb"),
               yup=True, scale=1.0)
    print(f"[build_alignment] done -> {out_dir}（预期总高 {EXPECTED_HEIGHT} 米）")


main()
