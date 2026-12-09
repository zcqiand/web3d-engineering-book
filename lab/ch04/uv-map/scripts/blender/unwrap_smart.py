# -*- coding: utf-8 -*-
"""Smart UV Project 自动展开路径（ch4 实战·策略一）。

入口行为（两种入口均幂等：先清同名旧对象再重建，重复运行不残留旧态）：
  A. 空白场景启动：
     blender.exe --background --python scripts/blender/unwrap_smart.py [-- OUT=<路径>]
     自动创建演示模型 UVLab_Target（UV 球 32 段 x 16 环）并执行智能展开，保存 .blend。
  B. 从 .blend 打开：
     blender.exe --background assets/uv-smart.blend --python scripts/blender/unwrap_smart.py
     对场景内 UVLab_Target 重新执行展开（覆盖旧 UV 结果），另存回目标路径。

可配参数（KEY=VALUE，均可省略）：
  OUT=<路径>  .blend 保存位置，默认 <lab根>/assets/uv-smart.blend

版本口径：Blender 5.2 LTS（书仓 version-lock.json blender 条目，verified=measured）。
只使用裁决件实测过的 API 面：bpy.ops.uv.smart_project（angle_limit / island_margin
参数已实测）、bpy.ops.wm.save_as_mainfile。5.0 起 UV 选择改为全部 UV map 共享——
本脚本只做 select_all、不做逐 UV map 的选择，规避该行为差异。
"""
import math
import os
import sys

import bpy

TARGET_NAME = "UVLab_Target"
DEFAULT_SCENE_OBJECTS = ("Cube", "Light", "Camera")


def purge_default_scene():
    """清掉启动场景残留的默认 Cube/Light/Camera（5.2 实测：残留 Cube 会让
    --background 下 EEVEE 渲染整帧空白——热力图线曾因此出过全底色空 PNG）。"""
    for name in DEFAULT_SCENE_OBJECTS:
        obj = bpy.data.objects.get(name)
        if obj is not None:
            data = obj.data
            bpy.data.objects.remove(obj, do_unlink=True)
            if data is not None and data.users == 0:
                stores = {"Mesh": bpy.data.meshes, "Light": bpy.data.lights, "Camera": bpy.data.cameras}
                store = stores.get(data.__class__.__name__)
                if store is not None:
                    store.remove(data)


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
    # lab 根 = 本脚本上两级（scripts/blender/ -> lab/ch04/uv-map/）
    return os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def rebuild_target():
    """删除同名旧对象后重建演示模型：保证两策略脚本面对完全相同的几何。"""
    old = bpy.data.objects.get(TARGET_NAME)
    if old is not None:
        mesh = old.data
        bpy.data.objects.remove(old, do_unlink=True)
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1.0)
    obj = bpy.context.active_object
    obj.name = TARGET_NAME
    obj.data.name = TARGET_NAME
    if not obj.data.uv_layers:
        # 无 UV 层时展开结果无处落位：先补一层，smart_project 会写入活动 UV 层
        obj.data.uv_layers.new(name="UVMap")
    return obj


def smart_unwrap(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    # 参数取裁决件实测过的面：angle_limit 是按面夹角剖开成岛的阈值（66 度为官方默认量级），
    # island_margin 给岛间留缝、防贴图像素跨岛渗色；其余参数走默认，不引入未实测的枚举面
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.03)
    bpy.ops.object.mode_set(mode="OBJECT")


def main():
    kv = parse_kv_args()
    out = kv.get("OUT") or os.path.join(lab_root(), "assets", "uv-smart.blend")
    out = out if os.path.isabs(out) else os.path.abspath(out)

    purge_default_scene()

    obj = bpy.data.objects.get(TARGET_NAME) or rebuild_target()
    if obj.name in bpy.context.view_layer.objects:
        # 从 .blend 打开时对象可能落在隐藏集合里，强制可见，保证 mode_set 可用
        obj.hide_viewport = False
        obj.hide_render = False
    smart_unwrap(obj)

    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out)
    print(f"[unwrap_smart] done: {TARGET_NAME} smart_project -> {out}")


main()
