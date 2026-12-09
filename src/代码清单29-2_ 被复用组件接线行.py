def run_asset_check(paths, report_path):
    """asset-check 命令行入口：一条命令、一个退出码（ch11 预留接口位）。

    组件零改写，本函数只拼命令行参数并接住退出码。
    """
    cmd = [sys.executable, "-X", "utf8", str(ASSET_CHECK_CLI),
           *[str(p) for p in paths], "--report", str(report_path)]
    proc = subprocess.run(cmd, capture_output=True, text=True,
                          encoding="utf-8", errors="replace")
    return proc.returncode, proc.stdout, proc.stderr
# …（余略：stage_quality 段内两组件退出码归并与回执组装
def run_quality_gate(paths, out_base):
    """quality-gate 命令行入口：只传检查项配置与报告基名，引擎零改写。

    在 quality-gate 目录下以模块方式运行（沿其 README 用法），
    退出码即判级退出码（0/1/2，口径与 asset-check 同源）。
    """
    cmd = [sys.executable, "-X", "utf8", "-m", "qg.pipeline",
           *[str(p) for p in paths],
           "--config", str(QUALITY_GATE_CONFIG),
           "--out", str(out_base)]
    proc = subprocess.run(cmd, capture_output=True, text=True,
                          encoding="utf-8", errors="replace",
                          cwd=str(QUALITY_GATE_DIR))
    return proc.returncode, proc.stdout, proc.stderr
# …（余略：stage_compress 前置的 node 运行时探测与失败归档
        for q in queue:
            src = Path(q["path"])
            # 相对路径接入：compress-pipeline 的 IO 层会把 Windows 盘符误读成
            # URI 协议（组件内既有注记），故 cwd 取资产所在目录、只传文件名，
            # 脚本本体用绝对路径（模块解析随脚本位置，不受 cwd 影响）
            cmd = [node, str(COMPRESS_DIR / "compress.mjs"),
                   "--input", src.name, "--scheme", schemes]
            proc = subprocess.run(cmd, capture_output=True, text=True,
                                  encoding="utf-8", errors="replace",
                                  cwd=str(src.parent))
# …（余略：压缩失败归档与压缩回执组装