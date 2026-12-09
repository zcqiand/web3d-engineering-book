def run_pipeline(paths, version, schemes="baseline", dist_dir=None,
                 registry_path=None, out_dir=None):
    """四段顺序编排；提交收集与质检任一阻断即停，回执与统一退出码一并落盘。"""
    out_dir = Path(out_dir) if out_dir else BASE / "output" / "runs" / time.strftime(
        "%Y%m%d-%H%M%S")
    out_dir.mkdir(parents=True, exist_ok=True)

    receipts = []
    queue, sub_receipt = stage_submit(paths, version)
    receipts.append(sub_receipt)
    exit_code = 2 if sub_receipt["blocking"] else 0

    qg_code, q_receipt = 0, {"stage": "quality", "skipped": True}
    c_receipt = {"stage": "compress", "skipped": True}
    v_receipt = {"stage": "verify", "skipped": True}
    artifacts = []
    if not sub_receipt["blocking"]:
        qg_code, q_receipt = stage_quality(queue, out_dir)
        exit_code = max(exit_code, qg_code)
        if qg_code != 2:
            c_receipt = stage_compress(queue, schemes)
            exit_code = max(exit_code, c_receipt["stage_exit"])
            artifacts = c_receipt.get("artifacts", [])
            dist = Path(dist_dir) if dist_dir else None
            registry = Path(registry_path) if registry_path else None
            v_receipt = stage_verify(queue, artifacts, out_dir,
                                     registry, dist)
            exit_code = max(exit_code, v_receipt["stage_exit"])
    # 四段回执全形状落盘：被门禁拦下的段以 skipped 标记留痕，供逐段核验
    receipts.append(q_receipt)
    receipts.append(c_receipt)
    receipts.append(v_receipt)

    receipt = {
        "tool": "build-pipeline",
        "version": version,
        "stages": receipts,
        "artifacts": artifacts,
        "exit_code": exit_code,
    }
    (out_dir / "pipeline-receipt.json").write_text(
        json.dumps(receipt, ensure_ascii=False, indent=2), encoding="utf-8")
    return receipt