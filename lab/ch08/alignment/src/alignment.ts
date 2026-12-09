import * as THREE from 'three';

// 轴向/单位/Pivot 三对账的渲染侧断言：每项给出「对上/对不上」与实测数值，
// 供正文三对账逐项验收清单逐项演示——错误导出的两处偏差各落在其中一项上。
export interface CheckResult {
  /** 对账项名：轴向 / 单位 / Pivot（与对照表三项一一对应） */
  item: string;
  pass: boolean;
  detail: string;
}

// 判定容差：2.45 米高的门，2% 尺寸容差与 2 厘米归位容差都远小于肉眼可辨的门槛，
// 收在这里只为拦住真偏差，不误伤导出链路上的浮点噪声
const SCALE_TOLERANCE = 0.02;
const PIVOT_TOLERANCE = 0.02;

// 门体基准值与 blender/build_alignment_assets.py 的建模数值同源：
// 总高 2.45 = 门框 2.2 + 顶部尖标 0.25，两处改动须同步
const EXPECTED_HEIGHT = 2.45;

// 包围盒取世界坐标：断言关心的是加载后落进场景的真实形态，
// 而非文件内局部数值——父链矩阵先刷新再取，否则框到上一帧的级联结果
function worldBox(root: THREE.Object3D): THREE.Box3 {
  root.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(root);
}

/** 轴向项：包围盒最长边应立在 Y 上（Y-up 约定），立在 Z 上即躺倒 90 度 */
export function checkOrientation(root: THREE.Object3D): CheckResult {
  const size = worldBox(root).getSize(new THREE.Vector3());
  let longest: 'x' | 'y' | 'z' = 'x';
  for (const axis of ['x', 'y', 'z'] as const) {
    if (size[axis] > size[longest]) longest = axis;
  }
  const pass = longest === 'y';
  return {
    item: '轴向',
    pass,
    detail:
      `三边实测 x=${size.x.toFixed(3)} y=${size.y.toFixed(3)} z=${size.z.toFixed(3)}，` +
      `立轴=${longest.toUpperCase()}（Y-up 约定下应为 Y）` +
      (pass ? '' : '——立轴倒在水平方向，即躺倒 90 度'),
  };
}

/** 单位项：沿立轴量的高度应与建模基准吻合，差一个 100 倍比例即缩小 100 倍 */
export function checkScale(root: THREE.Object3D): CheckResult {
  const size = worldBox(root).getSize(new THREE.Vector3());
  const pass = Math.abs(size.y - EXPECTED_HEIGHT) <= EXPECTED_HEIGHT * SCALE_TOLERANCE;
  // 失配时补报最长边与预期之比：0.01 这一比值就是厘米档错位的量化指纹
  let longest = size.x;
  if (size.y > longest) longest = size.y;
  if (size.z > longest) longest = size.z;
  const ratio = (longest / EXPECTED_HEIGHT).toPrecision(3);
  return {
    item: '单位',
    pass,
    detail:
      `沿 Y 量得 ${size.y.toFixed(4)}（预期 ${EXPECTED_HEIGHT}）；` +
      (pass ? '' : `最长边与预期之比 ${ratio}——相差 100 倍量级即缩小 100 倍`),
  };
}

/** Pivot 项：资产原点应贴在包围盒底面中心（门底中点），偏移过大即 Pivot 未归零 */
export function checkPivot(root: THREE.Object3D): CheckResult {
  const box = worldBox(root);
  const origin = root.getWorldPosition(new THREE.Vector3());
  const bottomCenter = box.getCenter(new THREE.Vector3());
  bottomCenter.y = box.min.y;
  const offset = origin.distanceTo(bottomCenter);
  return {
    item: 'Pivot',
    pass: offset <= PIVOT_TOLERANCE,
    detail:
      `原点与包围盒底面中心相距 ${offset.toFixed(4)}` +
      `（Pivot 应落在门底中点，加载后原地贴地）`,
  };
}

/** 三项一次跑齐，顺序与对照表一致：轴向 → 单位 → Pivot */
export function runAlignmentChecks(root: THREE.Object3D): CheckResult[] {
  return [checkOrientation(root), checkScale(root), checkPivot(root)];
}
