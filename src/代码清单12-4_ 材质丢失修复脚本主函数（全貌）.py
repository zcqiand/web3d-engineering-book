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