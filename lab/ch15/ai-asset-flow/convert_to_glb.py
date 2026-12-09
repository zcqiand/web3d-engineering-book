# -*- coding: utf-8 -*-
"""AI 生成产物 → 全链统一 .glb 口径的格式转换（trimesh 中转，沿 ch14 判例）。

生成工具直出的 glb 只在工具侧有效；入库前过一遍中转：
1. 读回网格，取顶点/面数/包围盒/贴图情况的实测读数（回执与截图面板同源）；
2. 以书仓口径重导出 .glb（第 9 章已立全链统一用 .glb 口径）；
3. 接入第 9 章 compress-pipeline 出压缩产物，适配点见 README；
4. 转换后的两档产物复制进 web 预览工程，供加载与自动化截图。

用法: python convert_to_glb.py
产物: assets/glb/robot-tier-a.glb / robot-tier-b.glb（另出一件 draco 压缩档）
      转换读数落 _work/convert-report.json
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

import trimesh

LAB = Path(__file__).resolve().parents[0]
WORK = LAB / "_work"
COMPRESS = Path(__file__).resolve().parents[4] / "asset-pipeline-scripts" / "compress-pipeline"


def mesh_report(path: Path) -> dict:
    """读回网格取实测读数：回执数字一律来自这里，不手填。"""
    loaded = trimesh.load(path, force="scene")
    geometry = list(loaded.geometry.values())
    vertices = sum(len(g.vertices) for g in geometry)
    faces = sum(len(g.faces) for g in geometry)
    bounds = loaded.bounds.tolist()
    extents = [round(float(bounds[1][i] - bounds[0][i]), 4) for i in range(3)]
    # 贴图情况：材质携带图像贴图即记有；图转 3D 几何档产物通常无贴图
    textured = False
    for g in geometry:
        mat = getattr(g.visual, "material", None)
        if mat is None:
            continue
        has_tex = (getattr(mat, "baseColorTexture", None) is not None
                   or bool(getattr(mat, "diffuse_texname", "")))
        if has_tex:
            textured = True
    return {
        "file": path.name,
        "bytes": path.stat().st_size,
        "vertices": vertices,
        "faces": faces,
        "extents_unit_raw": extents,
        "textured": bool(textured),
    }


def main() -> None:
    WORK.mkdir(exist_ok=True)
    (LAB / "assets" / "glb").mkdir(parents=True, exist_ok=True)
    report = {"converted": [], "compressed": []}
    for tier in ("a", "b"):
        src = LAB / "assets" / "generated" / f"gen-tier-{tier}.glb"
        dst = LAB / "assets" / "glb" / f"robot-tier-{tier}.glb"
        # 中转的目的：读数与重导出走同一份解析结果，转出来的文件口径确定
        scene = trimesh.load(src, force="scene")
        before = mesh_report(src)
        scene.export(dst)
        after = mesh_report(dst)
        report["converted"].append({"tier": tier, "source": before, "reexport": after})
        # Web 预览走 vite public 约定（ch14 判例同款），复制落位
        web_dir = LAB / "web" / "public" / "assets" / "glb"
        web_dir.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(dst, web_dir / dst.name)
        print(f"tier-{tier}: {before['vertices']} 顶点 / {before['faces']} 面 -> {dst.name}")

    # 压缩流水线接入（第 9 章口径回指）：以基准档为例出一件 draco 产物。
    # compress.mjs 无输出位参数，产物固定落在输入文件同目录、词干加方案后缀
    if COMPRESS.exists():
        stem = LAB / "assets" / "glb" / "robot-tier-a"
        cmd = ["node", str(COMPRESS / "compress.mjs"), "--input", "robot-tier-a.glb", "--scheme", "draco"]
        proc = subprocess.run(cmd, cwd=str(LAB / "assets" / "glb"), capture_output=True, text=True, encoding="utf-8", errors="replace")
        draco_out = Path(f"{stem}-draco.glb")
        ok = proc.returncode == 0 and draco_out.exists()
        report["compress_invocation"] = {
            "cmd": f"node {COMPRESS / 'compress.mjs'} --input robot-tier-a.glb --scheme draco（cwd=assets/glb）",
            "returncode": proc.returncode,
            "stdout_tail": proc.stdout[-1500:], "stderr_tail": proc.stderr[-800:],
        }
        if ok:
            report["compressed"].append({"file": draco_out.name, "bytes": draco_out.stat().st_size})
        print(f"compress draco: returncode={proc.returncode}, 产物落盘={ok}")
    else:
        report["compress_invocation"] = {"error": f"compress-pipeline 不存在: {COMPRESS}"}
        print(report["compress_invocation"]["error"])

    (WORK / "convert-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("读数落 _work/convert-report.json")


if __name__ == "__main__":
    sys.exit(main())
