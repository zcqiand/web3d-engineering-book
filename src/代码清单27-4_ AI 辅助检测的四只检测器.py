SUSPECT = "SUSPECT"

# 谱面项名逐字沿 ch15 表 15-2，禁增删改
ITEM_DEGENERATE = "破面"
ITEM_NONMANIFOLD = "非流形"
ITEM_OVERCOUNT = "面数超标"
ITEM_TEX_MISSING = "贴图缺失"

# …（余略：模块引入与谱面项装配函数）

def detect_degenerate(doc, bin_chunk):
    """破面：退化三角形 census（面内重复顶点索引，或叉积精确为零的零面积）。

    零面积只计叉积三个分量精确为零的情形，不计近退化窄三角——阈值主观
    成分不进本检测器，读数保持确定性。

    confidence 公式（写死）：ratio = 破面数 / 面总数；
    confidence = round(min(1.0, 0.6 + 0.4 * min(1.0, ratio / 0.05)), 2)
    ——占比 5% 及以上取满分 1.0，占比为零不出项。
    """

# …（余略：逐面 census 循环体）

    if not total or not degenerate:
        return None
    ratio = degenerate / total
    confidence = round(min(1.0, 0.6 + 0.4 * min(1.0, ratio / 0.05)), 2)
    return _finding(
        ITEM_DEGENERATE, "ai-degenerate",
        f"实测 {degenerate}/{total} 面退化（零面积或面内重复顶点索引，"
        f"confidence {confidence}）", confidence)