# ch016 诊断脚本：对源资产（第 15 章基准档 gen-tier-a.glb）按缺陷谱四项逐项核对。
# 分类对照第 15 章表 15-2（破面/非流形/面数/贴图缺失），判定口径回指第 11 章红线，
# 本脚本只出实测读数，不复算阈值。运行（主仓 code/ 目录下）：
#   python web3d-engineering-book/lab/ch16/ai-refinery/blender/diagnose.py
import json
import sys
from pathlib import Path

import numpy as np
import trimesh

HERE = Path(__file__).resolve().parent
LAB = HERE.parent
REPO_CODE = HERE.parents[4]  # blender/ 的上四级 = 主仓 code/
SRC = REPO_CODE / "web3d-engineering-book/lab/ch15/ai-asset-flow/assets/generated/gen-tier-a.glb"
OUT = LAB / "_work/diagnosis.json"


def main():
    scene = trimesh.load(str(SRC), force="scene")
    parts = []
    for name, geom in scene.geometry.items():
        parts.append((name, geom))
    mesh = trimesh.util.concatenate([g for _, g in parts])

    report = {
        "source": str(SRC.relative_to(REPO_CODE)).replace("\\", "/"),
        "global": {
            "vertices": int(mesh.vertices.shape[0]),
            "triangles": int(mesh.faces.shape[0]),
            "bbox": [round(float(v), 4) for v in mesh.extents],
            "texture_images": len(getattr(mesh.visual, "material", None) and
                                  (mesh.visual.material.baseColorTexture is not None) and [1] or []),
            "has_uv": bool(mesh.visual.uv is not None and len(mesh.visual.uv) > 0),
        },
        "components": [],
    }

    comps = mesh.split(only_watertight=False)
    comps_sorted = sorted(comps, key=lambda c: c.faces.shape[0], reverse=True)
    report["component_count"] = len(comps_sorted)
    body = comps_sorted[0]
    body_bottom = float(body.bounds[0][2])
    for i, c in enumerate(comps_sorted):
        lo, hi = c.bounds
        report["components"].append({
            "rank": i,
            "triangles": int(c.faces.shape[0]),
            "vertices": int(c.vertices.shape[0]),
            "bbox_min": [round(float(v), 4) for v in lo],
            "bbox_max": [round(float(v), 4) for v in hi],
            "size": [round(float(v), 4) for v in (hi - lo)],
            "is_watertight": bool(c.is_watertight),
            "euler_number": int(c.euler_number),
            "edge_manifold_ratio": round(float(c.is_watertight), 4),
            "separated_from_body_z": round(float(lo[2] - body_bottom), 4),
        })

    # 非流形读数：悬边（只被一个面引用的边）与非流形边（被两个以上面引用的边）
    edges = mesh.edges_sorted
    unique, counts = np.unique(edges, axis=0, return_counts=True)
    report["edge_stats"] = {
        "total_edges": int(unique.shape[0]),
        "boundary_edges": int((counts == 1).sum()),
        "nonmanifold_edges": int((counts > 2).sum()),
        "duplicate_faces": int(len(mesh.faces) - len(np.unique(np.sort(mesh.faces, axis=1), axis=0))),
        "degenerate_faces_zero_area": int((mesh.area_faces <= 1e-12).sum()),
    }

    OUT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({
        "vertices": report["global"]["vertices"],
        "triangles": report["global"]["triangles"],
        "components": report["component_count"],
        "boundary_edges": report["edge_stats"]["boundary_edges"],
        "nonmanifold_edges": report["edge_stats"]["nonmanifold_edges"],
        "degenerate_faces": report["edge_stats"]["degenerate_faces_zero_area"],
        "has_uv": report["global"]["has_uv"],
        "has_texture": report["global"]["texture_images"],
    }, ensure_ascii=False))
    print(f"report -> {OUT}")


if __name__ == "__main__":
    sys.exit(main())
