# -*- coding: utf-8 -*-
"""缩放异常修复脚本（对应正文修复步骤：节点缩放复位回米档）。

入口（幂等）：
  blender.exe --background --factory-startup --python blender/fix-scale.py \
      -- --in=<故障件.glb> --out=<修复件.glb>

只复位节点变换、不动几何：0.01 的错档缩放写在节点上，把它复位到单位缩放
后，数值回米档断句，包围盒读数回到 0.9×0.9×0.7 米的设计尺寸。几何类修复
的重建动作在这里刻意不用——错档不在几何数据里，动几何反而会引入无关差异。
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
        repair=lambda obj: fixlib.reset_scale([obj]),
    )
    print(f"[fix-scale] done -> {os.path.abspath(out_path)}（包围盒 {result['stats']['bbox_size']}）")


main()
