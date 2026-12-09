# ch016 烘焙脚本（Blender 无头，Cycles）。
# 把清理后高模（_work/cleaned-high.glb）的表面细节预计算写入低模贴图：
# 法线烘焙（selected_to_active）+ AO 烘焙（AO=环境光遮蔽），
# 贴图落 assets/baked/，烘焙后低模带法线贴图材质导出 assets/refined/，
# 烘焙前后同机位渲染对照落 assets/screenshots/。
# 运行（任意目录）：
#   blender --background --factory-startup --python blender/bake.py
import json
from math import radians
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
LAB = HERE.parent
HIGH = LAB / "_work/cleaned-high.glb"
LOW = LAB / "_work/robot-tier-a-lowpoly.glb"
BAKED_DIR = LAB / "assets/baked"
REFINED = LAB / "assets/refined/robot-tier-a-refined.glb"
SHOT_DIR = LAB / "assets/screenshots"
REPORT = LAB / "_work/bake-report.json"

TEX_SIZE = 1024
NORMAL_SAMPLES = 16
AO_SAMPLES = 32
RAY_DISTANCE = 0.08
MARGIN = 8


def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    return [o for o in bpy.data.objects if o not in before]


def setup_render(scene):
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 800
    scene.render.resolution_y = 800
    scene.world = bpy.data.worlds.new("w")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.4, 0.4, 0.42, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    scene.view_settings.view_transform = 'Standard'
    key = bpy.data.lights.new("key", 'AREA'); key.energy = 150; key.size = 4
    ko = bpy.data.objects.new("key", key); scene.collection.objects.link(ko)
    ko.location = (3, -2, 4)
    ko.rotation_euler = (radians(35), radians(-15), radians(30))
    fill = bpy.data.lights.new("fill", 'AREA'); fill.energy = 60; fill.size = 5
    fo = bpy.data.objects.new("fill", fill); scene.collection.objects.link(fo)
    fo.location = (-4, -1, 2)
    fo.rotation_euler = (radians(75), radians(30), 0)
    cam = bpy.data.cameras.new("cam"); cam.lens = 50
    co = bpy.data.objects.new("cam", cam); scene.collection.objects.link(co)
    co.location = (3.4, -3.4, 1.6)
    co.rotation_euler = (radians(70), 0, radians(45))
    scene.camera = co
    return co


def frame_camera(cam_obj, target):
    from mathutils import Vector
    bb = [target.matrix_world @ Vector(c) for c in target.bound_box]
    center = sum(bb, Vector()) / 8
    height = max(v.z for v in bb) - min(v.z for v in bb)
    cam_obj.location = center + Vector((2.6, -2.6, 0.5))
    # 目标竖直中部对准视线
    direction = center + Vector((0, 0, height * 0.05)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def render(scene, path):
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    setup_render(scene)

    high = max((o for o in import_glb(HIGH) if o.type == 'MESH'),
               key=lambda o: len(o.data.polygons))
    low = max((o for o in import_glb(LOW) if o.type == 'MESH'),
              key=lambda o: len(o.data.polygons))
    low.name = "robot-tier-a-refined"
    low.data.name = "robot-tier-a-refined"
    # 高模只作烘焙投射源：全程不参与渲染（对照帧互斥出现）
    high.hide_render = True
    # 投射源同样焊接+补洞：尖刺切口是开放边界，射线会打进壳体烘出垃圾法线
    bpy.ops.object.select_all(action='DESELECT')
    high.select_set(True)
    bpy.context.view_layer.objects.active = high
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-6)
    bpy.ops.mesh.fill_holes(sides=0)
    bpy.ops.object.mode_set(mode='OBJECT')

    # 烘焙前渲染：低模纯色态（同机位，细节保留度对照的「前」帧）
    mat = bpy.data.materials.new("robot-refined-mat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.78, 0.80, 0.83, 1)
    bsdf.inputs["Metallic"].default_value = 0.1
    bsdf.inputs["Roughness"].default_value = 0.55
    low.data.materials.clear()
    low.data.materials.append(mat)
    # 机位全程固定一次：三帧对照共用，不逐对象重新取景
    frame_camera(scene.camera, low)
    scene.cycles.samples = 64
    render(scene, SHOT_DIR / "bake-before-lowpoly.png")

    # 烘焙贴图两张：法线（Non-Color）与 AO。
    # 先填中性底色再烘（use_clear 关掉）：射线未命中的 texel 留中性值而不是黑，
    # 黑 texel 当切线法线用会渲染成黑色斑块
    def fill_image(img, rgb):
        n = img.size[0] * img.size[1]
        buf = np.empty(n * 4, dtype=np.float32)
        buf[0::4], buf[1::4], buf[2::4], buf[3::4] = rgb[0], rgb[1], rgb[2], 1.0
        img.pixels.foreach_set(buf)

    normal_img = bpy.data.images.new("robot-tier-a-normal", TEX_SIZE, TEX_SIZE)
    normal_img.colorspace_settings.name = 'Non-Color'
    fill_image(normal_img, (0.5, 0.5, 1.0))
    ao_img = bpy.data.images.new("robot-tier-a-ao", TEX_SIZE, TEX_SIZE)
    fill_image(ao_img, (1.0, 1.0, 1.0))

    node_tree = mat.node_tree
    n_tex = node_tree.nodes.new('ShaderNodeTexImage'); n_tex.image = normal_img
    n_map = node_tree.nodes.new('ShaderNodeNormalMap')
    node_tree.links.new(n_tex.outputs['Color'], n_map.inputs['Color'])
    node_tree.links.new(n_map.outputs['Normal'], bsdf.inputs['Normal'])
    ao_tex = node_tree.nodes.new('ShaderNodeTexImage'); ao_tex.image = ao_img

    # 法线烘焙（selected_to_active：本机写作时 Blender 版本的语义为
    # selected=投射源（高模）、active=持图目标（低模），实测判例见回执）
    node_tree.nodes.active = n_tex
    scene.cycles.samples = NORMAL_SAMPLES
    bpy.ops.object.select_all(action='DESELECT')
    high.select_set(True)
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.bake(type='NORMAL',
                        use_selected_to_active=True,
                        use_clear=False,
                        max_ray_distance=RAY_DISTANCE,
                        margin=MARGIN)
    # 贴图修瑕：打进高模壳体内壁的射线会烘出 Z 为负的切线法线（渲染成黑斑），
    # 这些 texel 钳回中性值。判定与替换都是确定性操作，可复现。
    w, h = normal_img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    normal_img.pixels.foreach_get(px)
    z = px[2::4] * 2.0 - 1.0
    bad = z < 0.05
    px[0::4][bad] = 0.5
    px[1::4][bad] = 0.5
    px[2::4][bad] = 1.0
    r_bad = int(bad.sum())
    normal_img.pixels.foreach_set(px)
    normal_img.update()
    normal_img.filepath_raw = str(BAKED_DIR / "robot-tier-a-normal.png")
    normal_img.file_format = 'PNG'
    normal_img.save()

    # AO 烘焙：仅低模自身（active 持 AO 图像节点为烘焙目标）
    node_tree.nodes.active = ao_tex
    n_tex.mute = True
    scene.cycles.samples = AO_SAMPLES
    bpy.ops.object.select_all(action='DESELECT')
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.bake(type='AO', use_clear=False, margin=MARGIN)
    ao_img.filepath_raw = str(BAKED_DIR / "robot-tier-a-ao.png")
    ao_img.file_format = 'PNG'
    ao_img.save()
    n_tex.mute = False
    node_tree.nodes.active = n_tex

    # 烘焙后渲染：低模带法线贴图态（同机位同光照，「后」帧）
    scene.cycles.samples = 64
    render(scene, SHOT_DIR / "bake-after-normalmap.png")

    # 精修后资产落正式产物：带法线贴图材质的 glb
    REFINED.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    bpy.ops.export_scene.gltf(filepath=str(REFINED), export_format='GLB',
                              export_image_format='AUTO', use_selection=True)

    # 高模对照帧（重拓扑「前」）：纯色高模同机位
    high_mat = bpy.data.materials.new("robot-high-mat")
    high_mat.use_nodes = True
    hbsdf = high_mat.node_tree.nodes["Principled BSDF"]
    hbsdf.inputs["Base Color"].default_value = (0.78, 0.80, 0.83, 1)
    hbsdf.inputs["Metallic"].default_value = 0.1
    hbsdf.inputs["Roughness"].default_value = 0.55
    high.data.materials.clear()
    high.data.materials.append(high_mat)
    low.hide_render = True
    high.hide_render = False
    render(scene, SHOT_DIR / "topo-before-highpoly.png")

    report = {
        "bake_engine": "Cycles",
        "texture_size": TEX_SIZE,
        "normal_samples": NORMAL_SAMPLES,
        "ao_samples": AO_SAMPLES,
        "max_ray_distance": RAY_DISTANCE,
        "margin": MARGIN,
        "normal_map": str(BAKED_DIR / "robot-tier-a-normal.png"),
        "ao_map": str(BAKED_DIR / "robot-tier-a-ao.png"),
        "refined_glb": str(REFINED),
        "normal_clamped_texels": r_bad,
        "screenshots": ["bake-before-lowpoly.png", "bake-after-normalmap.png",
                        "topo-before-highpoly.png"],
    }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("BAKE_REPORT", json.dumps(report, ensure_ascii=False))


main()
