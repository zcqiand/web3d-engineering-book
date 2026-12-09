# -*- coding: utf-8 -*-
"""quality-gate-demo 消费端全链运行脚本。

对本工程 assets/ 样本库全量执行双引擎质检流水线（规则引擎 + AI 辅助引擎），
产出统一 schema（quality-gate/report@1.0）报告双件与运行回执。

消费方式（相对路径 sys.path 注入，选型说明见 README「消费方式」节）：
  本 demo 与 quality-gate 同在随书代码区 code/ 下（跨仓消费：
  web3d-engineering-book 仓内 demo 消费 asset-pipeline-scripts 仓产物），
  向上定位 code/asset-pipeline-scripts/quality-gate 后注入 sys.path，
  直接 import qg.pipeline 复用其 run_pipeline 全链入口。

退出码语义（与流水线判级码刻意区分，README 同款说明）：
  本脚本退出码只表示「流水线是否执行成功」（0=报告与回执落盘成功；
  2=执行失败）。流水线自身的资产判级码（0=全过/1=仅警告/2=任一阻断）
  写入 reports/quality-report.json 的 summary.exit_code 与 records/run-full.txt，
  不作为本脚本退出码——缺陷样本库按设计必然触发判级 2。
"""
import json
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def locate_quality_gate():
    """向上定位同级代码仓 asset-pipeline-scripts/quality-gate。"""
    for parent in HERE.parents:
        cand = parent / "asset-pipeline-scripts" / "quality-gate"
        if cand.is_dir():
            return cand
    raise FileNotFoundError(
        "未定位到 asset-pipeline-scripts/quality-gate：本 demo 须与该目录"
        "同属随书代码区 code/ 之下（见 README 消费方式节）")


QG_DIR = locate_quality_gate()
sys.path.insert(0, str(QG_DIR))
from qg import pipeline, rules  # noqa: E402


def main():
    assets = sorted((HERE / "assets").glob("*.glb"))
    if not assets:
        print("assets/ 下没有 glb 样本，先运行 tools/make_defects.py", flush=True)
        return 2

    # 双引擎全链：AI 开关在流水线缺省配置之上置 true（引擎目录配置不改），
    # 启用版配置落 _work/（过程件不入库）。
    cfg = rules.load_config()
    cfg["engine"]["ai_engine"]["enabled"] = True
    work = HERE / "_work"
    work.mkdir(exist_ok=True)
    cfg_path = work / "checks-ai-on.json"
    cfg_path.write_text(json.dumps(cfg, ensure_ascii=False, indent=2),
                        encoding="utf-8")

    out_base = HERE / "reports" / "quality-report"
    rep, json_path, md_path, gate_code = pipeline.run_pipeline(
        [str(p) for p in assets], config_path=cfg_path, out_base=out_base)

    # 运行回执：逐文件判定行（含 AI 谱面项）+ 汇总行 + 退出码语义注记。
    records = HERE / "records"
    records.mkdir(exist_ok=True)
    lines = ["quality-gate-demo 全链运行回执（双引擎：规则 + AI 辅助）", ""]
    for f in rep["files"]:
        name = Path(f["file"]).name
        lines.append(f"{name}  判定={f['verdict']}（{f['verdict_label']}）")
        for it in f["items"]:
            if it["verdict"] == "SUSPECT":
                lines.append(f"    [AI 谱面] {it['item']} —— {it['reading']}")
    summary = rep["summary"]
    lines.append("")
    lines.append(f"汇总：共 {summary['total']} 件，PASS {summary['pass']}，"
                 f"WARN {summary['warn']}，FAIL {summary['fail']}；"
                 f"流水线判级退出码 {summary['exit_code']}")
    lines.append("语义注记：判级退出码=资产质量口径（0=全过/1=仅警告/"
                 "2=任一阻断），本样本库含程序化构造缺陷件，判级 2 属预期；"
                 "run_gate.py 自身退出码只表示流水线执行是否成功（本次 0）。")
    receipt = records / "run-full.txt"
    receipt.write_text("\n".join(lines) + "\n", encoding="utf-8")

    print("\n".join(lines))
    print(f"\n报告双件：{json_path} / {md_path}")
    print(f"运行回执：{receipt}")
    print(f"run_gate.py 退出码 0（流水线执行成功；判级码 "
          f"{summary['exit_code']} 见回执）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
