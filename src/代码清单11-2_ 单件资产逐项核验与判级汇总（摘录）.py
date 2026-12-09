def worst(verdicts):
    rank = max(VERDICT_RANK[v] for v, _ in verdicts)
    return {0: "PASS", 1: "WARN", 2: "FAIL"}[rank]


def check_file(path, limit):
    """单文件全量核验：返回（文件级判定, 逐项判定列表）。"""
    try:
        doc, bin_chunk = parse_glb(path)
    except (ValueError, KeyError, IndexError, json.JSONDecodeError) as exc:
        return "FAIL", [{"item": "容器解析", "verdict": "FAIL",
                         "detail": f"无法解析 GLB 容器：{exc}"}]
    items = [
        {"item": "面数", "verdict": v, "detail": d}
        for v, d in [check_triangles(doc, limit)]
    ]
    items.append(dict(zip(("item", "verdict", "detail"),
                          ("命名", *check_naming(doc, Path(path).stem)))))
    items.append(dict(zip(("item", "verdict", "detail"),
                          ("贴图尺寸", *check_textures(doc, bin_chunk,
                                                       Path(path).parent, limit)))))
    items.append(dict(zip(("item", "verdict", "detail"),
                          ("材质完整性", *check_materials(doc)))))
    file_verdict = worst([(it["verdict"], it) for it in items])
    return file_verdict, items