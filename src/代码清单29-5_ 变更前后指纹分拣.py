def verify_against(prev_assets, new_assets):
    """变更前后指纹对照：分拣 changed / added / removed / unchanged。

    prev_assets / new_assets 均为 {路径: 指纹} 映射。
    """
    changed = sorted(p for p in new_assets
                     if p in prev_assets and new_assets[p] != prev_assets[p])
    added = sorted(p for p in new_assets if p not in prev_assets)
    removed = sorted(p for p in prev_assets if p not in new_assets)
    unchanged = sorted(p for p in new_assets
                       if p in prev_assets and new_assets[p] == prev_assets[p])
    return {
        "changed": changed,
        "added": added,
        "removed": removed,
        "unchanged": unchanged,
    }