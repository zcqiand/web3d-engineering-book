# -*- coding: utf-8 -*-
"""ch25 三资产族过检参数化调用副本（arm3，过程性工具——落本 lab scripts/，头注声明来源）。

来源与分工（禁改正式件）：
  判级引擎 = code/asset-pipeline-scripts/asset-check/asset_check.py（ch11 正式件，
  未改动一字，本脚本以子进程方式原样调用其 CLI）；
  参数化层 = 本脚本。ch11 正式脚本只收 glb 文件/目录，不收族登记 JSON——ch25 三族
  为程序化生成资产（procedural-family.ts），无 glb 工件在盘，故本副本把
  src/assets/asset-families.json 的登记数值容器化为最小 glb，再喂 ch11 正式脚本实跑判级。

数据诚实声明：
  登记数值（顶点/三角形/贴图边长）逐字引用 asset-families.json（该登记由 selftest D 组
  与程序化生成器实测对账），本副本零重算；glb 内几何二进制为零填充占位，只承载
  登记 metadata（面数走 accessor 声明计数、贴图为真实 PNG 头、命名/材质四维齐全），
  供正式脚本按红线四维判级——这不是资产重制，是登记数值的容器化。
  三角形面数红线判定口径唯一权威=第 11 章表 11-1（阈值缺省取 asset_check.py 阈值配置段）。

用法：python scripts/asset_check_families.py
产出：_work/asset-check-glb/*.glb（可再生过程件）+ stdout 全量判定行（写入方落
      records/asset-check-run.txt），退出码透传正式脚本汇总退出码。
"""
import json
import struct
import subprocess
import sys
import zlib
from pathlib import Path

HERE = Path(__file__).resolve().parent
LAB = HERE.parent
REPO_CODE = LAB.parents[3]  # configurator -> ch25 -> lab -> web3d-engineering-book -> code/
ASSET_CHECK = REPO_CODE / "asset-pipeline-scripts" / "asset-check" / "asset_check.py"
REGISTRY = LAB / "src" / "assets" / "asset-families.json"
GLB_OUT = LAB / "_work" / "asset-check-glb"


def make_png(width: int, height: int) -> bytes:
    """真实 PNG（RGBA 纯色），边长=登记 textureSize——正式脚本真实解析 PNG 头。"""
    def chunk(ctype: bytes, data: bytes) -> bytes:
        return (struct.pack(">I", len(data)) + ctype + data
                + struct.pack(">I", zlib.crc32(ctype + data) & 0xFFFFFFFF))

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    row = b"\x00" + b"\x80\x80\x80\xff" * width
    idat = zlib.compress(row * height)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", idat) + chunk(b"IEND", b""))


def make_glb(variant: dict, png: bytes) -> bytes:
    """最小 GLB：面数=accessor 声明计数（索引 count=三角形×3），贴图=真实 PNG。"""
    vertices = variant["vertices"]
    triangles = variant["triangles"]
    pad = lambda n: (4 - n % 4) % 4  # noqa: E731  GLB 块 4 字节对齐
    pos_bytes = vertices * 12          # VEC3 float32 零填充占位
    idx_bytes = triangles * 3 * 4      # SCALAR uint32 零填充占位
    json_doc = {
        "asset": {"version": "2.0"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": variant["variant"], "mesh": 0}],
        "meshes": [{"name": variant["variant"], "primitives": [
            {"attributes": {"POSITION": 0}, "indices": 1, "material": 0}]}],
        "accessors": [
            {"type": "VEC3", "count": vertices, "componentType": 5126},
            {"type": "SCALAR", "count": triangles * 3, "componentType": 5125},
        ],
        "materials": [{"name": variant["variant"],
                       "pbrMetallicRoughness": {"baseColorFactor": [0.5, 0.5, 0.5, 1.0]}}],
        "images": [{"name": f"tex-{variant['variant']}", "bufferView": 0,
                    "mimeType": "image/png"}],
        "bufferViews": [{"buffer": 0, "byteOffset": 0, "byteLength": len(png)}],
        "buffers": [{"byteLength": len(png) + pos_bytes + idx_bytes}],
    }
    bin_chunk = png + b"\x00" * pos_bytes + b"\x00" * idx_bytes
    json_bytes = json.dumps(json_doc, separators=(",", ":")).encode("utf-8")
    json_bytes += b" " * pad(len(json_bytes))
    bin_chunk += b" " * pad(len(bin_chunk))
    total = 12 + 8 + len(json_bytes) + 8 + len(bin_chunk)
    header = b"glTF" + struct.pack("<II", 2, total)
    return (header + struct.pack("<I", len(json_bytes)) + b"JSON" + json_bytes
            + struct.pack("<I", len(bin_chunk)) + b"BIN\x00" + bin_chunk[:len(bin_chunk)])


def main() -> int:
    registry = json.loads(REGISTRY.read_text(encoding="utf-8"))
    GLB_OUT.mkdir(parents=True, exist_ok=True)
    made = []
    for family in registry["families"]:
        for variant in family["variants"]:
            png = make_png(variant["textureSize"], variant["textureSize"])
            path = GLB_OUT / f"{variant['variant']}.glb"
            path.write_bytes(make_glb(variant, png))
            made.append(path)
    print(f"[容器化] {len(made)} 件 glb 已落 {GLB_OUT.relative_to(LAB)}（登记数值容器化，零重算）")
    for family in registry["families"]:
        for variant in family["variants"]:
            print(f"  {family['name']}/{variant['variant']}: 顶点={variant['vertices']} "
                  f"三角形={variant['triangles']} 贴图={variant['textureSize']}²")
    proc = subprocess.run(
        [sys.executable, str(ASSET_CHECK), str(GLB_OUT)],
        capture_output=True, text=True, encoding="utf-8",
    )
    sys.stdout.write(proc.stdout)
    if proc.stderr.strip():
        sys.stderr.write(proc.stderr)
    print(f"[透传] ch11 asset_check.py 汇总退出码 = {proc.returncode}")
    return proc.returncode


if __name__ == "__main__":
    sys.exit(main())
