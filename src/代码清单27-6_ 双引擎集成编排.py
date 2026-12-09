def run_ai_checks(doc, bin_chunk, glb_dir, cfg):
    """AI 引擎：enabled=false（缺省）跳过返回空表。

    开启后交由 qg/ai_assist.py 四检测器（破面/非流形/面数超标/贴图缺失）
    执行；全部输出 SUSPECT，只提示人工复核，不影响文件级判定与退出码。
    """
    ai_cfg = cfg.get("engine", {}).get("ai_engine", {})
    if not ai_cfg.get("enabled", False):
        return []
    return ai_assist.run(doc, bin_chunk, glb_dir)
# …（余略：资产列表收集函数）
def run_pipeline(paths, config_path=None, out_base=None):
    """全链执行：解析→规则引擎→AI 挂点→报告双件。

    返回（报告 dict, json 路径, markdown 路径, 退出码）。
    """
    cfg = rules.load_config(config_path)
    files = collect_glb(paths)
    if not files:
        raise FileNotFoundError("没有找到待核验的 glb 文件")

    entries = []
    for path in files:
# …（余略：容器解析异常分支）
        file_verdict, items = rules.run_rule_checks(
            doc, bin_chunk, path.stem, path.parent, cfg)
        ai_findings = run_ai_checks(doc, bin_chunk, path.parent, cfg)
        for finding in ai_findings:
            items.append(finding)
        entries.append({
            "file": str(path).replace("\\", "/"),
            "verdict": file_verdict,
            "items": items,
        })

    rep = report_mod.build_report(entries)
    json_path = md_path = None
    if out_base:
        json_path, md_path = report_mod.write_report(rep, out_base)
    return rep, json_path, md_path, rep["summary"]["exit_code"]