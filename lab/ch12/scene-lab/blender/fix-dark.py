# -*- coding: utf-8 -*-
"""发黑修复脚本（对应正文修复步骤：先修绕序、再重算法线）。

入口（幂等）：
  blender.exe --background --factory-startup --python blender/fix-dark.py \
      -- --in=<故障件.glb> --out=<修复件.glb>

动作链与第 3 章修复链逐字同序：第一步修绕序（有符号体积为负说明面朝向整体
朝内，逐面把顶点引用翻回外侧，即修 index 的 Blender 侧等价动作），第二步
重算法线（网格数据重建，法线只从修好的绕序推导）。顺序刻意不可倒置——
先重算后修绕序，等于用旧绕序再算一遍，修完仍然是朝内。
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

    flips_total = 0

    def repair(obj):
        nonlocal flips_total
        flips_total += fixlib.rebuild_mesh_unified(obj)

    result = fixlib.run_fix(in_path, out_path, repair=repair)
    print(f"[fix-dark] done -> {os.path.abspath(out_path)}（翻面 {flips_total} 个，"
          f"绕序符号 {result['winding']:+.4f}）")


main()
