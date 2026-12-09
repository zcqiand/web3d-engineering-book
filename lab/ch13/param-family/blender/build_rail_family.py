# -*- coding: utf-8 -*-
"""栏杆构件族工程搭建（ch13 实战：Geometry Nodes 节点树 + 参数树 + 变体对照渲染）。

一次运行完成四件事，全程无头：
  1. 从零搭出 GN 节点树（立柱实例化 + 扶手拼装），暴露四个可调参数；
  2. 生成 .blend 工程文件落 assets/（脚本参数即参数档位，可复现）；
  3. 遍历三档参数档位渲染对照截图（同机位规则、同光源，保证可比）；
  4. 把节点树结构导出 _work/gn-tree.json，供实测回执对账。

节点树与参数树在此各守所指：节点树指 GN 编辑器内的节点连线组织，
参数树指暴露给使用者（修改器参数面板）的可调参数集合。

复现（在本目录 lab/ch13/param-family/ 下）：
  blender.exe --background --factory-startup --python blender/build_rail_family.py

幂等：重跑即覆盖旧 .blend / 旧截图 / 旧结构清单。渲染入口先清默认场景残留
（残留默认 Cube 曾致无头渲染整帧空白，出全底色空 PNG），渲染后再做空画面自检。
"""
import json
import math
import os

import bpy
from mathutils import Vector

TARGET_NAME = "RailFamily"
TREE_NAME = "RailFamilyTree"
MODIFIER_NAME = "RailFamilyModifier"
LIGHT_NAME = "RailFamilySun"
CAM_NAME = "RailFamilyCam"
DEFAULT_SCENE_OBJECTS = ("Cube", "Light", "Camera")

# 参数树定义：四个可调项 = 名称 / 类型 / 范围 / 默认档位
# 范围收在滑条合理区间内，防止拖出奇异几何（如零档距导致立柱重叠）
PARAMS = [
    {"name": "立柱档距", "type": 'NodeSocketFloat', "min": 0.4, "max": 1.6,
     "default": 0.8, "subtype": 'DISTANCE'},
    {"name": "栏杆高度", "type": 'NodeSocketFloat', "min": 0.6, "max": 1.5,
     "default": 1.05, "subtype": 'DISTANCE'},
    {"name": "扶手截面", "type": 'NodeSocketFloat', "min": 0.02, "max": 0.08,
     "default": 0.04, "subtype": 'DISTANCE'},
    {"name": "立柱数量", "type": 'NodeSocketInt', "min": 2, "max": 24,
     "default": 6},
]

# 三档变体：紧凑 / 标准 / 跨宽（档位值即脚本可复现的全部参数输入）
VARIANTS = {
    "compact": {"立柱档距": 0.8, "栏杆高度": 1.05, "扶手截面": 0.04, "立柱数量": 6},
    "standard": {"立柱档距": 1.0, "栏杆高度": 1.10, "扶手截面": 0.05, "立柱数量": 10},
    "wide": {"立柱档距": 1.4, "栏杆高度": 1.20, "扶手截面": 0.06, "立柱数量": 14},
}


def lab_root():
    # lab 根 = 本脚本上一级（blender/ -> param-family/）
    return os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def purge_default_scene():
    """清掉启动场景残留的默认 Cube/Light/Camera（无头渲染出空 PNG 的根源）。"""
    for name in DEFAULT_SCENE_OBJECTS:
        obj = bpy.data.objects.get(name)
        if obj is not None:
            data = obj.data
            bpy.data.objects.remove(obj, do_unlink=True)
            if data is not None and data.users == 0:
                stores = {"Mesh": bpy.data.meshes, "Light": bpy.data.lights,
                          "Camera": bpy.data.cameras}
                store = stores.get(data.__class__.__name__)
                if store is not None:
                    store.remove(data)


def ident_of(tree, name):
    """按显示名查 socket 标识符：修改器参数通道以标识符为键（名字可重名，标识符不会）。"""
    for item in tree.interface.items_tree:
        if item.item_type == 'SOCKET' and item.name == name:
            return item.identifier
    raise KeyError(f"参数树里找不到 socket：{name}")


def build_tree():
    """搭节点树。数据流一条主线：参数进 -> 立柱阵列实例化 -> 扶手拼装 -> 合并 -> 落实例 -> 出。"""
    tree = bpy.data.node_groups.new(TREE_NAME, 'GeometryNodeTree')

    # 参数树登记：对外暴露的可调参数（几何入口 + 几何出口）
    ident = {}
    tree.interface.new_socket("构件", in_out='OUTPUT',
                              socket_type='NodeSocketGeometry')
    for spec in PARAMS:
        sock = tree.interface.new_socket(spec["name"], in_out='INPUT',
                                         socket_type=spec["type"])
        sock.default_value = spec["default"]
        sock.min_value = spec["min"]
        sock.max_value = spec["max"]
        if "subtype" in spec:
            sock.subtype = spec["subtype"]
        ident[spec["name"]] = sock.identifier

    n = tree.nodes
    gi = n.new("NodeGroupInput")
    go = n.new("NodeGroupOutput")
    gi.location = (-1200, 0)
    go.location = (500, 0)

    # 立柱阵列：网格线按档距等距铺点，立柱立方体逐点实例化
    line = n.new("GeometryNodeMeshLine")   # 偏移模式：起点 + 重复偏移 + 数量
    line.location = (-700, -100)
    line.inputs["Start Location"].default_value = (0.0, 0.0, 0.0)
    combine_off = n.new("ShaderNodeCombineXYZ")   # 档距 -> 偏移向量的 X 分量
    combine_off.location = (-900, -240)
    tree.links.new(gi.outputs[ident["立柱档距"]], combine_off.inputs["X"])
    tree.links.new(gi.outputs[ident["立柱数量"]], line.inputs["Count"])
    tree.links.new(combine_off.outputs["Vector"], line.inputs["Offset"])

    # 单根立柱：单位立方体经变换拉成截面×高度的柱体，并抬到地面以上半柱高
    post_cube = n.new("GeometryNodeMeshCube")
    post_cube.location = (-700, 200)
    combine_post_scale = n.new("ShaderNodeCombineXYZ")   # 立柱三个轴向尺寸
    combine_post_scale.location = (-900, 180)
    combine_post_pos = n.new("ShaderNodeCombineXYZ")     # 沿 Z 抬半柱高，让柱脚落在地面
    combine_post_pos.location = (-900, 20)
    half_height = n.new("ShaderNodeMath")   # 高度 × 0.5
    half_height.operation = 'MULTIPLY'
    half_height.inputs[1].default_value = 0.5
    half_height.location = (-1080, -30)
    post_xf = n.new("GeometryNodeTransform")
    post_xf.location = (-500, 180)
    tree.links.new(gi.outputs[ident["扶手截面"]], combine_post_scale.inputs["X"])
    tree.links.new(gi.outputs[ident["扶手截面"]], combine_post_scale.inputs["Y"])
    tree.links.new(gi.outputs[ident["栏杆高度"]], combine_post_scale.inputs["Z"])
    tree.links.new(gi.outputs[ident["栏杆高度"]], half_height.inputs[0])
    tree.links.new(half_height.outputs["Value"], combine_post_pos.inputs["Z"])
    tree.links.new(post_cube.outputs["Mesh"], post_xf.inputs["Geometry"])
    tree.links.new(combine_post_scale.outputs["Vector"], post_xf.inputs["Scale"])
    tree.links.new(combine_post_pos.outputs["Vector"], post_xf.inputs["Translation"])

    inst = n.new("GeometryNodeInstanceOnPoints")
    inst.location = (-300, 0)
    tree.links.new(line.outputs["Mesh"], inst.inputs["Points"])
    tree.links.new(post_xf.outputs["Geometry"], inst.inputs["Instance"])

    # 扶手：单位立方体沿 X 拉到全长，挪到立柱起点再抬到栏杆高度处
    rail_cube = n.new("GeometryNodeMeshCube")
    rail_cube.location = (-700, 460)
    combine_rail_scale = n.new("ShaderNodeCombineXYZ")   # 全长 × 截面 × 截面
    combine_rail_scale.location = (-900, 440)
    combine_rail_pos = n.new("ShaderNodeCombineXYZ")     # X 移半全长 + 抬到栏杆高度
    combine_rail_pos.location = (-900, 280)
    rail_xf = n.new("GeometryNodeTransform")
    rail_xf.location = (-500, 440)
    span = n.new("ShaderNodeMath")   # 全长 = (数量 - 1) × 档距：两端各立一根柱
    span.operation = 'SUBTRACT'
    span.inputs[1].default_value = 1.0
    span.location = (-1240, 340)
    total = n.new("ShaderNodeMath")
    total.operation = 'MULTIPLY'
    total.location = (-1080, 340)
    tree.links.new(gi.outputs[ident["立柱数量"]], span.inputs[0])
    tree.links.new(span.outputs["Value"], total.inputs[0])
    tree.links.new(gi.outputs[ident["立柱档距"]], total.inputs[1])
    half_span = n.new("ShaderNodeMath")   # 全长 × 0.5：立方体网格以原点为中心，须先挪正起点
    half_span.operation = 'MULTIPLY'
    half_span.inputs[1].default_value = 0.5
    half_span.location = (-1080, 150)
    tree.links.new(total.outputs["Value"], half_span.inputs[0])
    tree.links.new(half_span.outputs["Value"], combine_rail_pos.inputs["X"])
    tree.links.new(total.outputs["Value"], combine_rail_scale.inputs["X"])
    tree.links.new(gi.outputs[ident["扶手截面"]], combine_rail_scale.inputs["Y"])
    tree.links.new(gi.outputs[ident["扶手截面"]], combine_rail_scale.inputs["Z"])
    tree.links.new(gi.outputs[ident["栏杆高度"]], combine_rail_pos.inputs["Z"])
    tree.links.new(rail_cube.outputs["Mesh"], rail_xf.inputs["Geometry"])
    tree.links.new(combine_rail_scale.outputs["Vector"], rail_xf.inputs["Scale"])
    tree.links.new(combine_rail_pos.outputs["Vector"], rail_xf.inputs["Translation"])

    # 合并 -> 落实例：导出与渲染前把实例折成真实网格
    join = n.new("GeometryNodeJoinGeometry")
    join.location = (-120, 0)
    realize = n.new("GeometryNodeRealizeInstances")
    realize.location = (60, 0)
    tree.links.new(inst.outputs["Instances"], join.inputs["Geometry"])
    tree.links.new(rail_xf.outputs["Geometry"], join.inputs["Geometry"])
    tree.links.new(join.outputs["Geometry"], realize.inputs["Geometry"])
    tree.links.new(realize.outputs["Geometry"], go.inputs["构件"])
    return tree


def build_object(tree):
    """目标对象 + GN 修改器：材质着色为同一基础色，三档对照只差参数。"""
    mesh = bpy.data.meshes.new(TARGET_NAME + "Mesh")
    obj = bpy.data.objects.new(TARGET_NAME, mesh)
    bpy.context.scene.collection.objects.link(obj)

    mat = bpy.data.materials.new("RailFamilyMat")
    mat.use_nodes = True
    bsdf = next(x for x in mat.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (0.30, 0.44, 0.62, 1.0)
    obj.data.materials.append(mat)

    mod = obj.modifiers.new(MODIFIER_NAME, 'NODES')
    mod.node_group = tree
    return obj, mod


def set_params(mod, values):
    """按档位写参数：新通道形态 = properties.inputs[标识符]["value"]。"""
    tree = mod.node_group
    for name, value in values.items():
        mod.properties.inputs[ident_of(tree, name)]["value"] = value


def render_variant(mod, tree, values, out_png, res_x=1024, res_y=640):
    """同机位规则：相机按当前档位包围盒取景，三档对照构图一致。"""
    set_params(mod, values)
    # 缓存击穿：后台改参数不自动标脏，重指派节点组逼修改器整套重算，
    # 否则包围盒取到上一档的求值结果，取景会按旧档位裁切
    mod.node_group = None
    mod.node_group = tree
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    obj_eval = bpy.data.objects[TARGET_NAME].evaluated_get(dg)
    bbox = [obj_eval.matrix_world @ Vector(c) for c in obj_eval.bound_box]
    xs = [p.x for p in bbox]
    zs = [p.z for p in bbox]
    cx, cz = (min(xs) + max(xs)) / 2.0, (min(zs) + max(zs)) / 2.0
    span = max(max(xs) - min(xs), max(zs) - min(zs), 0.1)

    # 相机与光源先清旧再建：保证幂等重跑截图像素一致
    for name in (CAM_NAME, LIGHT_NAME):
        old = bpy.data.objects.get(name)
        if old is not None:
            data = old.data
            bpy.data.objects.remove(old, do_unlink=True)
            if data is not None and data.users == 0:
                store = {"CAMERA": bpy.data.cameras,
                         "LIGHT": bpy.data.lights}.get(data.__class__.__name__)
                if store is not None:
                    store.remove(data)

    cam_data = bpy.data.cameras.new(CAM_NAME)
    cam_data.type = 'ORTHO'   # 正交取景：长构件不因透视倾斜，三档对照形态可比
    cam_data.ortho_scale = span * 1.15
    cam = bpy.data.objects.new(CAM_NAME, cam_data)
    bpy.context.scene.collection.objects.link(cam)
    dist = span * 1.35   # 正交下距离只影响裁剪，保持足量余量即可
    cam.location = (cx, -dist, cz + span * 0.25)
    # 镜头从 -Y 上方指向构件中心：先立起俯角，再绕 Z 对准中心
    pitch = math.atan2(span * 0.25, dist)
    cam.rotation_euler = (math.pi / 2.0 - pitch, 0.0, 0.0)
    bpy.context.scene.camera = cam

    sun_data = bpy.data.lights.new(LIGHT_NAME, 'SUN')
    sun_data.energy = 3.0
    sun = bpy.data.objects.new(LIGHT_NAME, sun_data)
    bpy.context.scene.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(50.0), 0.0, math.radians(20.0))

    scene = bpy.context.scene
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)

    # 空画面自检：整帧近乎单一底色 = 构件没进帧，宁可报错也不让空图过验收
    img = bpy.data.images.load(out_png)
    reds = img.pixels[0::4]
    uniq = len({round(v, 3) for v in reds})
    w, h = img.size
    bpy.data.images.remove(img)
    if uniq < 10:
        raise RuntimeError(f"截图疑似空画面（整帧仅 {uniq} 种取值）：{out_png}")
    return {"width": w, "height": h}


def dump_tree_report(tree):
    """节点树结构清单：节点类型 + 连线拓扑 + 参数树，供实测回执对账。"""
    sockets = {}
    for item in tree.interface.items_tree:
        if item.item_type == 'SOCKET':
            sockets[item.identifier] = {
                "name": item.name,
                "in_out": item.in_out,
                "type": item.socket_type,
            }
    nodes = []
    for node in tree.nodes:
        nodes.append({"name": node.name, "type": node.bl_idname,
                      "operation": getattr(node, "operation", None)})
    links = []
    for link in tree.links:
        links.append({
            "from": f"{link.from_node.name}.{link.from_socket.name}",
            "to": f"{link.to_node.name}.{link.to_socket.name}",
        })
    params = []
    for item in tree.interface.items_tree:
        if item.item_type == 'SOCKET' and item.in_out == 'INPUT':
            params.append({
                "name": item.name,
                "identifier": item.identifier,
                "type": item.socket_type,
                "default": item.default_value,
                "min": item.min_value,
                "max": item.max_value,
            })
    return {"tree_name": tree.name, "sockets": sockets,
            "nodes": nodes, "links": links, "params": params}


def main():
    root = lab_root()
    assets = os.path.join(root, "assets")
    work = os.path.join(root, "_work")
    os.makedirs(assets, exist_ok=True)
    os.makedirs(work, exist_ok=True)
    os.makedirs(os.path.join(assets, "screenshots"), exist_ok=True)

    purge_default_scene()
    tree = build_tree()
    obj, mod = build_object(tree)

    # 工程文件先落盘（默认档位即 socket 默认值），再进渲染循环
    blend_path = os.path.join(assets, "param-family.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    report = dump_tree_report(tree)
    report_path = os.path.join(work, "gn-tree.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)

    shots = []
    for key, values in VARIANTS.items():
        out_png = os.path.abspath(os.path.join(assets, "screenshots",
                                               f"rail-{key}.png"))
        size = render_variant(mod, tree, values, out_png)
        shots.append({"file": os.path.basename(out_png), "variant": key,
                      "params": values, **size})
        print(f"[build_rail_family] {key} -> {out_png}")

    # 渲染完把工程存回默认档位状态（重开 .blend 即默认构件）
    set_params(mod, {p["name"]: p["default"] for p in PARAMS})
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[build_rail_family] blend={blend_path}")
    print(f"[build_rail_family] tree_report={report_path} "
          f"nodes={len(report['nodes'])} links={len(report['links'])} "
          f"params={len(report['params'])}")
    print("[build_rail_family] shots=" + json.dumps(shots, ensure_ascii=False))


main()
