node make-baseline.mjs            # 产物：output/baseline.glb
node compress.mjs --scheme all        # 五种产物一次跑全
node stats.mjs > stats.md          # markdown 表打到 stdout，可重定向