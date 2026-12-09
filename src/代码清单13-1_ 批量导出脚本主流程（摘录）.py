def main():
    root = lab_root()
    blend_path = os.path.join(root, "assets", "param-family.blend")
    bpy.ops.wm.open_mainfile(filepath=blend_path)

    obj = bpy.data.objects[TARGET_NAME]
    mod = obj.modifiers[MODIFIER_NAME]
    tree = mod.node_group

    report = []
    for key, values in VARIANTS.items():
        export_obj = realize_variant(obj, mod, tree, values)
        out_glb = os.path.abspath(os.path.join(root, "assets", "glb",
                                               f"rail-{key}.glb"))
        export_glb(out_glb, export_obj)
        mesh = export_obj.data
        entry = {
            "variant": key,
            "file": os.path.basename(out_glb),
            "bytes": os.path.getsize(out_glb),
            "verts": len(mesh.vertices),
            "faces": len(mesh.polygons),
            "params": values,
        }
        report.append(entry)
        # 临时对象用完即拆：场景里只留参数化原件
        mesh = export_obj.data
        bpy.data.objects.remove(export_obj, do_unlink=True)
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)
        print(f"[export_variants] {key} -> {out_glb} "
              f"verts={entry['verts']} faces={entry['faces']} bytes={entry['bytes']}")

    report_path = os.path.join(root, "_work", "export-report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print(f"[export_variants] report={report_path} variants={len(report)}")