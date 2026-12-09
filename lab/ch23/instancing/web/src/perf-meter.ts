/**
 * ch23 性能测量模块 —— Draw Call 数与帧率采样取数。
 * 公平性约定：三态同一测量口径（首帧渲染后的渲染统计计数 + 固定时长帧计数窗）。
 * 每条读数=指标名+数值+单位三件套，落 records 制式，禁叙事化模糊表述。
 */

export interface Reading {
  /** 指标名，如 Draw Call 数 / 帧率 */
  name: string;
  value: number;
  /** 单位，如 次/帧 / fps */
  unit: string;
}

export interface PerfSource {
  /** 取渲染统计的绘制调用计数（WebGLRenderer: renderer.info.render.calls） */
  getDrawCalls: () => number;
}

/** 取一次 Draw Call 读数（整数计数） */
export function sampleDrawCalls(source: PerfSource): Reading {
  return { name: 'Draw Call 数', value: source.getDrawCalls(), unit: '次/帧' };
}

export interface FrameRateOptions {
  /** 帧回调注入（浏览器传 requestAnimationFrame，测试传桩件） */
  raf: (callback: (timeMs: number) => void) => void;
  /** 时钟注入（浏览器传 performance.now，测试传桩时钟） */
  now: () => number;
  /** 采样窗口时长（毫秒），默认 2 秒窗 */
  windowMs: number;
}

/** 帧计数窗内统计帧数折算帧率（窗口结束后出读数） */
export function sampleFrameRate(options: FrameRateOptions): Promise<Reading> {
  return new Promise((resolve) => {
    const { raf, now, windowMs } = options;
    const start = now();
    let frames = 0;
    const tick = (): void => {
      frames += 1;
      const elapsed = now() - start;
      if (elapsed >= windowMs) {
        const seconds = elapsed / 1000;
        const fps = Math.round(frames / seconds);
        resolve({ name: '帧率', value: fps, unit: 'fps' });
      } else {
        raf(tick);
      }
    };
    raf(tick);
  });
}

/** 结构化读数组转一行注（records 制式：指标名（数值 单位）随文式） */
export function formatReading(reading: Reading): string {
  return `${reading.name}（${reading.value} ${reading.unit}）`;
}
