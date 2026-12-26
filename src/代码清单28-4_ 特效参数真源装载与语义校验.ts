// twin.json 数据唯一权威纪律：数值/坐标/色表/阈值/fx 参数只落 backend/data/twin.json
// （ch28 交付物），本文件只持校验与装载，零硬编码数值——业务消费方（模拟器/着色/
// 特效/取景）必须从 TwinConfig 读值，禁回写字面量。
// loadTwinConfig 在启动期做校验（fail-fast at startup）：先结构（缺项/类型错/
// 封闭集外键）后语义（阈值序/参数域），每条独立 throw 带字段名文案——坏数据
// 宁可启动失败，不许带病运行。

// …（余略：读盘解析与结构校验辅助函数（requireString / requireFiniteNumber /
// validateStations / validateStateColors 等）见源文件

/**
 * 从 JSON 文件加载并校验孪生配置。结构非法/语义越界即 throw（fail-fast at
 * startup），返回类型化 TwinConfig 供模拟器/着色/特效/取景消费。
 */
export function loadTwinConfig(filePath: string = DEFAULT_TWIN_PATH): TwinConfig {
  // …（余略：读盘、JSON 解析与结构校验段
  const fxNode = requireRecord(parsed, 'fx', 'root');
  const scanSpeed = requirePositiveNumber(fxNode, 'scanSpeed', 'fx');
  const edgeBoost = requirePositiveNumber(fxNode, 'edgeBoost', 'fx');
  const bloomNode = requireRecord(fxNode, 'bloom', 'fx');
  const bloomStrength = requirePositiveNumber(bloomNode, 'strength', 'fx.bloom');
  const bloomRadius = requirePositiveNumber(bloomNode, 'radius', 'fx.bloom');
  const bloomThreshold = requireFiniteNumber(bloomNode, 'threshold', 'fx.bloom');

  // —— 语义校验（序约束 + 参数域）——
  if (idleUnder >= warn.loadOver) {
    fail(`grading.idleUnder must be < grading.warn.loadOver (got ${idleUnder} >= ${warn.loadOver})`);
  }
  if (warn.loadOver > alarm.loadOver) {
    fail(`grading.warn.loadOver must be ≤ grading.alarm.loadOver (got warn ${warn.loadOver} > alarm ${alarm.loadOver})`);
  }
  if (warn.tempOver > alarm.tempOver) {
    fail(`grading.warn.tempOver must be ≤ grading.alarm.tempOver (got warn ${warn.tempOver} > alarm ${alarm.tempOver})`);
  }
  if (bloomThreshold <= 0 || bloomThreshold > 1) {
    fail(`fx.bloom.threshold must be in (0, 1], got: ${String(bloomThreshold)}`);
  }
  if (padding <= 1) {
    fail(`camera.padding must be > 1 (1 = 贴脸无留白), got: ${String(padding)}`);
  }

  return {
    source,
    sim: { seed, tickMs },
    stations,
    stateColors,
    grading: { idleUnder, warn, alarm },
    fx: {
      scanSpeed,
      edgeBoost,
      bloom: { strength: bloomStrength, radius: bloomRadius, threshold: bloomThreshold },
    },
    camera: { padding },
  };
}