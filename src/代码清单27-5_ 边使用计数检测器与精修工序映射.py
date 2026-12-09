AI_REFINEMENT_MAPPING = {
    ITEM_DEGENERATE: "走 ch16 精修线「几何清理」工序（blender/clean_high.py：剔尖刺、丢碎屑、统一绕向）后复检",
    ITEM_NONMANIFOLD: "走 ch16 精修线「体素重拓扑」工序（blender/voxel_topo.py：体素重网格根治）后复检",
    ITEM_OVERCOUNT: "走 ch16 精修线「体素重拓扑」工序（blender/voxel_topo.py：重网格降面）后复检",
    ITEM_TEX_MISSING: "先走 ch16 精修线「诊断」工序（blender/diagnose.py）定位引用来源：色贴图重导出补齐，法线/AO 通道可走「法线/AO 烘焙」工序（blender/bake.py）补齐",
}

# …（余略：面数预警带检测器与贴图引用悬挂检测器）

def detect_nonmanifold(doc, bin_chunk):
    """非流形：一条边被 >2 个面共用的边数 census（无向边）。

    confidence 公式（写死）：ratio = 超用边数 / 出现过的不同边数；
    confidence = round(min(1.0, 0.6 + 0.4 * min(1.0, ratio / 0.02)), 2)
    ——超用边占比 2% 及以上取满分 1.0，无超用边不出项。
    """
    edge_use = {}
    for faces, _pos in _prim_faces(doc, bin_chunk):
        for face in faces:
            for k in range(3):
                a, b = face[k], face[(k + 1) % 3]
                edge = (a, b) if a <= b else (b, a)
                edge_use[edge] = edge_use.get(edge, 0) + 1
    over = [e for e, n in edge_use.items() if n > 2]
    if not edge_use or not over:
        return None
    ratio = len(over) / len(edge_use)
    confidence = round(min(1.0, 0.6 + 0.4 * min(1.0, ratio / 0.02)), 2)
    return _finding(
        ITEM_NONMANIFOLD, "ai-nonmanifold",
        f"实测 {len(over)} 条边被 3 个以上面共用（共 {len(edge_use)} 条不同边，"
        f"confidence {confidence}）", confidence)