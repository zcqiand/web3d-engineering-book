# ---------- glTF 导出（仅骨架+网格；ACTIONS 模式） ----------
options = {
    "export_format": "GLB",
    "export_animations": True,
    "export_animation_mode": "ACTIONS",
    "export_frame_range": False,          # 各剪辑按自身关键帧范围采样
    "export_force_sampling": True,        # 面板默认：采样 bake
    "export_optimize_animation_size": True,
    "export_skins": True,
    "use_selection": True,
    "export_yup": True,
}
arm.select_set(True)
mesh_obj.select_set(True)
bpy.context.view_layer.objects.active = arm
res = bpy.ops.export_scene.gltf(filepath=str(OUT_GLB), **options)
print("[ch020] export result:", res)
(HERE / "renders" / "export-options.json").write_text(
    json.dumps({"target": str(OUT_GLB), "options": options, "operator_result": str(res),
                "fps": FPS, "idle_frames": IDLE_FRAMES, "walk_frames": WALK_FRAMES},
               indent=2), encoding="utf-8")
print("[ch020] segment-2 done")