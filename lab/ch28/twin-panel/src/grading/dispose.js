/**
 * 资源管理面（grading 模块）——告警高亮挂载/卸载的释放接线。
 *
 * 释放纪律（沿第 24 章口径直接沿用，不重写管理器）：第 24 章把 dispose
 * 纪律做成释放管理器，口径为「不用的资产显式 dispose，几何、材质、贴图
 * 三样逐一释放；这套纪律做成释放管理器，后续案例章直接沿用」。本工程
 * 为渲染应用，高亮挂载/卸载有显存面，属该口径的必消费场景——本文件只做
 * 接线登记：卸载一律委托第 21 章组件自带 dispose（幂等、原材质逐个还原、
 * 显存随卸载归还），释放痕迹由登记表承载，管理器本体零重写。
 */
import { mountHighlight, applyTier, unmountHighlight } from './highlight.js';

/**
 * 高亮释放登记面：按工位 id 登记挂载句柄，卸载即销记并委托组件还原。
 * 纯逻辑面，零渲染依赖，可在 Node 自测直接驱动。
 */
export function createHighlightLedger() {
  const handles = new Map();
  return {
    /** 挂载并登记：tier 取值消费档位表（tier-uniforms.ts），见 mountHighlight */
    mount(stationId, target, tier) {
      const handle = mountHighlight(target, tier);
      handles.set(stationId, handle);
      return handle;
    },
    /** 分级就地生效：已登记句柄改写 uniform 配置面，不重挂 */
    retier(stationId, tier) {
      const handle = handles.get(stationId);
      if (!handle) return null;
      return applyTier(handle, tier);
    },
    /** 已登记句柄（卸载判定的唯一依据） */
    has(stationId) {
      return handles.has(stationId);
    },
    get size() {
      return handles.size;
    },
    /**
     * 卸载并销记：委托组件 dispose（原材质还原、显存归还）；
     * 未登记的 id 返回 false（重复卸载不视为异常，幂等口径）。
     */
    release(stationId) {
      const handle = handles.get(stationId);
      if (!handle) return false;
      unmountHighlight(handle);
      handles.delete(stationId);
      return true;
    },
    /** 全场卸载：逐条销记（装配页关闭/重建时调用） */
    releaseAll() {
      const ids = [...handles.keys()];
      for (const id of ids) this.release(id);
      return ids.length;
    },
  };
}
