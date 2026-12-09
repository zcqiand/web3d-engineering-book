# -*- coding: utf-8 -*-
"""材质丢失修复脚本（对应正文修复步骤：补挂材质并复检材质完整性）。

入口（幂等）：
  blender.exe --background --factory-startup --python blender/fix-material.py \
      -- --in=<故障件.glb> --out=<修复件.glb>

只挂材质、不动几何：导入件的顶点、绕序、法线数据原样随导出走。这是刻意的
——混合实录里本脚本以 --in=fault-multi.glb 开局产出 multi-step1.glb（材质
补上、倒扣残留），剥离顺序的证据就靠「几何不被顺手修掉」保住。对单故障件
（fault-material.glb）使用时，其法线本就朝外，修复后全部读数归正。
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fixlib  # noqa: E402


def main():
    kv = fixlib.parse_kv_args()
    in_path = kv.get("in")
    out_path = kv.get("out")
    if not in_path or not out_path:
        raise SystemExit("用法：--in=<故障件.glb> --out=<修复件.glb>")
    # 输入件名带 multi 说明是叠加现场的第一步剥离：材质修复后倒扣必须仍在场
    residual = "multi" in os.path.basename(in_path)

    def repair(obj):
        fixlib.assign_material(obj, "crate-blue", (0.23, 0.46, 0.78))

    result = fixlib.run_fix(
        in_path, out_path, repair=repair,
        expect_material=True,
        orient_expect="inward" if residual else "outward",
    )
    print(f"[fix-material] done -> {os.path.abspath(out_path)}（材质数 "
          f"{result['stats']['materials']}，倒扣残留={'在场' if residual else '无'}）")


main()
