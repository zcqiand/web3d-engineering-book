# ch016 重拓扑脚本（Blender 无头）。
# 输入：clean_high.py 产出的清理后高模（尖刺与碎屑已剔、绕向已统一）。
# 工艺：体素重网格出规整低面数拓扑（体素尺寸扫描后按面数窗口取档）→
# 平滑着色 → Smart UV 展开 → 导出低模。UV 验收口径按第 4 章流程卡
# （展开、热力图验证、零拉伸留档）回指，本脚本只执行展开这一步。
# 运行（任意目录）：
#   blender --background --factory-startup --python blender/voxel_topo.py
import json
from math import radians
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
LAB = HERE.parent
SRC = LAB / "_work/cleaned-high.glb"
OUT_LOW = LAB / "_work/robot-tier-a-lowpoly.glb"  # 预烘焙中间件（正式区只落最终精修件）
REPORT = LAB / "_work/topo-report.json"

# 体素尺寸扫描档位：从细到粗，第一个落在面数窗口内的即入选
VOXEL_SCAN = [0.022, 0.024, 0.026, 0.028, 0.03, 0.034, 0.038]
TRI_WINDOW = (18000, 24000)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    return [o for o in bpy.data.objects if o not in before]


def count_tris(obj):
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


def main():
    clear_scene()
    objs = import_glb(SRC)
    low = max((o for o in objs if o.type == 'MESH'),
              key=lambda o: len(o.data.polygons))
    tris_in = count_tris(low)

    # 重网格前置：焊接重复顶点、补开放边界（尖刺切口的洞会让体素化体积失效）
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-6)
    bpy.ops.mesh.fill_holes(sides=0)
    bpy.ops.object.mode_set(mode='OBJECT')
    tris_welded = count_tris(low)

    # 体素重网格扫描：记录每档面数，取窗口内最细体素（细节保留最多）
    scan = []
    chosen = None
    bpy.context.view_layer.objects.active = low
    low.select_set(True)
    for vs in VOXEL_SCAN:
        mod = low.modifiers.new(name="remesh", type='REMESH')
        mod.mode = 'VOXEL'
        mod.voxel_size = vs
        mod.adaptivity = 0.0
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(low.evaluated_get(dg))
        me.calc_loop_triangles()
        tris = len(me.loop_triangles)
        bpy.data.meshes.remove(me)
        low.modifiers.remove(mod)
        scan.append({"voxel_size": vs, "triangles": tris})
        if chosen is None and TRI_WINDOW[0] <= tris <= TRI_WINDOW[1]:
            chosen = vs

    if chosen is None:
        under = [s for s in scan if s["triangles"] <= TRI_WINDOW[1]]
        chosen = (under or scan)[-1]["voxel_size"]

    mod = low.modifiers.new(name="remesh", type='REMESH')
    mod.mode = 'VOXEL'
    mod.voxel_size = chosen
    mod.adaptivity = 0.0
    bpy.ops.object.modifier_apply(modifier=mod.name)

    bpy.ops.object.shade_smooth()
    low.name = "robot-tier-a-refined"
    low.data.name = "robot-tier-a-refined"

    # UV 展开：Smart UV Project（操作面按第 4 章口径回指）
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=radians(66), island_margin=0.01)
    bpy.ops.object.mode_set(mode='OBJECT')

    tris_low = count_tris(low)
    verts_low = len(low.data.vertices)

    OUT_LOW.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT_LOW), export_format='GLB',
                              export_image_format='NONE', use_selection=True)

    report = {
        "source": str(SRC),
        "input_triangles": tris_in,
        "welded_filled_triangles": tris_welded,
        "voxel_scan": scan,
        "chosen_voxel_size": chosen,
        "topo_vertices": verts_low,
        "topo_triangles": tris_low,
        "reduction_ratio": round(1 - tris_low / tris_in, 4),
        "output": str(OUT_LOW),
    }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("TOPO_REPORT", json.dumps({k: report[k] for k in
          ["input_triangles", "chosen_voxel_size", "topo_vertices",
           "topo_triangles", "reduction_ratio"]}))


main()
