# -*- coding: utf-8 -*-
"""手动接缝路径（ch4 实战·策略二）：mark_seam 标缝 -> follow_active 展开。

与 unwrap_smart.py 面对同一个演示模型 UVLab_Target（同几何才能对照两种接缝策略）。
接缝规则：赤道整圈（让上下两半球各自摊平）+ 一条经线（防止半球绕极点整体旋转）。

入口行为（两种入口均幂等：先清全部旧接缝再按同一规则重标，重复运行不残留旧态）：
  A. 空白场景启动：
     blender.exe --background --python scripts/blender/unwrap_manual.py [-- OUT=<路径>]
     重建演示模型 -> 标接缝 -> follow_active_quads 展开 -> 保存 .blend。
  B. 从 .blend 打开：
     blender.exe --background assets/uv-manual.blend --python scripts/blender/unwrap_manual.py
     对 UVLab_Target 清掉全部旧接缝后重标并重新展开，另存回目标路径。

可配参数（KEY=VALUE，均可省略）：
  OUT=<路径>  .blend 保存位置，默认 <lab根>/assets/uv-manual.blend

版本口径：Blender 5.2 LTS（书仓 version-lock.json blender 条目，verified=measured）。
只用实测过的 API 面：bpy.ops.mesh.mark_seam / bpy.ops.uv.follow_active_quads /
bpy.ops.wm.save_as_mainfile。本脚本自包含、不跨文件 import unwrap_smart.py——
blender --python 的 sys.path 不含脚本目录，CLI 入口下跨文件导入不可依赖。
"""
import os
import sys

import bpy
import bmesh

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
        # 无 UV 层时展开结果无处落位：先补一层
        obj.data.uv_layers.new(name="UVMap")
    return obj


def select_strategy_seams(bm):
    """按策略规则选中接缝边（只改选区，不动 seam 标记——标记统一交给 mark_seam 操作符）。"""
    for e in bm.edges:
        e.select_set(False)
    for e in bm.edges:
        zs = [v.co.z for v in e.verts]
        on_equator = all(abs(z) < 1e-4 for z in zs)
        # 经线取 +X 侧 y≈0 的一竖列：坐标条件写成两顶点同查，避免选中半途拐弯的边
        on_meridian = all(abs(v.co.y) < 1e-4 and v.co.x > 0 for v in e.verts)
        if on_equator or on_meridian:
            e.select_set(True)


def manual_unwrap(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bm = bmesh.from_edit_mesh(obj.data)
    # 幂等第一步：全选后 clear=True 清掉全部旧接缝，避免两策略标记互相残留
    # （Blender 5.x 起该参数由 use_clear 改名为 clear，5.2 实测）
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.mark_seam(clear=True)
    select_strategy_seams(bm)
    bmesh.update_edit_mesh(obj.data)  # bmesh 选区要先回写，后续操作符才能看到新选区
    bpy.ops.mesh.mark_seam(clear=False)
    # follow_active 以活动面为起点逐面摊平：活动面取最靠近赤道的面（缝网中心，
    # 从它出发铺开最均匀）；mode=LENGTH_AVERAGE 均衡/边长两权重取平均，兼顾两者
    # （Blender 5.x 枚举为 EVEN|LENGTH|LENGTH_AVERAGE，旧 LENGTH_AREA 已移除，5.2 实测）
    bpy.ops.mesh.select_all(action="SELECT")
    bm.faces.active = min(bm.faces, key=lambda f: abs(f.calc_center_median().z))
    bmesh.update_edit_mesh(obj.data)
    bpy.ops.uv.follow_active_quads(mode="LENGTH_AVERAGE")
    bpy.ops.object.mode_set(mode="OBJECT")


def main():
    kv = parse_kv_args()
    out = kv.get("OUT") or os.path.join(lab_root(), "assets", "uv-manual.blend")
    out = out if os.path.isabs(out) else os.path.abspath(out)

    purge_default_scene()

    obj = bpy.data.objects.get(TARGET_NAME) or rebuild_target()
    if obj.name in bpy.context.view_layer.objects:
        obj.hide_viewport = False
        obj.hide_render = False
    manual_unwrap(obj)

    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out)
    print(f"[unwrap_manual] done: {TARGET_NAME} mark_seam+follow_active -> {out}")


main()
