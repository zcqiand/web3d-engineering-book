THRESHOLDS = {
    "triangles_warn": 30000,    # 三角面数警告线：超过即触发警告级（可入库须整改）
    "triangles_block": 50000,   # 三角面数阻断线：超过即触发阻断级（不可入库）
    "texture_side_block": 2048, # 贴图单边阻断上限：任一边超过即触发阻断级
}

# 命名风格：小写字母或数字开头，后续只允许小写字母、数字、连字符
NAME_PATTERN = re.compile(r"^[a-z0-9][a-z0-9-]*$")

VERDICT_RANK = {"PASS": 0, "WARN": 1, "FAIL": 2}