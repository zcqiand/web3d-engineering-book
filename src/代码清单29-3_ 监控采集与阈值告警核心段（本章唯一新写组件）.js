/**
 * deploy-lab 监控采集脚本 —— 本章唯一新写组件。
 *
 * 职责：指标采集 + 阈值告警。采集什么指标、怎么读数，口径回指 ch23
 * 四件套制式（指标名/数值/单位/环境注记），机制零重讲——线上采集是
 * 另一只眼睛，方法与开发期同源（ch23 L15 前向点名的兑现面之一）。
 *
 * R8 诚实声明：本脚本的数据面为**进程内脚本生成的模拟访客指标流，
 * 非真实访客数据**，不含任何真实生产流量断言。模拟流按固定种子生成
 * （同种子同序列，确定性可复跑），只用于驱动采集与告警机制的验证。
 * 接入真实指标源属工程侧替换：只需替换 nextSample 的供给面，
 * 判定与输出契约零改动。
 *
 * 告警阈值读 monitor/alert-thresholds.json（本章配置面自定值，非权威口径）。
 *
 * 运行：node monitor/collect.mjs [--samples N] [--seed S] [--config 路径]
 *   （或 npm run collect；默认 samples=12，seed=20261209）
 */
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const ENV_NOTE = '本地演练环境注：指标流为脚本生成的模拟访客数据（deploy-lab 进程内），非真实访客数据';
// …（余略：mulberry32 确定性伪随机、阈值装载与模拟样本生成（nextSample）
/** 阈值判定（导出供 selftest 断言触发/不触发两路径）。 */
export function evaluate(sample, metricName, thresholds) {
  const value = sample[metricName];
  const rule = thresholds[metricName];
  if (!rule) throw new Error('thresholds 缺少指标规则: ' + metricName);
  const alert = rule.op === '<' ? value < rule.limit : value > rule.limit;
  return { metric: metricName, value, unit: rule.unit, op: rule.op, limit: rule.limit, alert };
}

/** 读数四件套格式化（指标名（数值 单位）——环境注记，沿 ch23 制式）。 */
export function formatReading(result) {
  return result.metric + '（' + result.value + ' ' + result.unit + '）—— ' + ENV_NOTE;
}

export function formatAlert(result) {
  const direction = result.op === '<' ? '低于阈值' : '高于阈值';
  return '[ALERT] ' + result.metric + '（' + result.value + ' ' + result.unit + '）' + direction
    + ' ' + result.limit + ' ' + result.unit
    + ' —— 告警事件（阈值=本章配置面自定值，非权威口径）';
}

/** 一轮采集：产出 {readings, alerts}，selftest 与 CLI 共用同一判定面。 */
export function runCollection({ samples = 12, seed = 20261209, thresholds } = {}) {
  const rand = mulberry32(seed);
  const readings = [];
  const alerts = [];
  for (let i = 0; i < samples; i++) {
    const sample = nextSample(rand, i);
    for (const metricName of Object.keys(thresholds)) {
      const result = evaluate(sample, metricName, thresholds);
      readings.push(formatReading(result));
      if (result.alert) alerts.push(formatAlert(result));
    }
  }
  return { readings, alerts };
}