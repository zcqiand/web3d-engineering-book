/** 档位 → uniform 配置：颜色为 0xRRGGBB 十六进制面，泛光强度为浮点系数 */
export const TIER_UNIFORMS = {
  // calm（日常态）：低亮度冷色底，泛光收到底档，面板整体安静
  calm: { uBaseColor: 0x1a2130, uEdgeColor: 0x2c6e8f, uScanColor: 0x274b63, bloomStrength: 0.35 },
  // alert（告警档）：琥珀色边线 + 橙色扫描带，泛光抬一档，边缘开始晕开
  alert: { uBaseColor: 0x1a2130, uEdgeColor: 0xffb020, uScanColor: 0xff8c1a, bloomStrength: 0.7 },
  // alarm（严重告警档）：红边线 + 深红扫描带，泛光顶档，亮边醒目
  alarm: { uBaseColor: 0x241018, uEdgeColor: 0xff3030, uScanColor: 0xd40000, bloomStrength: 1.2 },
} as const;
// …（余略