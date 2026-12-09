# -*- coding: utf-8 -*-
"""程序化构造缺陷样本：生成三件真实可解析的 GLB，落 quality-gate-demo/assets/。

每件只带一类缺陷，命名/材质/面数三项规则全过，保证报告里的非预期项为零：

  defect-degenerate.glb    破面——一个面内重复顶点索引（退化三角形）；
  defect-nonmanifold.glb   非流形——三个面共用同一条边（边使用数 3 > 2）；
  defect-texdangling.glb   贴图缺失——image 引用外链文件在样本库中不存在
                           （引用悬挂；规则引擎同步出贴图尺寸 WARN，属预期）。

构造方式沿 quality-gate/selftest.py 的 build_glb / pack_geometry 形制：
12 字节头 + JSON 块 + BIN 块的真 GLB 字节，索引 uint32 + 顶点 float32，
可用任意 GLB 解析器（含 asset_check.parse_glb）直接解析。

运行：python tools/make_defects.py   （在本工程根目录下执行）
"""
import json
import struct
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
ASSETS = HERE / "assets"


def build_glb(path, doc, bin_chunk=b""):
    """最小 GLB 容器：12 字节头 + JSON 块 + 可选二进制块（4 字节对齐）。"""
    js = json.dumps(doc, ensure_ascii=False).encode("utf-8")
    js += b" " * ((4 - len(js) % 4) % 4)
    bins = bin_chunk + b"\x00" * ((4 - len(bin_chunk) % 4) % 4)
    total = 12 + 8 + len(js) + (8 + len(bins) if bins else 0)
    out = (b"glTF" + (2).to_bytes(4, "little") + total.to_bytes(4, "little")
           + len(js).to_bytes(4, "little") + b"JSON" + js)
    if bins:
        out += len(bins).to_bytes(4, "little") + b"BIN\x00" + bins
    path.write_bytes(out)


def pack_geometry(indices, positions, extra=None):
    """带二进制几何的文档骨架：命名/材质/面数三项规则全过，缺陷只进几何段。

    extra 可选回调，对装配前的 doc 做最后修改（如追加悬挂贴图引用）。
    """
    idx_bytes = b"".join(struct.pack("<I", i) for i in indices)
    pos_bytes = b"".join(struct.pack("<fff", *p) for p in positions)
    bin_chunk = idx_bytes + pos_bytes
    doc = {
        "asset": {"version": "2.0"},
        "nodes": [{"name": "defect-root"}],
        "meshes": [{"name": "defect-mesh", "primitives": [
            {"attributes": {"POSITION": 0}, "indices": 1, "material": 0}]}],
        "accessors": [
            {"count": len(positions), "type": "VEC3",
             "componentType": 5126, "bufferView": 1},
            {"count": len(indices), "type": "SCALAR",
             "componentType": 5125, "bufferView": 0},
        ],
        "bufferViews": [
            {"buffer": 0, "byteOffset": 0, "byteLength": len(idx_bytes)},
            {"buffer": 0, "byteOffset": len(idx_bytes),
             "byteLength": len(pos_bytes)},
        ],
        "buffers": [{"byteLength": len(bin_chunk)}],
        "materials": [{"name": "defect-material",
                       "pbrMetallicRoughness":
                           {"baseColorFactor": [0.85, 0.75, 0.6, 1.0]}}],
    }
    if extra:
        extra(doc)
    return doc, bin_chunk


def main():
    ASSETS.mkdir(exist_ok=True)

    # 破面：第 3 个面 (0, 1, 5) 三顶点共线（叉积精确为零）——零面积退化三角形。
    # 顶点索引互异，退化边不污染边使用计数，非流形检测器不出项（一件一缺陷）。
    doc, bin_chunk = pack_geometry(
        [0, 1, 2, 0, 2, 3, 0, 1, 5],
        [(0.0, 0.0, 0.0), (1.0, 0.0, 0.0), (1.0, 1.0, 0.0),
         (0.0, 1.0, 0.0), (0.0, 0.0, 1.0), (2.0, 0.0, 0.0)])
    build_glb(ASSETS / "defect-degenerate.glb", doc, bin_chunk)

    # 非流形：三个面共用边 (0, 1)——边使用计数 3，超过流形上限 2。
    doc, bin_chunk = pack_geometry(
        [0, 1, 2, 0, 1, 3, 0, 1, 4],
        [(0.0, 0.0, 0.0), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0),
         (0.0, 0.0, 1.0), (1.0, 1.0, 1.0)])
    build_glb(ASSETS / "defect-nonmanifold.glb", doc, bin_chunk)

    # 贴图缺失：引用外链 defect-albedo.png，样本库内不存在该文件——引用悬挂。
    def add_dangling_image(d):
        d["images"] = [{"name": "defect-albedo", "uri": "defect-albedo.png"}]

    doc, bin_chunk = pack_geometry(
        [0, 1, 2],
        [(0.0, 0.0, 0.0), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)],
        extra=add_dangling_image)
    build_glb(ASSETS / "defect-texdangling.glb", doc, bin_chunk)

    for name in ("defect-degenerate.glb", "defect-nonmanifold.glb",
                 "defect-texdangling.glb"):
        target = ASSETS / name
        print(f"已生成 {target}（{target.stat().st_size} 字节）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
