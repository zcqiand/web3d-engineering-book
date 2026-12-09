# -*- coding: utf-8 -*-
"""scene-lab 故障现场资产产出器：同一只箱型道具按故障类型各导一份 glb。

入口行为（幂等：先清同名旧对象再重建，删除重跑产物一致）：
  blender.exe --background --factory-startup --python blender/build_fault_assets.py \
      -- --fault=<flip|dark|material|scale|multi> [--out=<目录>]

五类产出的故障注入点（手法沿既有判例，正文只回指不重讲）：
  flip      倒扣    —— 导出后把 NORMAL 属性逐条取反（第 3 章手法：绕序不动、法线朝内）
  dark      发黑    —— 导出后把每个三角形索引的后两个引用对调（第 3 章手法：法线数据保持朝外）
  material  材质丢失 —— 导出关闭材质段（第 9 章机制的反向构造：材质引用未随文件流转）
  scale     缩放异常 —— 节点缩放 0.01（第 8 章错档现象复现：缩小 100 倍）
  multi     叠加    —— 材质丢失 + 倒扣 双故障叠加（混合实录的现场件）

注入落在 GLB 数据层而非 Blender 场景层，是为了与第 3 章的制造手法逐字同源：
倒扣与发黑的现象差异只在 index/normal 两个属性上，场景层做不出这种数据级区分。
注入完成后用 glbkit 回读验证故障标记成立（读数不成立直接失败退出，
不允许带着未生效的注入继续往下走）。
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glbkit  # noqa: E402

DEFAULT_SCENE_OBJECTS = ("Cube", "Light", "Camera")
CRATE_NAME = "prop-crate"
MATERIAL_NAME = "crate-blue"


def parse_kv_args():
    """取 blender 透传的 '--' 之后的 KEY=VALUE 参数。"""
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


def remove_object(name):
    obj = bpy.data.objects.get(name)
    if obj is None:
        return
    data = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    if isinstance(data, bpy.types.Mesh) and data.users == 0:
        bpy.data.meshes.remove(data)


def purge_default_scene():
    """清掉启动场景残留件：无头模式下残留物会混进导出范围（前章判例同款）。"""
    for name in DEFAULT_SCENE_OBJECTS:
        remove_object(name)
    leftover = [o.name for o in bpy.data.objects]
    if leftover:
        raise RuntimeError(f"清场后仍有残留对象：{leftover}")


def build_crate(with_material=True):
    """程序化拼一只箱型道具：单网格单材质，面数与命名都落在红线安全区。"""
    if with_material:
        mat = bpy.data.materials.new(MATERIAL_NAME)
        mat.use_nodes = True
        bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (0.23, 0.46, 0.78, 1.0)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.35))
    crate = bpy.context.active_object
    crate.name = CRATE_NAME
    crate.data.name = CRATE_NAME
    crate.scale = (0.9, 0.7, 0.9)
    # 缩放烘进网格：节点变换保持单位缩放，scale 型故障的 0.01 才是唯一变量
    bpy.ops.object.transform_apply(scale=True)
    if with_material:
        crate.data.materials.append(mat)
    return crate


def export_glb(filepath, with_materials=True):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        use_selection=True,
        export_materials="EXPORT" if with_materials else "NONE",
    )


# ---------------------------------------------------------------------------
# GLB 数据层注入（纯结构操作，逐条对应上文五类故障）
# ---------------------------------------------------------------------------
def negate_normals(g):
    """倒扣注入：NORMAL 逐条取反，绕序与顶点数据原封不动。"""
    touched = 0
    for _, _, prim in g.iter_primitives():
        acc = g.primitive_accessor(prim, "NORMAL")
        if acc is None:
            continue
        values = g.read_accessor(acc)
        g.write_accessor(acc, [-v for v in values])
        touched += 1
    if not touched:
        raise RuntimeError("未找到 NORMAL 属性，倒扣注入没有落点")


def swap_winding(g):
    """发黑注入（绕序翻转手法）：每个三角形索引的后两个引用对调，法线数据不动。"""
    touched = 0
    for _, _, prim in g.iter_primitives():
        acc = prim.get("indices")
        if acc is None:
            continue
        idx = g.read_accessor(acc)
        for t in range(0, len(idx), 3):
            idx[t + 1], idx[t + 2] = idx[t + 2], idx[t + 1]
        g.write_accessor(acc, idx)
        touched += 1
    if not touched:
        raise RuntimeError("未找到索引属性，绕序注入没有落点")


def verify_fault(path, fault):
    """注入生效性自检：读数不成立即抛错（宁可失败也不留静默失效的注入）。"""
    g = glbkit.Glb(path)
    s = g.stats()
    orient = g.normal_orientation_sample()
    winding = g.winding_sign()
    print(f"[inject] {os.path.basename(path)} 读数："
          f"法线朝向抽样={orient:+.4f} 绕序符号={winding:+.4f} 材质数={s['materials']} "
          f"节点缩放={s['node_scale']} 顶点={s['vertices']} 三角面={s['triangles']}")
    if fault == "flip":
        assert orient is not None and orient < 0, "倒扣标记未生效（法线朝向抽样应为负）"
    elif fault == "dark":
        assert winding < 0, "绕序标记未生效（绕序符号应为负）"
        assert orient is not None and orient > 0,             "注入越界（发黑件法线数据应保持朝外，绕序与法线矛盾才是实物形态）"
    elif fault == "material":
        assert s["materials"] == 0, "材质标记未生效（材质数应为零）"
    elif fault == "scale":
        # glTF 顶点/变换数据是单精度浮点，0.01 落盘后带尾差，按容差判等
        assert s["node_scale"] is not None and all(
            abs(v - 0.01) < 1e-6 for v in s["node_scale"]),             f"缩放标记未生效（节点缩放应为 0.01，实测 {s['node_scale']}）"
    elif fault == "multi":
        assert s["materials"] == 0 and orient is not None and orient < 0, \
            "叠加标记未生效（应同时缺材质且法线朝内）"


def main():
    kv = parse_kv_args()
    fault = kv.get("fault")
    if fault not in ("flip", "dark", "material", "scale", "multi"):
        raise SystemExit(f"未知故障类型：{fault}（取值 flip|dark|material|scale|multi）")
    out_dir = kv.get("out") or os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "public", "assets"))

    purge_default_scene()
    crate = build_crate(with_material=(fault not in ("material", "multi")))
    if fault == "scale":
        crate.scale = (0.01, 0.01, 0.01)  # 节点缩放不烘进网格，错档就是节点变换本身

    filepath = os.path.join(out_dir, f"fault-{fault}.glb")
    export_glb(filepath, with_materials=(fault not in ("material", "multi")))

    # 数据层注入统一走「读入内存、改完一次落盘」：分次整存会让对齐填充参与
    # 字节口径，重跑一致性靠单次写入保住。
    # dark 分支刻意只翻绕序、不动法线：发黑的机制语境是「绕序反转致黑」，
    # 法线数据保持朝外正是绕序与法线数据互相矛盾的实物形态（第 3 章口径）
    g = glbkit.Glb(filepath)
    if fault == "flip":
        negate_normals(g)
    elif fault == "dark":
        swap_winding(g)
    elif fault == "multi":
        negate_normals(g)
    g.save(filepath)

    verify_fault(filepath, fault)
    print(f"[inject] done -> {filepath}")


main()
