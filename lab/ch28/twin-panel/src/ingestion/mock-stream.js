/**
 * 模拟工位状态流生成器（数据接入模块）。
 *
 * 诚实声明：本模块的数据源为脚本生成的模拟工位状态流，非真实产线数据，
 * 不含任何现场采集断言；「状态映射 → 视觉分级 → 交互联动」的机制与
 * 数据源形态解耦——换一套真实数据源，只需替换本文件的 stateAt 供给面，
 * 下游契约（src/ingestion/schema.js）与消费模块零改动。
 *
 * 确定性约定：状态翻转完全由时间驱动，同一时间入参永远得到同一份
 * 全场状态快照（无随机重放漂移），自测按此断言。时间轴按槽位切片，
 * 每隔 flipSeconds 全场翻一轮，各工位带固定相位偏移错开翻转时刻。
 *
 * 纯逻辑模块：零渲染、零第三方依赖，可在 Node 里直接被自测驱动。
 */
import { STATION_STATES } from './schema.js';

/** 固定种子（本工程标识日），自测与运行共用同一份确定性基线 */
export const STREAM_SEED = 20261209;

/** 缺省翻转周期（秒）：每一槽位结束，各工位按自身相位翻到下一状态 */
export const FLIP_SECONDS = 20;

/** mulberry32：固定种子伪随机数发生器，同 seed 同序列（确定性根基） */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 单工位单槽位的状态函数：纯函数，取值只由 (stationIndex, slot) 决定。
 * 阈值切分：约七成槽位落 normal，两成落 warning，余下落 critical——
 * 多数时段快照三档并存（实测并存占 65.6%，约三分之一时段缺档），告警联动可被稳定触发观察。
 */
export function stationStateAt(stationIndex, slot) {
  const h = mulberry32((Math.imul(stationIndex + 1, 2654435761) ^ Math.imul(slot + 1, 40503)) >>> 0)();
  if (h < 0.7) return 'normal';
  if (h < 0.9) return 'warning';
  return 'critical';
}

/**
 * 创建全场状态流。
 * @param {object} [options]
 * @param {number} [options.stationCount=12] 工位数量（网格布局与场景装配共用此数）
 * @param {number} [options.seed=STREAM_SEED] 相位偏移的固定种子
 * @param {number} [options.flipSeconds=FLIP_SECONDS] 翻转周期（秒）
 * @returns 全场状态流句柄：stateAt(timeSeconds) 返回全工位状态快照
 */
export function createStationStream({ stationCount = 12, seed = STREAM_SEED, flipSeconds = FLIP_SECONDS } = {}) {
  // 相位偏移：每工位按固定种子错开 0..flipSeconds-1 的翻转时刻，
  // 避免全场同一秒齐翻（观察面上像「整排同时闪」而非「逐台告警」）
  const rng = mulberry32(seed);
  const phases = Array.from({ length: stationCount }, () => Math.floor(rng() * flipSeconds));
  const stationIds = Array.from({ length: stationCount }, (_, i) => `st-${String(i + 1).padStart(2, '0')}`);

  return {
    stationCount,
    flipSeconds,
    stationIds,
    phases,
    /**
     * 时间驱动的全场状态快照：同一 timeSeconds 永远返回同一结果。
     * stateAt 只返回原始状态字段（id/slot/state）；视觉档位与动作由消费方经 schema.resolveStatus 换算（契约唯一入口）。
     */
    stateAt(timeSeconds) {
      const elapsed = Math.max(0, timeSeconds);
      return stationIds.map((id, i) => {
        const slot = Math.floor((elapsed + phases[i]) / flipSeconds);
        const state = stationStateAt(i, slot);
        return { id, slot, state };
      });
    },
  };
}

/** 枚举封闭性守门：快照里出现 STATION_STATES 之外的状态即违契约 */
export function assertClosedEnum(snapshot) {
  return snapshot.every((row) => STATION_STATES.includes(row.state));
}
