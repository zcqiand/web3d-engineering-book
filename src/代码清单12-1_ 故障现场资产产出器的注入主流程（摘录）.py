def main():
    kv = parse_kv_args()
    fault = kv.get("fault")
    if fault not in ("flip", "dark", "material", "scale", "multi"):
        raise SystemExit(f"未知故障类型：{fault}（取值 flip|dark|material|scale|multi）")
    out_dir = kv.get("out") or os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "public", "assets"))

    purge_default_scene()
    crate = build_crate(with_material=(fault not in ("material", "multi")))
    if fault == "scale":
        crate.scale = (0.01, 0.01, 0.01)  # 节点缩放不烘进网格，错档就是节点变换本身

    filepath = os.path.join(out_dir, f"fault-{fault}.glb")
    export_glb(filepath, with_materials=(fault not in ("material", "multi")))