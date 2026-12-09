def export_glb(door, filepath, yup, scale):
    """按给定配置导出单份 glb：scale 写进节点变换，yup 决定是否做纵轴转换。"""
    bpy.ops.object.select_all(action="DESELECT")
    door.select_set(True)
    bpy.context.view_layer.objects.active = door
    door.scale = (scale, scale, scale)
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=yup,
        use_selection=True,
    )
    print(f"[build_alignment] 导出 {os.path.basename(filepath)}: "
          f"export_yup={yup} node_scale={scale}")


def main():
    kv = parse_kv_args()
    out_dir = kv.get("OUT_DIR") or asset_dir()
    out_dir = out_dir if os.path.isabs(out_dir) else os.path.abspath(out_dir)

    purge_default_scene()
    assert_scene_empty()
    purge_stale_workpieces()

    door = build_door()

    # 先导错误配置再复位：顺序无所谓，两份文件用同一扇门保证几何完全同源，
    # Web 端对照的唯一差异就是导出配置本身
    export_glb(door, os.path.join(out_dir, "alignment-wrong.glb"),
               yup=False, scale=0.01)
    export_glb(door, os.path.join(out_dir, "alignment-fixed.glb"),
               yup=True, scale=1.0)
    print(f"[build_alignment] done -> {out_dir}（预期总高 {EXPECTED_HEIGHT} 米）")


main()