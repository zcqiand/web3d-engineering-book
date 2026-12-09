# -*- coding: utf-8 -*-
"""倒扣修复脚本（对应正文修复步骤：翻回法线朝外）。

入口（幂等）：
  blender.exe --background --factory-startup --python blender/fix-flip.py \
      -- --in=<故障件.glb> --out=<修复件.glb>

动作链即第 3 章修复链的 Blender 侧落地：绕序判定不动（倒扣的绕序本就正确），
法线不再沿用导入件里的朝内数据——网格数据重建后法线由绕序重新推导，朝外。
混合实录里本脚本以 --in=multi-step1.glb 收尾，产出 fixed-multi.glb。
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
    result = fixlib.run_fix(
        in_path, out_path,
        repair=lambda obj: fixlib.rebuild_mesh_unified(obj),
    )
    print(f"[fix-flip] done -> {os.path.abspath(out_path)}（抽样 {result['orient']:+.4f}）")


main()
