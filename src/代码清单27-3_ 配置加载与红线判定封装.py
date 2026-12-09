def load_config(config_path=None):
    """读取检查项配置；缺省取 config/checks.json。"""
    path = Path(config_path) if config_path else DEFAULT_CONFIG
    cfg = json.loads(path.read_text(encoding="utf-8"))
    if cfg.get("threshold_source", "") == "":
        raise ValueError("配置缺少 threshold_source 声明")
    return cfg

def resolve_thresholds(params):
    """把配置里的 *_ref 引用键换成 asset_check.THRESHOLDS 的实际取值。

    本函数是唯一取数口：配置与规则文件里都不出现数值字面量。
    """
    limit = {}
    for key, value in params.items():
        if key.endswith("_ref"):
            if value not in asset_check.THRESHOLDS:
                raise KeyError(f"阈值引用键未登记：{value}")
            # 结果键用 THRESHOLDS 规范键名，与 asset_check 检查函数对齐
            limit[value] = asset_check.THRESHOLDS[value]
    return limit
# …（余略：四类检查执行函数注册表与 run_rule_checks 签名段）
    for check in cfg["checks"]:
        check_id = check["id"]
        handler = CHECK_HANDLERS.get(check_id)
        if handler is None:
            raise KeyError(f"检查项无执行函数：{check_id}")
        limit = resolve_thresholds(check.get("params", {}))
        verdict, detail = handler(doc, glb_dir, stem, limit)
        items.append({
            "id": check_id,
            "item": check["category"],
            "verdict": verdict,
            "detail": detail,
            "suggest": suggest_for(check_id, verdict),
        })
        verdicts.append(verdict)
    file_verdict = asset_check.worst([(v, None) for v in verdicts])
    return file_verdict, items