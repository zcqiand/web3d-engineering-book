// tick 模拟器内核——mulberry32 确定性驱动（纯函数于 (seed, tick)）。
// …（余略：数值唯一权威纪律与确定性硬契约文件头注，以及模拟形状参数常量面
// （漂移周期/尖峰概率/基线分位等实现细节自定面）见源文件

export type Rng = () => number;

/** mulberry32——32 位整数运算（Math.imul）跨平台逐位一致，输出均匀落在 [0, 1) */
export function mulberry32(seed: number): Rng {
  if (!Number.isInteger(seed) || seed < 0) {
    throw new Error(`mulberry32 seed must be a non-negative integer, got: ${String(seed)}`);
  }
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** (seed, tick, stationIndex) → 32 位流种子：整型雪崩混合，相邻 tick/工位去相关 */
function streamSeed(seed: number, tick: number, index: number): number {
  let h = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b)) | 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

// …（余略：每工位稳态参数抽取 stationParams——基线/漂移幅度/相位从
// (seed, 序号) 流抽取，与 tick 无关；基线落 [idleUnder, warn) 带

/**
 * 分级判定——纯由 metrics 对 grading 阈值分级，零字面量。
 * 次序钉死：alarm 命中 > warn 命中 > idle（load<idleUnder）> running 默认。
 */
function grade(load: number, temp: number, cfg: TwinConfig): StationState {
  const { grading } = cfg;
  if (load > grading.alarm.loadOver || temp > grading.alarm.tempOver) {
    return 'alarm';
  }
  if (load > grading.warn.loadOver || temp > grading.warn.tempOver) {
    return 'warn';
  }
  if (load < grading.idleUnder) {
    return 'idle';
  }
  return 'running';
}

// …（余略：StationSample / TickState / Simulator 接口声明

export function createSimulator(cfg: TwinConfig): Simulator {
  const bootAt = Date.now();

  const params = cfg.stations.map((_, index) => stationParams(cfg, index));

  return {
    stateAt(tick: number): TickState {
      if (!Number.isInteger(tick) || tick < 0) {
        throw new Error(`stateAt tick must be a non-negative integer, got: ${String(tick)}`);
      }
      const { grading } = cfg;
      const stations = cfg.stations.map((station, index) => {
        const p = params[index]!;
        // 每 (tick, 工位) 一条独立确定性流——抽取次序固定即逐位可复现
        const rng = mulberry32(streamSeed(cfg.sim.seed, tick, index));
        const spikeRoll = rng();
        const dipRoll = rng();
        const noiseL = rng() * 2 - 1;
        const noiseT = rng() * 2 - 1;
        const spikeLoadR = rng();
        const spikeTempR = rng();
        const dipR = rng();

        let load =
          p.baseLoad +
          p.driftLoadAmp * Math.sin((2 * Math.PI * tick) / DRIFT_PERIOD_TICKS + p.phaseL) +
          noiseL * (grading.warn.loadOver - grading.idleUnder) * NOISE_FRAC;
        let temp =
          p.baseTemp +
          p.driftTempAmp * Math.sin((2 * Math.PI * tick) / DRIFT_PERIOD_TICKS + p.phaseT) +
          noiseT * (grading.warn.tempOver - grading.idleUnder) * NOISE_FRAC;

        if (spikeRoll < SPIKE_PROB) {
          load +=
            grading.alarm.loadOver -
            grading.warn.loadOver +
            spikeLoadR * (grading.alarm.loadOver - grading.idleUnder) * SPIKE_AMP_FRAC;
          temp +=
            grading.alarm.tempOver -
            grading.warn.tempOver +
            spikeTempR * (grading.alarm.tempOver - grading.idleUnder) * SPIKE_AMP_FRAC;
        }
        if (dipRoll < DIP_PROB) {
          const dip = grading.idleUnder * (1 + dipR);
          load -= dip;
          temp -= dip;
        }

        const clampRound = (v: number): number =>
          Math.round(Math.min(METRIC_MAX, Math.max(0, v)) * 10 ** METRIC_DECIMALS) /
          10 ** METRIC_DECIMALS;
        const metrics = { load: clampRound(load), temp: clampRound(temp) };
        // 分级读「发布值」——对外 metrics 与 state 永远自洽（性质断言 ⑥ 的根基）
        return { id: station.id, name: station.name, state: grade(metrics.load, metrics.temp, cfg), metrics };
      });
      return { tick, stations };
    },

    currentTick(now: number): number {
      // tick 非负保证在源头钳制（/api/state 路由零特判）——
      // now 早于 bootAt（时钟回拨/并发竞态）一律归 0，不 throw 不外泄负值
      const tick = Math.floor((now - bootAt) / cfg.sim.tickMs);
      return Math.max(0, tick);
    },
  };
}