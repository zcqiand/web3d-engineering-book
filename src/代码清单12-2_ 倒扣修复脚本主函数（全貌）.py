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