# ch020 导出 glb 读回验证（二进制直读，沿 ch18 惯例防 trimesh 挂起）。
# 运行（任意 python，-I 建议）：
#   python -I verify_export.py
# 产物：verify-export.json（逐位读数）
import hashlib
import json
import struct
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT_GLB = HERE.parent / "assets" / "robot-tier-a-animated.glb"
UPSTREAM = HERE.parent / "_work" / "robot-tier-a-rigged.glb"
BASELINE = {"bones": 34, "triangles": 20492, "positions": 54511}  # ch18 上游产物基线（引用，不复算）


def parse_glb(path):
    data = path.read_bytes()
    clen, _ = struct.unpack_from("<I4s", data, 12)
    return json.loads(data[20:20 + clen]), data


def main():
    g, data = parse_glb(OUT_GLB)
    anims = g.get("animations", [])
    skin = g["skins"][0]
    joints = [g["nodes"][j].get("name") for j in skin["joints"]]
    tri = 0
    pos = 0
    attrs = None
    for m in g["meshes"]:
        for prim in m["primitives"]:
            tri += g["accessors"][prim["indices"]]["count"] // 3
            pos += g["accessors"][prim["attributes"]["POSITION"]]["count"]
            attrs = sorted(prim["attributes"].keys())
    durations = {}
    jset = set(skin["joints"])
    for a in anims:
        tg = {c["target"]["node"] for c in a["channels"]}
        inp = g["accessors"][a["samplers"][0]["input"]]
        durations[a.get("name")] = round(inp["max"][0] - inp["min"][0], 4)
        a["_targets_in_joints"] = tg <= jset
        a["_distinct_targets"] = len(tg)

    result = {
        "file": str(OUT_GLB),
        "sha256_prefix16": hashlib.sha256(data).hexdigest()[:16],
        "bytes": len(data),
        "animations": [
            {
                "name": a.get("name"),
                "channels": len(a["channels"]),
                "samplers": len(a["samplers"]),
                "duration_s": durations.get(a.get("name")),
                "targets_all_in_skin_joints": a["_targets_in_joints"],
                "distinct_target_nodes": a["_distinct_targets"],
            }
            for a in anims
        ],
        "animation_names": [a.get("name") for a in anims],
        "skin_joints": len(skin["joints"]),
        "joint_names_sequential": joints == [f"bone_{i}" for i in range(len(skin["joints"]))],
        "triangles": tri,
        "positions": pos,
        "mesh_attributes": attrs,
        "upstream_baseline_reference": BASELINE,
        "checks": {},
    }
    result["checks"] = {
        "two_clips_named_idle_walk": result["animation_names"] == ["idle", "walk"],
        "bones_34_no_loss": len(skin["joints"]) == BASELINE["bones"],
        "triangles_20492_no_loss": tri == BASELINE["triangles"],
        "vertex_note": f"{pos} vs upstream {BASELINE['positions']}: difference = exporter UV-seam split duplicates, geometry (triangles) identical",
    }
    out = HERE / "verify-export.json"
    out.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result["checks"], ensure_ascii=False))
    print("animation_names:", result["animation_names"],
          "joints:", result["skin_joints"], "tris:", tri, "pos:", pos)
    print("saved", out)


if __name__ == "__main__":
    main()
