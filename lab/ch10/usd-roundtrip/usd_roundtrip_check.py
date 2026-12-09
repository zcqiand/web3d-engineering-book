# -*- coding: utf-8 -*-
"""最小跨软件往返一致性检查脚本（ch10 实战）。

三腿闭环全由本脚本编排：基准层（软件 A 导出，build_usd_asset.py 先行产出）
→ pxr 读入再另存（软件 B 导入再导出，roundtrip-legB.usda）→ 送回软件 A
无头导入再导出（roundtrip-legA2.usda）；最后按往返一致性检查清单逐项比对
「属性值与层的结构」，两腿各过一遍，逐项输出 PASS/FAIL 与实测数字并汇总。

运行：python usd_roundtrip_check.py [--blender <blender 主程序路径>]
前置：build_usd_asset.py 已跑过（baseline.usda 在盘）；已 pip 安装 usd-core。
"""
import argparse
import subprocess
import sys
from pathlib import Path

from pxr import Usd, UsdGeom

# 容差按量级取档：角度以度写文本层约 7 位有效数字（实测差 2e-6 度），
# float32 缩放分解漂移约 2e-7，超档才判信息变化
TOL = 1e-5


def mesh_prim(stage):  # 小规模资产只有一件网格，取场景首个网格 prim 即是它
    for p in Usd.PrimRange.Stage(stage):
        if p.IsA(UsdGeom.Mesh):
            return UsdGeom.Mesh(p)
    return None


def flat(values):  # 属性值摊平成一维浮点序列，便于逐值比对
    return [float(v) for row in (values or []) for v in row]


def close(seq_a, seq_b):  # 等长且逐值落容差内才算一致；缺属性即信息丢失，判 FAIL
    return seq_a is not None and seq_b is not None and len(seq_a) == len(seq_b) \
        and all(abs(a - b) <= TOL for a, b in zip(seq_a, seq_b))


def transform_snapshot(stage):  # 网格父 prim 的变换属性快照（操作名与值对，序即 xformOpOrder）
    mesh = mesh_prim(stage)
    if mesh is None:
        return None
    ops = UsdGeom.Xformable(mesh.GetPrim().GetParent()).GetOrderedXformOps()
    return [(o.GetOpName(), flat([o.Get()])) for o in ops]


def check_items(sa, sb):  # 往返一致性检查清单：8 项，属性值与层的结构各占一半
    la, lb = sa.GetRootLayer(), sb.GetRootLayer()
    ma, mb = mesh_prim(sa), mesh_prim(sb)
    counts_a = ma.GetFaceVertexCountsAttr().Get()
    counts_b = mb.GetFaceVertexCountsAttr().Get()
    ops_a, ops_b = transform_snapshot(sa), transform_snapshot(sb)
    paths_a = [str(p.GetPath()) for p in Usd.PrimRange.Stage(sa)]
    paths_b = [str(p.GetPath()) for p in Usd.PrimRange.Stage(sb)]
    ok_tf = ([n for n, _ in ops_a] == [n for n, _ in ops_b]
             and all(close(va, vb) for (_, va), (_, vb) in zip(ops_a, ops_b)))
    detail_tf = "；".join(f"{n}={tuple(round(v, 4) for v in vals)}" for n, vals in ops_a)
    tris_a = sum(max(0, c - 2) for c in counts_a)
    tris_b = sum(max(0, c - 2) for c in counts_b)
    return [
        ("默认 prim 名一致", la.defaultPrim == lb.defaultPrim,
         f"{la.defaultPrim} / {lb.defaultPrim}"),
        ("层的单位与纵轴一致",
         (UsdGeom.GetStageMetersPerUnit(sa), UsdGeom.GetStageUpAxis(sa))
         == (UsdGeom.GetStageMetersPerUnit(sb), UsdGeom.GetStageUpAxis(sb)),
         f"米制 {UsdGeom.GetStageMetersPerUnit(sa)}，纵轴 {UsdGeom.GetStageUpAxis(sa)}"),
        ("prim 路径序列一致", paths_a == paths_b, f"{len(paths_a)} 个 prim"),
        ("网格顶点数一致",
         len(ma.GetPointsAttr().Get()) == len(mb.GetPointsAttr().Get()),
         f"{len(ma.GetPointsAttr().Get())} / {len(mb.GetPointsAttr().Get())}"),
        ("三角形数一致", tris_a == tris_b,
         f"{len(counts_a)} 个面折合 {tris_a} / {tris_b} 个三角形"),
        ("顶点坐标逐值一致",
         close(flat(ma.GetPointsAttr().Get()), flat(mb.GetPointsAttr().Get())), "容差内全等"),
        ("面顶点索引序列一致",
         list(ma.GetFaceVertexIndicesAttr().Get()) == list(mb.GetFaceVertexIndicesAttr().Get()),
         "序与值全等"),
        ("变换属性一致", ok_tf, detail_tf),
    ]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--baseline", default="assets/baseline.usda")
    ap.add_argument("--assets-dir", default="assets")
    ap.add_argument("--blender", default=r"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe")
    args = ap.parse_args()
    root = Path(__file__).resolve().parent
    baseline, work = root / args.baseline, root / args.assets_dir
    if not baseline.exists():
        sys.exit("缺基准资产：先跑 blender/build_usd_asset.py 产出 baseline.usda")
    legb, lega2 = work / "roundtrip-legB.usda", work / "roundtrip-legA2.usda"

    # 第二腿：软件 B 读入基准层、原序另存（导入再导出）。Stage 须具名变量持有并保持
    # 到写盘完成——单表达式链式写法会让临时 Stage 提前析构，触发 pxr 本地崩溃（实测复现）
    stage_b = Usd.Stage.Open(str(baseline))
    stage_b.GetRootLayer().Export(str(legb))

    # 第三腿：子进程送回软件 A 无头导入再导出；失败即终止，不产假 PASS
    helper = root / "blender" / "reexport_in_blender.py"
    proc = subprocess.run([args.blender, "-b", "--python", str(helper),
                           "--", str(legb), str(lega2)], capture_output=True, text=True)
    if proc.returncode != 0:
        sys.exit("软件 A 回导失败：\n" + proc.stderr[-2000:])

    # 清单比对：两腿各过一遍，逐项落实测数字
    total_pass, total = 0, 0
    for name, path in (("软件 B 再导出", legb), ("软件 A 回导再导出", lega2)):
        stage_base, stage_re = Usd.Stage.Open(str(baseline)), Usd.Stage.Open(str(path))
        items = check_items(stage_base, stage_re)  # 同理：比对期内 Stage 全程具名持有
        passed = sum(1 for _, ok, _ in items if ok)
        total_pass, total = total_pass + passed, total + len(items)
        print(f"—— {name}（{path.name}）——")
        for item, ok, detail in items:
            print(f"[{'PASS' if ok else 'FAIL'}] {item}（{detail}）")
        print(f"汇总：{name} 往返一致性检查 {passed}/{len(items)} 项 PASS")
    print(f"总结：两腿合计 {total_pass}/{total} 项 PASS")


if __name__ == "__main__":
    main()
