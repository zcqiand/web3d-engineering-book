# ch016 清理脚本：源资产（第 15 章基准档）进 Blender 前的几何清理。
# 三件事：剔除尖刺赘生物、丢弃碎屑浮块、统一面片绕向（体素重网格的前提）。
# 运行（主仓 code/ 目录下）：
#   python web3d-engineering-book/lab/ch16/ai-refinery/blender/clean_high.py
import json
from pathlib import Path

import numpy as np
import trimesh

HERE = Path(__file__).resolve().parent
LAB = HERE.parent
REPO_CODE = HERE.parents[4]
SRC = REPO_CODE / "web3d-engineering-book/lab/ch15/ai-asset-flow/assets/generated/gen-tier-a.glb"
OUT = LAB / "_work/cleaned-high.glb"
REPORT = LAB / "_work/clean-report.json"


def main():
    scene = trimesh.load(str(SRC), force="scene")
    mesh = trimesh.util.concatenate(list(scene.geometry.values()))
    r = {"source_triangles": int(mesh.faces.shape[0]),
         "source_vertices": int(mesh.vertices.shape[0]),
         "source_winding_consistent": bool(mesh.is_winding_consistent),
         "source_watertight": bool(mesh.is_watertight)}

    # 1) 尖刺赘生物：脚部区域两段式剔除（判据来自俯视实测读数）：
    #    外段水平细尖（z 带 -0.02..0.10，|x|>0.52）+ 近脚下垂段（y 带鞋体高度、
    #    z 带 -0.25..-0.02、|x|>0.33）
    cent = mesh.vertices[mesh.faces].mean(axis=1)
    spike_a = ((cent[:, 1] < -0.35) & (np.abs(cent[:, 0]) > 0.52)
               & (cent[:, 2] > -0.02) & (cent[:, 2] < 0.10))
    spike_b = ((cent[:, 1] > -0.92) & (cent[:, 1] < -0.70)
               & (np.abs(cent[:, 0]) > 0.33)
               & (cent[:, 2] > -0.25) & (cent[:, 2] < -0.02))
    mesh.update_faces(~(spike_a | spike_b))
    r["spike_faces_removed"] = int(spike_a.sum() + spike_b.sum())

    # 2) 碎屑浮块：拆连通分量，保留主体
    parts = sorted(mesh.split(only_watertight=False),
                   key=lambda c: c.faces.shape[0], reverse=True)
    r["component_count_before"] = len(parts)
    body = parts[0]
    r["debris_components_removed"] = len(parts) - 1
    r["debris_faces_removed"] = int(sum(c.faces.shape[0] for c in parts[1:]))

    # 3) 统一绕向（修复体素化体积为零的根因）
    body.merge_vertices()
    body.fix_normals()
    r["cleaned_winding_consistent"] = bool(body.is_winding_consistent)
    r["cleaned_volume_positive"] = bool(body.volume > 0 and body.is_watertight is not None)
    r["cleaned_triangles"] = int(body.faces.shape[0])
    r["cleaned_vertices"] = int(body.vertices.shape[0])
    r["cleaned_area"] = round(float(body.area), 4)

    scene_out = trimesh.Scene({"robot-work": body})
    scene_out.export(str(OUT))
    r["output"] = str(OUT)
    REPORT.write_text(json.dumps(r, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(r, ensure_ascii=False))


if __name__ == "__main__":
    main()
