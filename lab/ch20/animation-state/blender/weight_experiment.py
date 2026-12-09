# ch020 段 1：权重实验（正常态 vs 失控态）同机位双帧渲染 + 权重恢复。
# 绑定原理归第 18 章 auto-rig（C070），本章只做手工域实验。
# 运行（任意目录）：
#   blender --background --factory-startup --python weight_experiment.py
# 产物：renders/weight-ok.png、renders/weight-fail.png、weight-experiment.blend、
#       animation-state.blend（恢复权重后的中性姿态底座）
import bpy
import json
from math import radians
from mathutils import Quaternion, Vector
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC_GLB = HERE.parent / "_work" / "robot-tier-a-rigged.glb"
RENDER_DIR = HERE / "renders"
FAIL_BONE = "bone_28"   # 右膝（右腿链 26→27→28→29 的第三骨）
PARENT_BONE = "bone_27"  # 权重改写的接收骨（制造膝邻域失配）
POSE_ANGLE_DEG = 60.0    # 屈膝角，两态同一姿态（后摆向，膝弯整体在画框内）

# ---------- 场景清空与导入 ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SRC_GLB))

arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
mesh_obj = next(o for o in bpy.context.scene.objects if o.type == "MESH")
print("[ch020] armature:", arm.name, "bones:", len(arm.data.bones))
print("[ch020] mesh:", mesh_obj.name, "verts:", len(mesh_obj.data.vertices))

# ---------- 相机与灯光（同机位，两态共用） ----------
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 50
cam = bpy.data.objects.new("cam", cam_data)
bpy.context.scene.collection.objects.link(cam)
bpy.context.scene.camera = cam

target_v = arm.matrix_world @ arm.pose.bones[FAIL_BONE].head
target = Vector((target_v.x * 0.6, target_v.y * 0.4, -0.55))
cam.location = (1.75, -1.15, target[2] + 0.18)
direction = target - cam.location
cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

world = bpy.data.worlds.new("world")
bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.85, 0.85, 0.85, 1.0)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.6

sun_data = bpy.data.lights.new("sun", type="SUN")
sun_data.energy = 3.0
sun = bpy.data.objects.new("sun", sun_data)
sun.rotation_euler = (radians(50), radians(15), radians(30))
bpy.context.scene.collection.objects.link(sun)

fill_data = bpy.data.lights.new("fill", type="AREA")
fill_data.energy = 250.0
fill_data.size = 2.0
fill = bpy.data.objects.new("fill", fill_data)
fill.location = (0.6, -1.2, -0.4)
fill.rotation_euler = (radians(70), 0, radians(-60))
bpy.context.scene.collection.objects.link(fill)

scene = bpy.context.scene
scene.render.resolution_x = 900
scene.render.resolution_y = 700
scene.render.image_settings.file_format = "PNG"
try:
    scene.render.engine = "BLENDER_EEVEE_NEXT"
except Exception:
    scene.render.engine = "BLENDER_WORKBENCH"
print("[ch020] render engine:", scene.render.engine)

# ---------- 屈膝姿态（世界 X 轴旋转 bone_28） ----------
pb = arm.pose.bones[FAIL_BONE]
pb.matrix = Quaternion((1.0, 0.0, 0.0), radians(POSE_ANGLE_DEG)).to_matrix().to_4x4() @ pb.matrix
bpy.context.view_layer.update()
print("[ch020] pose applied:", FAIL_BONE, POSE_ANGLE_DEG, "deg around world X")

# ---------- 权重捕获 ----------
vg_fail = mesh_obj.vertex_groups[FAIL_BONE]
vg_parent = mesh_obj.vertex_groups[PARENT_BONE]
gi_fail = vg_fail.index
captured = []  # [(vert_idx, 全部组权重快照)]
for v in mesh_obj.data.vertices:
    w = None
    for g in v.groups:
        if g.group == gi_fail:
            w = g.weight
            break
    if w and w > 0.0:
        captured.append((v.index, [(gg.group, gg.weight) for gg in v.groups]))
total_w = sum(dict(ws).get(gi_fail, 0.0) for _, ws in captured)
print("[ch020] captured verts:", len(captured), "total weight on", FAIL_BONE, ":", round(total_w, 4))

# ---------- 正常态渲染 ----------
scene.render.filepath = str(RENDER_DIR / "weight-ok.png")
bpy.ops.render.render(write_still=True)
print("[ch020] rendered weight-ok.png")

# ---------- 失控态：权重整体改写（bone_28 → bone_27，膝邻域失配） ----------
for vi, _ws in captured:
    w28 = next((g.weight for g in mesh_obj.data.vertices[vi].groups if g.group == gi_fail), 0.0)
    vg_fail.remove([vi])
    vg_parent.add([vi], w28, "ADD")
bpy.context.view_layer.update()
print("[ch020] weights rewritten:", FAIL_BONE, "->", PARENT_BONE, "(failure state)")

scene.render.filepath = str(RENDER_DIR / "weight-fail.png")
bpy.ops.render.render(write_still=True)
print("[ch020] rendered weight-fail.png")

# ---------- 失控态留档 blend ----------
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "weight-experiment.blend"))
print("[ch020] saved weight-experiment.blend (failure state, pose kept)")

# ---------- 权重恢复 + 姿态清零 ----------
for vi, ws in captured:
    vg_fail.add([vi], 0.0, "REPLACE")
    for gi, w in ws:
        mesh_obj.vertex_groups[gi].add([vi], w, "REPLACE")
# 移除失控改写时误入 bone_27 的增量：重建捕获快照已含 bone_27 原值，上面 REPLACE 覆盖回原值
pb.matrix = Quaternion((1.0, 0.0, 0.0), 0.0).to_matrix().to_4x4() @ pb.matrix
bpy.context.view_layer.update()

# 恢复对账：重捕获 bone_28 权重总量应与原始一致
total_after = 0.0
for v in mesh_obj.data.vertices:
    for g in v.groups:
        if g.group == gi_fail:
            total_after += g.weight
            break
print("[ch020] weight restore check: before=", round(total_w, 6), "after=", round(total_after, 6))

bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "animation-state.blend"))
print("[ch020] saved animation-state.blend (restored, neutral pose)")

meta = {
    "fail_bone": FAIL_BONE,
    "parent_bone": PARENT_BONE,
    "pose_angle_deg": POSE_ANGLE_DEG,
    "captured_verts": len(captured),
    "total_weight_before": round(total_w, 6),
    "total_weight_after": round(total_after, 6),
    "render_engine": scene.render.engine,
    "camera_lens_mm": 60,
    "resolution": [900, 700],
}
(HERE / "renders" / "weight-experiment-meta.json").write_text(
    json.dumps(meta, indent=2), encoding="utf-8")
print("[ch020] segment-1 done")
