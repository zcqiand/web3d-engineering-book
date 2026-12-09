/**
 * 读数三件套 —— 指标名/数值/单位制式（沿 ch23 perf-meter 判例）。
 * 公平性约定：读数一律出自同一渲染器实例与同一帧循环口径，
 * LOD 档位读数与计数读数同帧取样，保证可比可复跑。
 */

export interface Reading {
  name: string;
  value: number;
  unit: string;
}

/** 读数格式化：指标名（数值 单位），正文引用即此制式 */
export function formatReading(reading: Reading): string {
  return `${reading.name}（${reading.value} ${reading.unit}）`;
}

/** 帧率采样：注入 raf 与时钟（演示=浏览器；自测=可控步进桩件），窗口收口取整 */
export async function sampleFrameRate(options: {
  raf: (callback: (timeMs: number) => void) => void;
  now: () => number;
  windowMs: number;
}): Promise<Reading> {
  const samples: number[] = [];
  const start = options.now();
  let last = start;
  return new Promise((resolve) => {
    const tick = (timeMs: number): void => {
      samples.push(timeMs - last);
      last = timeMs;
      if (timeMs - start >= options.windowMs) {
        const mean = samples.reduce((sum, d) => sum + d, 0) / samples.length;
        const fps = Math.round(1000 / mean);
        resolve({ name: '帧率', value: fps, unit: 'fps' });
        return;
      }
      options.raf(tick);
    };
    options.raf(tick);
  });
}
