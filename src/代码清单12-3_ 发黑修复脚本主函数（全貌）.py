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