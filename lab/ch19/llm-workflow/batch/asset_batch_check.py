#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""asset_batch_check.py —— 资产批处理脚本（第 19 章 LLM 生成示例）

形态消费第 11 章自动检查脚本 asset-check：程序化逐项核验 + 分级报告 + 三态退出码。
判定对象 = 资产目录（本 lab 实测对象为 lab/ch18/ai-texture-rig/assets/）。

核验维度（与第 11 章表 11-1 资产红线同源）：
  1. 命名         —— 文件名与 glb 内节点/网格/材质名须小写连字符风格
  2. 面数         —— 三角面数：警告线 30000，阻断线 50000
  3. 贴图尺寸     —— 单边上限 2048（阻断）；边长非 2 的幂（警告）
  4. 材质完整性   —— glb 每个网格图元须挂接有效材质

判级只有两级：阻断级（FAIL，不可入库）/ 警告级（WARN，可入库须整改），
零阻断零警告即合格（PASS）。退出码：0=全合格，1=仅警告，2=存在阻断。

【人工复核边界】本脚本只做程序化逐项核验，以下判定留给人工：
  a. 贴图内容正确性——贴图是否贴合模型、法线朝向是否正确、UV 是否拉伸，
     文件数据读不出语义，必须人工开图核对；
  b. 压缩贴图尺寸——脚本只解析内嵌 PNG 的 IHDR 头，KTX2/WebP 等压缩格式
     标记为「人工复核」，不自动判级；
  c. 命名是否达意——小写连字符只保风格合规，语义是否准确（crate 还是 box）
     由人工判断；
  d. WARN/FAIL 的整改方案选择——减面、重排 UV 还是重导出，属工程决策。

运行（零第三方依赖，标准库实现）：
  python asset_batch_check.py <资产目录> [--report 报告.json] [--text 报告.txt]
"""

import argparse
import json
import re
import struct
import sys
from pathlib import Path

# 阈值（与第 11 章 asset-check 同线）
TRIANGLES_WARN = 30000
TRIANGLES_BLOCK = 50000
TEXTURE_SIDE_BLOCK = 2048

# 命名风格：小写字母/数字，词间连字符
NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")

PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
GLB_MAGIC = b"glTF"


# ---------------------------------------------------------------- 基础读取

def png_dims_from_bytes(data: bytes):
    """从 PNG 字节流头部读 IHDR 宽高；非 PNG 返回 None。"""
    if len(data) >= 24 and data[:8] == PNG_MAGIC:
        width, height = struct.unpack(">II", data[16:24])
        return width, height
    return None


def load_glb(path: Path):
    """读 glb，返回 (json_dict, bin_bytes, 错误信息)。成功时错误信息为 None。"""
    raw = path.read_bytes()
    if len(raw) < 12 or raw[:4] != GLB_MAGIC:
        return None, None, "魔数不符，不是合法 glb"
    json_len, json_type = struct.unpack("<I4s", raw[12:20])
    if json_type != b"JSON":
        return None, None, "首 chunk 不是 JSON"
    gltf = json.loads(raw[20:20 + json_len].decode("utf-8"))
    offset = 20 + json_len
    bin_data = b""
    if offset + 8 <= len(raw):
        bin_len, bin_type = struct.unpack("<I4s", raw[offset:offset + 8])
        if bin_type == b"BIN\x00":
            bin_data = raw[offset + 8:offset + 8 + bin_len]
    return gltf, bin_data, None


def view_bytes(gltf: dict, bin_data: bytes, view_index: int) -> bytes:
    """按 bufferView 索引切出字节段（GLB 内嵌 buffer 才可读）。"""
    views = gltf.get("bufferViews", [])
    if view_index >= len(views):
        return b""
    view = views[view_index]
    byte_offset = view.get("byteOffset", 0)
    byte_length = view.get("byteLength", 0)
    return bin_data[byte_offset:byte_offset + byte_length]


# ---------------------------------------------------------------- 逐项核验

def check_naming(file_name: str, gltf) -> dict:
    """命名：文件名 + glb 内节点/网格/材质名，小写连字符风格。

    违例名按类别（文件/节点/网格/材质）分组展示，每组最多列 3 个，
    组内超出以计数收尾——避免骨骼节点成批出现时报告不可读。
    """
    groups = []  # (类别标签, [违例名])
    if not NAME_RE.match(Path(file_name).stem):
        groups.append(("文件", [file_name]))
    if gltf:
        buckets = [("节点", gltf.get("nodes", [])),
                   ("网格", gltf.get("meshes", [])),
                   ("材质", gltf.get("materials", []))]
        for label, entries in buckets:
            bad = [e.get("name", "") for e in entries
                   if e.get("name") and not NAME_RE.match(e["name"])]
            if bad:
                groups.append((label, bad))
    if groups:
        total = sum(len(names) for _, names in groups)
        parts = []
        for label, names in groups:
            shown = "、".join(f"「{n}」" for n in names[:3])
            more = f"等 {len(names)} 个" if len(names) > 3 else ""
            parts.append(f"{label}名 {shown}{more}")
        return {"item": "命名", "verdict": "FAIL",
                "detail": f"{total} 个名称不合小写连字符风格：" + "；".join(parts)}
    return {"item": "命名", "verdict": "PASS", "detail": "文件名与内部名称均符合小写连字符风格"}


def count_triangles(gltf: dict) -> int:
    """三角面数：索引图元按 indices 计数，非索引图元按 POSITION 计数。"""
    total = 0
    accessors = gltf.get("accessors", [])
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            idx_acc = prim.get("indices")
            if idx_acc is not None and idx_acc < len(accessors):
                total += accessors[idx_acc].get("count", 0) // 3
            else:
                pos_acc = prim.get("attributes", {}).get("POSITION")
                if pos_acc is not None and pos_acc < len(accessors):
                    total += accessors[pos_acc].get("count", 0) // 3
    return total


def check_triangles(gltf: dict) -> dict:
    count = count_triangles(gltf)
    if count > TRIANGLES_BLOCK:
        return {"item": "面数", "verdict": "FAIL",
                "detail": f"三角面数实测 {count}，超过阻断线 {TRIANGLES_BLOCK}"}
    if count > TRIANGLES_WARN:
        return {"item": "面数", "verdict": "WARN",
                "detail": f"三角面数实测 {count}，落在警告区间（{TRIANGLES_WARN}，{TRIANGLES_BLOCK}]，可入库须整改"}
    return {"item": "面数", "verdict": "PASS",
            "detail": f"三角面数实测 {count}（警告线 {TRIANGLES_WARN}，阻断线 {TRIANGLES_BLOCK}）"}


def texture_side_verdict(width: int, height: int, label: str) -> dict:
    """贴图尺寸判定：超上限阻断，非 2 的幂警告。"""
    if width > TEXTURE_SIDE_BLOCK or height > TEXTURE_SIDE_BLOCK:
        return {"item": "贴图尺寸", "verdict": "FAIL",
                "detail": f"{label} {width}×{height} 单边超过上限 {TEXTURE_SIDE_BLOCK}"}
    if (width & (width - 1)) != 0 or (height & (height - 1)) != 0:
        return {"item": "贴图尺寸", "verdict": "WARN",
                "detail": f"{label} {width}×{height} 边长不是 2 的幂"}
    return {"item": "贴图尺寸", "verdict": "PASS", "detail": f"{label} {width}×{height}"}


def check_textures(gltf: dict, bin_data: bytes) -> list:
    """glb 内嵌贴图尺寸；KTX2/WebP 等标记人工复核（人工复核边界 b）。"""
    items = []
    for i, image in enumerate(gltf.get("images", [])):
        label = image.get("name") or image.get("uri")
        if not label:
            label = f"(未命名贴图#bufferView{image.get('bufferView', i)})"
        mime = image.get("mimeType", "")
        if mime == "image/png" and "bufferView" in image:
            data = view_bytes(gltf, bin_data, image["bufferView"])
            dims = png_dims_from_bytes(data)
            if dims:
                items.append(texture_side_verdict(dims[0], dims[1], label))
            else:
                items.append({"item": "贴图尺寸", "verdict": "WARN",
                              "detail": f"{label} 内嵌 PNG 头解析失败，须人工复核"})
        else:
            items.append({"item": "贴图尺寸", "verdict": "WARN",
                          "detail": f"{label}（{mime or '格式未知'}）非内嵌 PNG，脚本不解析，须人工复核"})
    if not items:
        items.append({"item": "贴图尺寸", "verdict": "PASS", "detail": "无贴图引用"})
    return items


def check_materials(gltf: dict) -> dict:
    """材质完整性：每个网格图元须挂接有效材质且基础色通道有值。"""
    meshes = gltf.get("meshes", [])
    materials = gltf.get("materials", [])
    primitives = sum(len(m.get("primitives", [])) for m in meshes)
    bad = []
    for mesh in meshes:
        for i, prim in enumerate(mesh.get("primitives", [])):
            mat_idx = prim.get("material")
            if mat_idx is None or mat_idx >= len(materials):
                bad.append(f"网格「{mesh.get('name', '?')}」第 {i} 个图元未挂接材质")
                continue
            mat = materials[mat_idx]
            pbr = mat.get("pbrMetallicRoughness", {})
            has_tex = "baseColorTexture" in pbr
            factor = pbr.get("baseColorFactor", [1, 1, 1, 1])
            if not has_tex and all(c == 0 for c in factor[:3]):
                bad.append(f"网格「{mesh.get('name', '?')}」材质「{mat.get('name', '?')}」基础色通道无值")
    if bad:
        return {"item": "材质完整性", "verdict": "FAIL",
                "detail": f"{len(bad)}/{primitives} 个网格图元材质完整性不达标：" + "；".join(bad)}
    return {"item": "材质完整性", "verdict": "PASS",
            "detail": f"{primitives} 个网格图元全部挂接有效材质且基础色通道有值"}


def check_standalone_png(path: Path) -> list:
    """独立 PNG 文件：命名 + 可读性 + 尺寸。"""
    items = [check_naming(path.name, None)]
    data = path.read_bytes()
    dims = png_dims_from_bytes(data)
    if dims is None:
        items.append({"item": "文件可读", "verdict": "FAIL",
                      "detail": "PNG 头缺失或损坏，无法读取宽高"})
    else:
        items.append(texture_side_verdict(dims[0], dims[1], path.name))
    return items


# ---------------------------------------------------------------- 主流程

def check_file(path: Path) -> dict:
    """单文件核验，返回报告条目（与第 11 章 report-sample.json 条目同构）。"""
    suffix = path.suffix.lower()
    if suffix == ".glb":
        gltf, bin_data, err = load_glb(path)
        if err:
            return {"file": path.name, "verdict": "FAIL", "verdict_label": "阻断级（不可入库）",
                    "items": [{"item": "文件可读", "verdict": "FAIL", "detail": err}]}
        items = [check_naming(path.name, gltf),
                 check_triangles(gltf)]
        items += check_textures(gltf, bin_data)
        items.append(check_materials(gltf))
    elif suffix == ".png":
        items = check_standalone_png(path)
    else:
        return {"file": path.name, "verdict": "WARN", "verdict_label": "警告级（须人工复核）",
                "items": [{"item": "文件类型", "verdict": "WARN",
                           "detail": f"扩展名 {suffix} 不在脚本核验面内，须人工复核"}]}

    if any(i["verdict"] == "FAIL" for i in items):
        verdict, label = "FAIL", "阻断级（不可入库）"
    elif any(i["verdict"] == "WARN" for i in items):
        verdict, label = "WARN", "警告级（可入库须整改）"
    else:
        verdict, label = "PASS", "合格（零阻断零警告）"
    return {"file": path.name, "verdict": verdict, "verdict_label": label, "items": items}


def render_text(report: dict) -> str:
    """把结构化报告渲染成可读文本（与第 11 章 report-sample.md 同构）。"""
    lines = []
    s = report["summary"]
    lines.append(f"资产批处理核验报告（第 19 章批处理脚本，形态消费第 11 章 asset-check）")
    lines.append(f"来源目录：{report['source_dir']}")
    lines.append(f"样本 {s['total']} 件：合格 {s['pass']} / 警告 {s['warn']} / 阻断 {s['fail']}，退出码 {s['exit_code']}")
    lines.append("")
    for entry in report["files"]:
        mark = {"PASS": "[合格]", "WARN": "[警告]", "FAIL": "[阻断]"}[entry["verdict"]]
        lines.append(f"{mark} {entry['file']} —— {entry['verdict_label']}")
        for item in entry["items"]:
            imark = {"PASS": "  通过", "WARN": "  警告", "FAIL": "  阻断"}[item["verdict"]]
            lines.append(f"{imark}  {item['item']}：{item['detail']}")
        lines.append("")
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="资产批处理核验（第 19 章 LLM 生成示例）")
    parser.add_argument("target", help="资产目录")
    parser.add_argument("--report", help="结构化报告输出路径（JSON）")
    parser.add_argument("--text", help="可读报告输出路径（TXT）")
    args = parser.parse_args()

    target = Path(args.target)
    if not target.is_dir():
        print(f"错误：目录不存在 {target}")
        return 2

    files = sorted(p for p in target.iterdir() if p.is_file())
    entries = [check_file(p) for p in files]
    counts = {"PASS": 0, "WARN": 0, "FAIL": 0}
    for e in entries:
        counts[e["verdict"]] += 1
    exit_code = 2 if counts["FAIL"] else (1 if counts["WARN"] else 0)

    report = {
        "tool": "asset-batch-check (lab/ch19/llm-workflow/batch)",
        "source_dir": target.resolve().as_posix(),
        "thresholds": {"triangles_warn": TRIANGLES_WARN,
                       "triangles_block": TRIANGLES_BLOCK,
                       "texture_side_block": TEXTURE_SIDE_BLOCK},
        "files": entries,
        "summary": {"total": len(entries), "pass": counts["PASS"],
                    "warn": counts["WARN"], "fail": counts["FAIL"],
                    "exit_code": exit_code},
    }

    text = render_text(report)
    print(text)
    if args.report:
        Path(args.report).write_text(json.dumps(report, ensure_ascii=False, indent=2),
                                     encoding="utf-8")
    if args.text:
        Path(args.text).write_text(text, encoding="utf-8")
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
