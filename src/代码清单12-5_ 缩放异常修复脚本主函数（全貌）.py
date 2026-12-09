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