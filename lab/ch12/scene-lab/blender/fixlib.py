# -*- coding: utf-8 -*-
"""fixlib：四件修复脚本共用的无头修复动作库（标准库 + bpy，随脚本在 Blender 内运行）。

两件几何类修复（倒扣/发黑）共走同一条动作链，正文本就有此口径——
第 3 章修复链「先修绕序、再重算法线」在这里逐字落地：
  1. 读入故障件（清场后导入，画面里只有故障件本身）；
  2. 绕序判定：按有符号体积的符号判断面朝向，朝内统一翻回外侧（修 index 的
     Blender 侧等价动作）；
  3. 重算法线：网格数据从顶点与面表重建，法线由绕序重新推导——导入件里
     任何残留的法线数据（含故障注入写进去的朝内数据）都不参与新网格。
材质类与缩放类修复刻意不走重建：材质修复只挂材质、缩放修复只复位节点变换，
几何数据原样保留（混合实录靠这一点让倒扣故障在材质修复后仍然残留可见）。
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glbkit  # noqa: E402

DEFAULT_SCENE_OBJECTS = ("Cube", "Light", "Camera")


def parse_kv_args():
    """取 blender 透传的 '--' 之后的 KEY=VALUE 参数（--in/--out 必填）。"""
    argv = sys.argv
    if "--" not in argv:
        return {}
    kv = {}
    for token in argv[argv.index("--") + 1:]:
        if token.startswith("--"):
            token = token[2:]
        if "=" in token:
            key, value = token.split("=", 1)
            kv[key.strip().lower()] = value.strip()
    return kv


def purge_default_scene():
    """清掉启动场景残留件再导入：无头模式的默认 Cube/Light/Camera 会混进导出。"""
    for name in DEFAULT_SCENE_OBJECTS:
        obj = bpy.data.objects.get(name)
        if obj is None:
            continue
        data = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        if isinstance(data, bpy.types.Mesh) and data.users == 0:
            bpy.data.meshes.remove(data)
    leftover = [o.name for o in bpy.data.objects]
    if leftover:
        raise RuntimeError(f"清场后仍有残留对象：{leftover}")


def import_fault(path):
    """清场后导入故障件：返回画面里的全部对象。"""
    purge_default_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(path))
    return list(bpy.data.objects)


def signed_volume(verts, faces):
    """有符号体积（原点作参考点的四面体累加）：封闭体绕序一致朝外为正。"""
    total = 0.0
    for face in faces:
        a, b, c = (verts[i] for i in face[:3])
        ux, uy, uz = (b[i] - a[i] for i in range(3))
        vx, vy, vz = (c[i] - a[i] for i in range(3))
        wx = uy * vz - uz * vy
        wy = uz * vx - ux * vz
        wz = ux * vy - uy * vx
        total += (a[0] * wx + a[1] * wy + a[2] * wz) / 6.0
    return total


def rebuild_mesh_unified(obj):
    """几何类修复本体：绕序统一翻回外侧 + 网格数据重建（法线由绕序重推导）。

    重建是刻意的：导入件里由注入写入的朝内法线属于旧数据，「重算」的含义
    就是让法线只从修好的绕序推导出来，旧法线一个都不带走。
    """
    mesh = obj.data
    verts = [tuple(v.co) for v in mesh.vertices]
    faces = [tuple(p.vertices) for p in mesh.polygons]
    materials = list(mesh.materials)
    flips = 0
    if signed_volume(verts, faces) < 0:
        faces = [f[::-1] for f in faces]  # 绕序统一翻回外侧（修 index 的等价动作）
        flips = len(faces)
    original_name = mesh.name
    rebuilt = bpy.data.meshes.new(original_name + "-rebuilt")
    rebuilt.from_pydata(verts, [], faces)
    rebuilt.update()
    rebuilt.validate()
    for mat in materials:
        if mat is not None:
            rebuilt.materials.append(mat)
    old = obj.data
    obj.data = rebuilt
    if old.users == 0:
        bpy.data.meshes.remove(old)
    rebuilt.name = original_name  # 旧数据块已删，原名可安全归还（命名红线不受损）
    return flips


def assign_material(obj, name, color):
    """材质类修复本体：新建材质挂到全部面槽（第 9 章机制的还原侧动作）。"""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.material_index = 0


def reset_scale(objects):
    """缩放类修复本体：节点缩放复位到单位缩放（数值回米档断句的建模侧动作）。"""
    for obj in objects:
        if obj.type == "MESH":
            obj.scale = (1.0, 1.0, 1.0)


def export_whole_scene(path):
    """整场景导出：清场后画面里只有故障件及其父件，无须选择过滤。"""
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(path),
        export_format="GLB",
        export_yup=True,
        export_materials="EXPORT",
    )


def verify_fixed(path, expect_material=True, orient_expect="outward"):
    """修复生效性自检：读数不成立即抛错，修复脚本不允许静默交差。

    orient_expect 取「outward」验证法线已翻回外侧；取「inward」验证倒扣残留
    仍然在场（混合实录中间态的失真检查：材质修好了、法线必须还没修）。
    """
    g = glbkit.Glb(path)
    s = g.stats()
    orient = g.normal_orientation_sample()
    winding = g.winding_sign()
    print(f"[fix] {os.path.basename(path)} 修复后读数："
          f"法线朝向抽样={orient:+.4f} 绕序符号={winding:+.4f} 材质数={s['materials']} "
          f"节点缩放={s['node_scale']} 包围盒={s['bbox_size']}")
    if orient_expect == "outward":
        assert orient is not None and orient > 0, "修复未生效（法线朝向抽样应为正）"
    else:
        assert orient is not None and orient < 0, "中间态失真（倒扣残留应在场：抽样应为负）"
    assert winding > 0, "修复未生效（绕序符号应为正）"
    if expect_material:
        assert s["materials"] >= 1, "修复未生效（材质数应为正）"
    else:
        assert s["materials"] == 0, "中间态失真（材质数应为零）"
    assert s["node_scale"] in (None, [1.0, 1.0, 1.0]), "修复未生效（节点缩放应复位）"
    return {"orient": orient, "winding": winding, "stats": s}


def run_fix(in_path, out_path, repair, expect_material=True, orient_expect="outward"):
    """四件修复脚本共用的入口流程：导入 → 逐对象修复 → 导出 → 自检。"""
    objects = import_fault(in_path)
    mesh_objs = [o for o in objects if o.type == "MESH"]
    if not mesh_objs:
        raise RuntimeError("导入件里没有网格对象")
    for obj in mesh_objs:
        repair(obj)
    export_whole_scene(out_path)
    return verify_fixed(out_path, expect_material=expect_material,
                        orient_expect=orient_expect)
