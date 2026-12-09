# -*- coding: utf-8 -*-
"""check-demo 样本资产生成：三档对照件（合格/踩线/违规）各一件，无头导出 glb。

三档与红线两级分级的映射（与第 11 章 checklist 同表）：
  合格 prop-crate-a.glb  → 全部红线项通过，退出码 0；
  踩线 prop-statue-b.glb → 触发警告级（三角面数落警告区间 + 贴图边长非 2 的幂），
                            退出码 1；
  违规 prop-ruin-c.glb   → 触发阻断级（三角面数超阻断线 + 贴图超上限 + 命名不合
                            风格 + 部分图元无材质），退出码 2。

三件刻意做成「同源参数不同档位」：面数档位由网格细分密度控制，贴图档位由
生成贴图的边长控制，命名与材质维度用显式命名控制——这样报告里的实测数字
能直接对回 checklist 的阈值设计，读者照抄参数即可复现同档位。

运行（Blender 无头模式，在 check-demo 目录下）：
  "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background ^
      --factory-startup --python blender/make_samples.py -- --out assets
产物写 assets/ 下三个 glb；重跑逐件覆盖，过程确定性（噪声无、随机无）。
"""
import argparse
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np

# 面数档位参数：网格细分密度 × 每格两枚三角面 ≈ 目标三角面数
SAMPLES = {
    # 四元组：对象名（同时命名网格数据块）, 体元, 细分密度, 材质名（None = 不挂材质）
    "prop-crate-a.glb": {"objects": [("prop-crate-a", "cube", 0, "crate-material")],
                         "texture": ("crate-texture", 1024)},
    "prop-statue-b.glb": {"objects": [("prop-statue-b", "grid", 132, "statue-material")],
                          "texture": ("statue-texture", 1536)},
    "prop-ruin-c.glb": {"objects": [("Ruin_Wall", "grid", 200, "Ruin_Base"),
                                    ("Ruin_Post", "cube", 0, None)],
                        "texture": ("ruin-texture", 4096)},
}


def clear_scene():
    """空场起手：工厂启动已保证无用户插件，这里再清默认物体，保证产物只含脚本对象。"""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_texture(name, size):
    """生成棋盘格贴图并存成 PNG：存盘后导出器按文件内容内嵌，产物可复现。"""
    img = bpy.data.images.new(name, size, size)
    step = max(size // 8, 1)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.int32)
    checker = ((xx // step + yy // step) % 2).astype(np.float32)
    rgba = np.empty((size, size, 4), dtype=np.float32)
    rgba[..., 0] = 0.55 + 0.25 * checker
    rgba[..., 1] = 0.45
    rgba[..., 2] = 0.35
    rgba[..., 3] = 1.0
    img.pixels.foreach_set(rgba.ravel())
    out_png = Path(tempfile.mkdtemp(prefix="check-demo-tex-")) / f"{name}.png"
    img.filepath_raw = str(out_png)
    img.file_format = "PNG"
    img.save()
    return img


def add_box_uv(obj):
    """手工铺 UV：以包围盒平面坐标直接映射，避免在无头模式里调投影算子的上下文。"""
    mesh = obj.data
    uv_layer = mesh.uv_layers.new(name="uvmap")
    size = max(max(v.co[i] for v in mesh.vertices) - min(v.co[i] for v in mesh.vertices)
               for i in range(3)) or 1.0
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            uv_layer.data[li].uv = (co.x / size, co.y / size)


def make_material(name, img):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def make_object(name, kind, subdiv, img, material_name):
    if kind == "cube":
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.5))
    else:
        # 细分密度决定三角面数档位：细分 n 的网格 = n×n 格 × 2 枚三角面
        bpy.ops.mesh.primitive_grid_add(x_subdivisions=subdiv, y_subdivisions=subdiv,
                                        size=2.0, location=(0.0, 0.0, 0.0))
    obj = bpy.context.active_object
    obj.name = name
    # 导出器按网格数据块名写 mesh.name，两处必须一起改，否则残留体元默认名
    obj.data.name = name
    add_box_uv(obj)
    if material_name:
        obj.data.materials.append(make_material(material_name, img))
    tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    return obj, tris


def export_sample(fname, spec, out_dir):
    clear_scene()
    # 贴图必须在空场之后生成：工厂空场重置会连数据块一起清空
    tex_name, tex_size = spec["texture"]
    tex_img = make_texture(tex_name, tex_size)
    total = 0
    for name, kind, subdiv, material_name in spec["objects"]:
        _, tris = make_object(name, kind, subdiv, tex_img, material_name)
        total += tris
    out_path = out_dir / fname
    bpy.ops.export_scene.gltf(filepath=str(out_path), export_format="GLB",
                              export_yup=True, export_apply=False)
    return out_path, total


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default="assets", help="产物输出目录")
    args = parser.parse_args(argv)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    for fname, spec in SAMPLES.items():
        out_path, tris = export_sample(fname, spec, out_dir)
        tex_size = spec["texture"][1]
        kb = out_path.stat().st_size / 1024
        print(f"[sample] {fname} 三角面数={tris} 贴图={tex_size}×{tex_size} "
              f"体积={kb:.0f}KB")

    print("[sample] 三档样本生成完毕：合格 prop-crate-a / 踩线 prop-statue-b / "
          "违规 prop-ruin-c")


if __name__ == "__main__":
    main()
