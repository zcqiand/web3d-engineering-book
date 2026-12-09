# ch020 段 2：idle/walk 关键帧剪辑 + glTF 动画导出（.glb）。
# 消费段 1 产出的 animation-state.blend（权重已恢复、中性姿态）。
# 运行（任意目录）：
#   blender --background --factory-startup --python make_clips.py
# 产物：assets/robot-tier-a-animated.glb、animation-state.blend（含双 action 回存）、
#       renders/export-options.json（导出选项实录）
import bpy
import json
from math import radians
from mathutils import Quaternion, Vector, Matrix
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT_GLB = HERE.parent / "assets" / "robot-tier-a-animated.glb"

FPS = 30
IDLE_FRAMES = 91   # 1..91 首尾同姿，3.0s 循环（无缝）
WALK_FRAMES = 37   # 1..37 首尾同姿，1.2s 循环（无缝）

bpy.ops.wm.open_mainfile(filepath=str(HERE / "animation-state.blend"))
arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
mesh_obj = next(o for o in bpy.context.scene.objects if o.type == "MESH")

scene = bpy.context.scene
scene.render.fps = FPS
scene.frame_start = 1

# 幂等清理：清掉历史 action（含 fake user），保证剪辑名恰为 idle/walk
for act in list(bpy.data.actions):
    bpy.data.actions.remove(act)
if arm.animation_data:
    arm.animation_data.action = None

# 骨架空间里的世界 X 轴（腿/臂前后摆动轴）
axis_arm = (arm.matrix_world.inverted().to_3x3() @ Vector((1.0, 0.0, 0.0))).normalized()


def drive(pb_name, angle_deg):
    """把骨骼转到相对 rest 的骨架空间绕 axis_arm 旋转 angle_deg 的姿态。"""
    pb = arm.pose.bones[pb_name]
    rest_ml = pb.bone.matrix_local
    head = rest_ml.translation
    rot = Quaternion(axis_arm, radians(angle_deg)).to_matrix().to_4x4()
    pb.matrix = Matrix.Translation(head) @ rot @ Matrix.Translation(head).inverted() @ rest_ml  # 绕自身头位旋转


def key_driven(bones, frame):
    for name in bones:
        pb = arm.pose.bones[name]
        pb.keyframe_insert(data_path="rotation_quaternion", frame=frame)


def build_action(name, frames, per_frame):
    """per_frame(f_idx, n) -> dict {bone_name: angle_deg, 'bone_0_locz': dz}"""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data_create()
    arm.animation_data.action = act
    driven = []
    for f in range(1, frames + 1):
        poses = per_frame(f, frames)
        if f == 1:
            driven = list(k for k in poses if not k.endswith("_locz"))
        # 复位（骨架空间 rest），再按帧驱动
        for bname in driven:
            pb = arm.pose.bones[bname]
            pb.matrix = pb.bone.matrix_local.copy()
        for bname, ang in poses.items():
            if bname.endswith("_locz"):
                continue
            drive(bname, ang)
        if "bone_0_locz" in poses:
            root = arm.pose.bones["bone_0"]
            rest_loc = root.bone.matrix_local.translation
            root.location = rest_loc + Vector((0.0, 0.0, poses["bone_0_locz"]))
            root.keyframe_insert(data_path="location", frame=f)
        key_driven(driven, f)
    return act


def idle_pose(f, n):
    t = (f - 1) / (n - 1) * 6.28318
    return {
        "bone_1": 2.0 * __import__("math").sin(t),        # 呼吸：脊柱缓摆
        "bone_2": 1.0 * __import__("math").sin(t + 0.5),
        "bone_6": 2.5 * __import__("math").sin(t + 1.0),  # 双臂微摆（相位错开）
        "bone_16": 2.5 * __import__("math").sin(t + 2.2),
    }


def walk_pose(f, n):
    t = (f - 1) / (n - 1) * 6.28318
    return {
        "bone_27": 25.0 * __import__("math").sin(t),               # 右大腿
        "bone_31": 25.0 * __import__("math").sin(t + 3.14159),     # 左大腿（反相）
        "bone_28": 15.0 * __import__("math").sin(t + 0.9),         # 右膝（相位滞后）
        "bone_32": 15.0 * __import__("math").sin(t + 0.9 + 3.14159),
        "bone_7": 12.0 * __import__("math").sin(t + 3.14159),      # 右臂与右腿反相
        "bone_17": 12.0 * __import__("math").sin(t),               # 左臂与左腿反相
        "bone_0_locz": 0.012 * __import__("math").sin(2 * t),      # 重心每周期两起两落
    }


idle = build_action("idle", IDLE_FRAMES, idle_pose)
walk = build_action("walk", WALK_FRAMES, walk_pose)
print("[ch020] actions:", idle.name, idle.frame_range, "/", walk.name, walk.frame_range)

bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "animation-state.blend"))
print("[ch020] animation-state.blend re-saved with both actions")

# ---------- glTF 导出（仅骨架+网格；ACTIONS 模式） ----------
options = {
    "export_format": "GLB",
    "export_animations": True,
    "export_animation_mode": "ACTIONS",
    "export_frame_range": False,          # 各剪辑按自身关键帧范围采样
    "export_force_sampling": True,        # 面板默认：采样 bake
    "export_optimize_animation_size": True,
    "export_skins": True,
    "use_selection": True,
    "export_yup": True,
}
arm.select_set(True)
mesh_obj.select_set(True)
bpy.context.view_layer.objects.active = arm
res = bpy.ops.export_scene.gltf(filepath=str(OUT_GLB), **options)
print("[ch020] export result:", res)
(HERE / "renders" / "export-options.json").write_text(
    json.dumps({"target": str(OUT_GLB), "options": options, "operator_result": str(res),
                "fps": FPS, "idle_frames": IDLE_FRAMES, "walk_frames": WALK_FRAMES},
               indent=2), encoding="utf-8")
print("[ch020] segment-2 done")
