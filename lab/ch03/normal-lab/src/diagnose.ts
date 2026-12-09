import * as THREE from 'three';

// 黑面诊断决策树（两步排查）——本文件注释即决策树文本，正文按此注释展开。
// 入口先分流现象：面「整面消失」是第 2 章的背面剔除现象（口诀：面不见了，先看顶点排列方向）；
// 面「还在但异常暗色」才是本章的黑面，进入两步：
//   第 1 步 查绕序（成本最低，读 index 的书写顺序即可，无须调试工具）：
//           按顶点排列方向叉积出「绕序声称的面朝向」，与「自体中心指向面心」的期望朝外方向对照，
//           大面积反向即判定绕序翻转——依据是第 2 章已立的因果链：绕序错误是倒扣的直接根因。
//           实操对照：把材质 side 在 FrontSide/DoubleSide/BackSide 之间切换，明暗或可见性随之翻转，
//           绕序嫌疑进一步坐实。
//   第 2 步 查法线（绕序自洽仍暗色时才走到）：抽样 normal 属性的朝向，与期望朝外方向对照，
//           多数样本反向即法线朝内（倒扣）——此时绕序是好的，computeVertexNormals 重算即可修复。
//   两步均未命中：嫌疑排除，暗色另有原因（灯光/材质参数），不在本决策树范围内。
// （这套两步排查第 12 章的排查手册会纳入标准流程，此处只立两步本身。）

export interface DiagnoseVerdict {
  /** 命中的步骤：1=绕序嫌疑，2=法线嫌疑，0=两步均未命中 */
  step: 0 | 1 | 2;
  suspect: 'winding' | 'inward-normal' | 'none';
  evidence: string;
}

// BufferAttribute 与 InterleavedBufferAttribute 都提供 getX/getY/getZ——用它们读取，
// 两种顶点数据存储形态通吃，不为读一个向量引入类型分支。
function readVector(attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number): THREE.Vector3 {
  return new THREE.Vector3(attr.getX(i), attr.getY(i), attr.getZ(i));
}

export function diagnoseBlackFace(mesh: THREE.Mesh): DiagnoseVerdict {
  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  if (!position || !normal) {
    return { step: 0, suspect: 'none', evidence: '缺少 position 或 normal 属性，两步排查的前提不成立' };
  }
  // 以包围球中心作「体中心」近似：本章故障件是以原点为中心的凸体，「中心→采样点」即期望朝外方向。
  // 通用网格（凹体/偏心）不适用此近似，应直接读 index 书写顺序人工判断（第 2 章口诀）。
  geometry.computeBoundingSphere();
  const center = geometry.boundingSphere!.center;

  // —— 第 1 步：查绕序（只用 position 与绘制顺序，不看 normal 属性——绕序检查无须调试工具）——
  const index = geometry.getIndex();
  const triangleCount = index ? index.count / 3 : position.count / 3;
  let inwardWinding = 0;
  for (let t = 0; t < triangleCount; t++) {
    const a = index ? index.getX(t * 3) : t * 3;
    const b = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const c = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    const va = readVector(position, a);
    // 三个顶点按排列方向做叉积，得「绕序声称的面朝向」（与第 2 章清单的绕序→朝向推导同一条链）
    const ab = readVector(position, b).sub(va);
    const ac = readVector(position, c).sub(va);
    const windingNormal = new THREE.Vector3().crossVectors(ab, ac);
    const faceCenter = va.clone().add(readVector(position, b)).add(readVector(position, c)).multiplyScalar(1 / 3);
    if (windingNormal.dot(faceCenter.sub(center)) < 0) inwardWinding++;
  }
  if (inwardWinding > triangleCount / 2) {
    return {
      step: 1,
      suspect: 'winding',
      evidence: `第 1 步命中：${inwardWinding}/${triangleCount} 个三角形的绕序朝向指向体内——绕序翻转嫌疑坐实；先修 index 书写顺序，再谈重算法线`,
    };
  }

  // —— 第 2 步：查法线（绕序自洽仍暗色，抽样 normal 属性朝向对照）——
  // 抽样上限 32：顶点多时全量比对是浪费，32 个样本足以判定整体朝向
  const samples = Math.min(position.count, 32);
  let inwardNormal = 0;
  for (let i = 0; i < samples; i++) {
    const expectedOutward = readVector(position, i).sub(center);
    if (readVector(normal, i).dot(expectedOutward) < 0) inwardNormal++;
  }
  if (inwardNormal > samples / 2) {
    return {
      step: 2,
      suspect: 'inward-normal',
      evidence: `第 2 步命中：${inwardNormal}/${samples} 个抽样顶点的 normal 朝向指向体内——法线朝内（倒扣）坐实；绕序完好，computeVertexNormals 重算即可修复`,
    };
  }

  return { step: 0, suspect: 'none', evidence: '两步均未命中：绕序与法线数据均朝外，黑面嫌疑排除（暗色另有原因）' };
}
