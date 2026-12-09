# 三档参数变体批量生成与导出：标准/紧凑/加强各建一档，走
# CadQuery 实体 -> STL（CadQuery 原生出口）-> trimesh 读入换算到米制
# -> glb（glTF 二进制容器）的中转链，随后对每档产物做三项质量检查读数：
# 三角化（全部面是否三角形）、法线（法向量是否有限无零向量）、面数
# （三角形计数，口径回指第 11 章红线，本章只记读数不另立预算）。
# 读数落 _work/variants-report.json，供回执对账。
from __future__ import annotations

import json
import math
from pathlib import Path

import cadquery as cq
import trimesh

from build_bracket import build_bracket

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
STL_DIR = ROOT / "_work" / "stl"
GLB_DIR = ROOT / "assets" / "glb"
REPORT = ROOT / "_work" / "variants-report.json"

# 中转链把毫米换到米：glb 按米制进渲染端（第 8 章对照表口径，缩小 100 倍）
MM_TO_M = 0.01

VARIANTS = {
    # 标准档：函数默认值原样出件
    "standard": {},
    # 紧凑档：全尺寸收一档，孔与筋板随主体同步收缩
    "compact": {
        "length": 60.0, "width": 40.0, "thickness": 6.0, "height": 30.0,
        "wall_thickness": 6.0, "hole_diameter": 5.0, "hole_count": 3,
        "start_offset": 12.0, "spacing": 14.0, "rib_length": 18.0,
        "rib_height": 18.0, "rib_thickness": 5.0, "fillet_radius": 2.0,
    },
    # 加强档：主体放大、孔加粗、筋板加厚到三根
    "heavy": {
        "length": 100.0, "width": 60.0, "thickness": 10.0, "height": 50.0,
        "wall_thickness": 10.0, "hole_diameter": 8.0, "hole_count": 5,
        "start_offset": 18.0, "spacing": 18.0, "rib_count": 3,
        "rib_length": 30.0, "rib_height": 30.0, "rib_thickness": 8.0,
        "fillet_radius": 4.0,
    },
}


def cq_tessellation_counts(shape: cq.Workplane) -> dict:
    """CadQuery 侧计数口径：实体网格化（三角化）后的顶点与三角形数"""
    verts, tris = shape.val().tessellate(0.1)
    return {"cadquery_vertices": len(verts), "cadquery_triangles": len(tris)}


def quality_checks(mesh: trimesh.Trimesh, glb_path: Path) -> dict:
    """三查：三角化 / 法线 / 面数；再回读 glb 确认法线属性确实写进了文件"""
    # 三角化：导入网格的每个面都应是三顶点面
    triangulated = bool(mesh.faces.shape[1] == 3)
    # 法线：面法向量全体有限长、长度接近 1（单位化到位）
    normals = mesh.face_normals
    finite = bool(math.isfinite(float(normals.sum())))
    unit = bool(abs(float((normals ** 2).sum(axis=1).mean()) - 1.0) < 1e-3)
    # 回读 glb 的 JSON 段，确认渲染端能拿到的属性清单里有法线
    with open(glb_path, "rb") as f:
        header = f.read(12)
        chunk_len = int.from_bytes(f.read(4), "little")
        chunk_type = f.read(4)
        assert header[:4] == b"glTF" and chunk_type == b"JSON"
        gltf_json = json.loads(f.read(chunk_len))
    primitive = gltf_json["meshes"][0]["primitives"][0]
    attrs = list(primitive["attributes"].keys())
    return {
        "triangulated": triangulated,
        "normals_finite": finite,
        "normals_unitized": unit,
        "gltf_attributes": attrs,
        "has_normal_attribute": "NORMAL" in attrs,
        "face_count": int(mesh.faces.shape[0]),
        "vertex_count": int(mesh.vertices.shape[0]),
    }


def build_variant(name: str, params: dict) -> dict:
    shape = build_bracket(**params)
    cq_counts = cq_tessellation_counts(shape)
    stl_path = STL_DIR / f"bracket-{name}.stl"
    cq.exporters.export(shape, str(stl_path), tolerance=0.1, angularTolerance=0.1)

    # STL 里没有单位语义，读入后按中转链约定统一缩到米制再出 glb
    # process=False：STL 顶点逐面独立不合并，顶点法线即面法向——
    # 合并顶点会把相邻面法线平均，平面上渗出平滑假象（充气枕状）
    mesh = trimesh.load(str(stl_path), force="mesh", process=False)
    mesh.apply_scale(MM_TO_M)
    # 朝向适配：CadQuery 工作平面 Z 轴向上，glb 按 glTF 惯例 Y 轴向上
    # （第 8 章对照表口径），绕 X 轴转 -90 度把高度轴从 Z 搬到 Y，
    # 再平移回正象限，支架落地即站立
    mesh.apply_transform(trimesh.transformations.rotation_matrix(-math.pi / 2, (1, 0, 0)))
    mesh.apply_translation((0.0, 0.0, mesh.bounds[0][2] * -1.0))
    glb_path = GLB_DIR / f"bracket-{name}.glb"
    # include_normals=True：显式写入顶点法线，渲染端光照直接可用
    trimesh.Scene({"bracket": mesh}).export(str(glb_path), include_normals=True)

    checks = quality_checks(mesh, glb_path)
    # 双口径对账：CadQuery 三角化读数 vs trimesh STL 读数（应同量级，
    # 差异来自两方各自三角化策略，记录实测值供回执引用）
    return {
        "variant": name,
        "params": params,
        **cq_counts,
        "stl_vertices": checks.pop("vertex_count"),
        "stl_triangles": checks.pop("face_count"),
        "glb_bytes": glb_path.stat().st_size,
        "checks": checks,
    }


def main() -> None:
    STL_DIR.mkdir(parents=True, exist_ok=True)
    GLB_DIR.mkdir(parents=True, exist_ok=True)
    report = {"units": "cadquery 毫米 / glb 米制", "variants": []}
    for name, params in VARIANTS.items():
        row = build_variant(name, params)
        report["variants"].append(row)
        print(name, row["stl_vertices"], row["stl_triangles"], row["checks"]["has_normal_attribute"])
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("report ->", REPORT)


if __name__ == "__main__":
    main()
