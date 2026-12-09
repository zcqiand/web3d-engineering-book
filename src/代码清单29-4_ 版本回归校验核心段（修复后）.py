def stage_verify(queue, artifacts, out_dir, registry_path, dist_dir):
    """校验集成段三件事：

    1. 版本回归核对：资产变更前后指纹对照 + 版本号登记
       （判定口径回指第 11 章表 11-1——只有过了质检段的资产才进登记，
        本模块零复述判据数值，见 version_registry.py 注释）；
    2. 回退开关双轨校验：构建产物挂同一开关的词面核验
       （IOU-4 第三处，词面同形回指 ch22 模板，见 fallback_gate.py）；
    3. 产物清单：四段产物汇总落盘，供上线验收逐项核验。
    """
    fingerprints = {a["artifact"]: fingerprint(Path(a["artifact"]))
                    for a in artifacts}
    fingerprints.update({q["path"]: fingerprint(Path(q["path"]))
                         for q in queue})
    regression = {"changed": [], "added": [], "removed": [], "unchanged": []}
    if registry_path is not None:
        # 登记文件为追加制（{"records": [...]}，每轮一条记录），比对基准取
        # 上一条记录的 assets 指纹；文件尚不存在或登记内尚无记录（首轮）
        # 则如实判首建——基准为空、全部计为新增
        # （判定口径回指表 11-1，零复述数值）
        prev_records = (load_registry(registry_path).get("records", [])
                        if registry_path.exists() else [])
        prev_fp = prev_records[-1].get("assets", {}) if prev_records else {}
        regression = verify_against(prev_fp, fingerprints)
    register_receipt = None
    if registry_path is not None and not regression["changed"]:
        register_receipt = register_version(
            registry_path, queue[0]["version"], fingerprints,
            gate={"stage": "verify", "manifest": True})
# …（余略：回退开关双轨校验接线与产物清单落盘