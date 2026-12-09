def main():
    parser = argparse.ArgumentParser(description="资产批处理核验（第 19 章 LLM 生成示例）")
    parser.add_argument("target", help="资产目录")
    parser.add_argument("--report", help="结构化报告输出路径（JSON）")
    parser.add_argument("--text", help="可读报告输出路径（TXT）")
    args = parser.parse_args()

    target = Path(args.target)
    if not target.is_dir():
        print(f"错误：目录不存在 {target}")
        return 2

    files = sorted(p for p in target.iterdir() if p.is_file())
    entries = [check_file(p) for p in files]
    counts = {"PASS": 0, "WARN": 0, "FAIL": 0}
    for e in entries:
        counts[e["verdict"]] += 1
    exit_code = 2 if counts["FAIL"] else (1 if counts["WARN"] else 0)

    report = {
        "tool": "asset-batch-check (lab/ch19/llm-workflow/batch)",
        "source_dir": target.resolve().as_posix(),
        "thresholds": {"triangles_warn": TRIANGLES_WARN,
                       "triangles_block": TRIANGLES_BLOCK,
                       "texture_side_block": TEXTURE_SIDE_BLOCK},
        "files": entries,
        "summary": {"total": len(entries), "pass": counts["PASS"],
                    "warn": counts["WARN"], "fail": counts["FAIL"],
                    "exit_code": exit_code},
    }

    text = render_text(report)
    print(text)
    if args.report:
        Path(args.report).write_text(json.dumps(report, ensure_ascii=False, indent=2),
                                     encoding="utf-8")
    if args.text:
        Path(args.text).write_text(text, encoding="utf-8")
    return exit_code