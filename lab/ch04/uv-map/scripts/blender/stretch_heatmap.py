# -*- coding: utf-8 -*-
"""UV 拉伸热力图验证（ch4 实战·验收动作：热力图验证/零拉伸留档）。

判读口径：画面颜色均匀（全绿）= 零拉伸成立；出现黄/红即该区域 UV 面积与 3D 面积
不成比例（拉伸区），颜色越暖拉伸越大。两策略对照用法：分别以 STRATEGY=smart 与
STRATEGY=manual 各跑一次，输出 heatmap-smart.png / heatmap-manual.png 并排比对，
颜色整体更均匀（更绿）者，该展开策略对这张模型的接缝划分质量更高。

入口行为（均幂等：重跑即覆盖旧 PNG，颜色属性/材质/相机先清旧再建）：
  A. 从策略 .blend 打开（推荐）：
     blender.exe --background assets/uv-smart.blend --python scripts/blender/stretch_heatmap.py -- STRATEGY=smart
     blender.exe --background assets/uv-manual.blend --python scripts/blender/stretch_heatmap.py -- STRATEGY=manual
     直接读取 .blend 里已展开的 UV 计算拉伸并渲染。
  B. 空白场景独立运行（不带 .blend）：
     blender.exe --background --python scripts/blender/stretch_heatmap.py -- STRATEGY=smart
     自动重建演示模型并按 STRATEGY 现场执行对应展开，再渲染热力图。

可配参数（KEY=VALUE，均可省略）：
  STRATEGY=smart|manual   默认 smart；决定默认输入名与输出文件名
  OUT=<路径>              PNG 输出位置，默认 <lab根>/assets/heatmap-<策略名>.png

版本口径：Blender 5.2 LTS（书仓 version-lock.json blender 条目，verified=measured）。
渲染走默认 EEVEE：--background 下 GPU 不可用时 Blender 自动回退软件渲染，
只影响速度、不影响热力图结果。本脚本自包含、不跨文件 import unwrap 脚本
（blender --python 的 sys.path 不含脚本目录，CLI 入口下跨文件导入不可依赖）。
"""
import math
import os
import sys

import bpy
import bmesh

TARGET_NAME = "UVLab_Target"
ATTR_NAME = "stretch"
CAM_NAME = "UVLab_Cam"
DEFAULT_SCENE_OBJECTS = ("Cube", "Light", "Camera")


def purge_default_scene():
    """清掉启动场景残留的默认 Cube/Light/Camera（5.2 实测：残留 Cube 会让
    --background 下 EEVEE 渲染整帧空白，出全底色空 PNG）。"""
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
    """删除同名旧对象后重建演示模型（与两份 unwrap 脚本同几何，但先不建 UV 层）。"""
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
    return obj


def select_strategy_seams(bm):
    """接缝规则与 unwrap_manual.py 逐字同口径：赤道整圈 + 一条 +X 侧经线。"""
    for e in bm.edges:
        e.select_set(False)
    for e in bm.edges:
        zs = [v.co.z for v in e.verts]
        on_equator = all(abs(z) < 1e-4 for z in zs)
        on_meridian = all(abs(v.co.y) < 1e-4 and v.co.x > 0 for v in e.verts)
        if on_equator or on_meridian:
            e.select_set(True)


def apply_strategy(obj, strategy):
    """入口 B 的现场展开：参数与两份 unwrap 脚本逐字同口径，保证独立运行结果可比。"""
    bpy.context.view_layer.objects.active = obj
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    if strategy == "smart":
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.03)
    else:
        bm = bmesh.from_edit_mesh(obj.data)
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.mark_seam(clear=True)  # 5.x 起参数由 use_clear 改名 clear（5.2 实测）
        select_strategy_seams(bm)
        bmesh.update_edit_mesh(obj.data)
        bpy.ops.mesh.mark_seam(clear=False)
        bpy.ops.mesh.select_all(action="SELECT")
        bm.faces.active = min(bm.faces, key=lambda f: abs(f.calc_center_median().z))
        bmesh.update_edit_mesh(obj.data)
        bpy.ops.uv.follow_active_quads(mode="LENGTH_AVERAGE")  # 5.x 枚举，旧 LENGTH_AREA 已移除
    bpy.ops.object.mode_set(mode="OBJECT")


def face_uv_area(face, uv_layer):
    """UV 多边形面积：扇形三角化叉积求和（三角面/四边面通用，不依赖面片凸性之外的假设）。"""
    uvs = [loop[uv_layer].uv for loop in face.loops]
    area = 0.0
    for i in range(1, len(uvs) - 1):
        ax, ay = uvs[0]
        bx, by = uvs[i]
        cx, cy = uvs[i + 1]
        area += abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) * 0.5
    return area


def per_face_stretch(obj):
    """逐面拉伸量：UV 面积（全局对齐后）与 3D 面积之比，取 max(r, 1/r)——压扁与拉长同等计为畸变，1.0 即零拉伸。"""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    uv_layer = bm.loops.layers.uv.active
    if uv_layer is None:
        bm.free()
        raise RuntimeError("目标模型没有 UV 层：请先用 unwrap 脚本展开（入口 A），或去掉 .blend 让本脚本现场展开（入口 B）")
    areas3d = [f.calc_area() for f in bm.faces]
    areas_uv = [face_uv_area(f, uv_layer) for f in bm.faces]
    bm.free()
    if sum(areas_uv) <= 0:
        raise RuntimeError("UV 层全空：展开未生效，请检查 unwrap 脚本输出")
    # 全局对齐尺度：把 UV 总面积缩放到与 3D 总面积一致，比值才以 1.0 为零拉伸基准
    # （整体缩放不是拉伸，若不对齐，任何展开都会被整体比例误判成全域畸变）
    s = (sum(areas3d) / sum(areas_uv)) ** 0.5
    stretch = []
    for a3, au in zip(areas3d, areas_uv):
        r = (au * s * s) / a3 if a3 > 0 else 1.0
        stretch.append(max(r, 1.0 / r))
    return stretch


def paint_stretch(obj, stretch):
    """把逐面拉伸量写成角点级颜色属性（每面四角同色=面块着色）+ 自发光材质直出颜色。"""
    mesh = obj.data
    old_attr = mesh.color_attributes.get(ATTR_NAME)
    if old_attr is not None:
        mesh.color_attributes.remove(old_attr)
    attr = mesh.color_attributes.new(name=ATTR_NAME, type="FLOAT_COLOR", domain="CORNER")
    # 绿(1.0，零拉伸) -> 黄(2.0) -> 红(3.0+) 的线性梯度：阈值取 1..3 覆盖常见畸变量级
    for poly, s_val in zip(mesh.polygons, stretch):
        t = min(max(s_val - 1.0, 0.0) / 2.0, 1.0)
        if t < 0.5:
            k = t / 0.5
            r, g, b = k, 1.0, 0.0          # 绿 -> 黄
        else:
            k = (t - 0.5) / 0.5
            r, g, b = 1.0, 1.0 - k, 0.0    # 黄 -> 红
        for li in poly.loop_indices:
            attr.data[li].color = (r, g, b, 1.0)
    mesh.update()

    # 材质走 Attribute -> Emission：不经光照、不依赖 viewport 着色模式，--background 渲染下颜色即数据本身
    name = "UVLab_Heatmap"
    old_mat = bpy.data.materials.get(name)
    if old_mat is not None:
        bpy.data.materials.remove(old_mat)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    emit = nodes.new("ShaderNodeEmission")
    attr_node = nodes.new("ShaderNodeAttribute")
    attr_node.attribute_name = ATTR_NAME
    links.new(attr_node.outputs["Color"], emit.inputs["Color"])
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    if obj.material_slots:
        obj.material_slots[0].material = mat
    else:
        mesh.materials.append(mat)


def render_heatmap(out_png):
    """正对目标对象的正交感相机 + EEVEE 离屏渲染出 PNG（先清旧相机，保证幂等）。"""
    old_cam = bpy.data.objects.get(CAM_NAME)
    if old_cam is not None:
        cam_data = old_cam.data
        bpy.data.objects.remove(old_cam, do_unlink=True)
        if cam_data.users == 0:
            bpy.data.cameras.remove(cam_data)
    cam_data = bpy.data.cameras.new(CAM_NAME)
    cam_obj = bpy.data.objects.new(CAM_NAME, cam_data)
    bpy.context.scene.collection.objects.link(cam_obj)
    cam_obj.location = (0.0, -3.2, 0.0)
    cam_obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)  # 绕 X 转 90 度：镜头从 -Y 指向原点

    scene = bpy.context.scene
    scene.camera = cam_obj
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 1024
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    # 空画面自检：整帧近乎单一底色 = 几何体没进帧（坑：残留默认 Cube 曾致 EEVEE
    # 空帧），宁可报错重跑也不能让空图静默过验收
    img = bpy.data.images.load(out_png)
    reds = img.pixels[0::4]
    uniq = len({round(v, 3) for v in reds})
    bpy.data.images.remove(img)
    if uniq < 10:
        raise RuntimeError(f"热力图疑似空画面（整帧仅 {uniq} 种取值）：请检查场景是否残留默认对象")


def main():
    kv = parse_kv_args()
    strategy = kv.get("STRATEGY", "smart").lower()
    if strategy not in ("smart", "manual"):
        raise SystemExit(f"[stretch_heatmap] STRATEGY 只接受 smart|manual，收到：{kv.get('STRATEGY')}")
    out = kv.get("OUT") or os.path.join(lab_root(), "assets", f"heatmap-{strategy}.png")
    out = out if os.path.isabs(out) else os.path.abspath(out)

    obj = bpy.data.objects.get(TARGET_NAME) or rebuild_target()
    if obj.name in bpy.context.view_layer.objects:
        obj.hide_viewport = False
        obj.hide_render = False
    purge_default_scene()
    # 有 UV 层（入口 A）直接读取；空白场景（入口 B）先按策略现场展开
    if not obj.data.uv_layers:
        apply_strategy(obj, strategy)
    stretch = per_face_stretch(obj)
    paint_stretch(obj, stretch)
    # 逐面拉伸统计（判读口径=相对比较：更均匀者胜；球面到平面固有畸变，极点暖色属预期）
    n = len(stretch)
    print(f"[stretch_heatmap] stats: strategy={strategy} faces={n} "
          f"min={min(stretch):.4f} max={max(stretch):.4f} mean={sum(stretch) / n:.4f}")

    os.makedirs(os.path.dirname(out), exist_ok=True)
    render_heatmap(out)
    print(f"[stretch_heatmap] done: strategy={strategy} -> {out}（判读：均匀绿=零拉伸，黄/红=拉伸区）")


main()
