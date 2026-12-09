import * as THREE from 'three';
import type { CameraRig } from './camera-rig';

/**
 * 裁剪演示两态（视锥与裁剪面失当对照）：
 * - 'ok'     ：模板遗产参数（near 0.1 / far 100），正常取景
 * - 'broken' ：near 过大切模型 + far 过小裁尾，两种失当同屏对照
 *   （裁剪失当故障演示的正文对照落点）
 */
export type ClippingMode = 'ok' | 'broken';

// 失当档数值按取景距离反推：一键取景后相机距门装中心约 2.5（FRAME_MARGIN 档），
// near 抬到 2.4 = 近裁剪面几乎推到目标点上，门前半段被削掉；
// far 压到 4.5 = 远裁剪面收进地面范围，地面远端与梁顶被裁尾。
// 注意这两组数只在默认取景距离附近「失当」——用户拉远后现象会减弱，
// 这本身就是裁剪面参数与观察距离耦合的直观证据，正文对照时点明
export const CLIPPING_PRESETS: Record<ClippingMode, { near: number; far: number }> = {
  ok: { near: 0.1, far: 100 },
  broken: { near: 2.4, far: 4.5 },
};

export interface DemoScene {
  scene: THREE.Scene;
  /** 门装总根：一键取景的取景对象（第 7 章实战节的取景目标） */
  doorRoot: THREE.Group;
  /** 裁剪演示开关：把预设的 near/far 写进双相机并刷新投影矩阵 */
  applyClippingMode: (mode: ClippingMode, rig: CameraRig) => void;
}

export function createDemoScene(): DemoScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1a1a2e');

  // 双灯沿用模板口径（环境光 + 平行灯拉明暗面），配光参数语义已在第 5 章立稳，不重讲
  scene.add(new THREE.AmbientLight('#ffffff', 0.5));
  const keyLight = new THREE.DirectionalLight('#ffffff', 1.2);
  keyLight.position.set(3, 5, 2);
  scene.add(keyLight);

  // 地面：取景需要一个有近端有远端的参照物，裁剪面失当的前切与尾裁才同时看得见
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(6, 0.1, 5),
    new THREE.MeshStandardMaterial({ color: '#2c2c44' }),
  );
  ground.position.set(0.9, -0.05, 0);
  scene.add(ground);

  // 三层门装：复用第 6 章场景图工程（lab/ch06/scene-graph）同款门装作取景对象，
  // 父子层级/变换空间原理已在第 6 章立稳——此处只搬物件（保持 frame→leaf→handle 挂接结构），
  // 门扇取全关姿态，尺寸稳定，取景与裁剪对照不被开合动画干扰
  const doorRoot = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: '#7a5230' });
  const postGeo = new THREE.BoxGeometry(0.12, 2.2, 0.14);
  const leftPost = new THREE.Mesh(postGeo, frameMat);
  leftPost.position.set(0.84, 1.1, 0);
  const rightPost = new THREE.Mesh(postGeo, frameMat);
  rightPost.position.set(1.86, 1.1, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.12, 0.14), frameMat);
  lintel.position.set(1.35, 2.26, 0);
  const frame = new THREE.Group();
  frame.add(leftPost, rightPost, lintel);
  doorRoot.add(frame);

  const leaf = new THREE.Group();
  leaf.position.set(0.9, 1.05, 0);
  frame.add(leaf);
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 2.1, 0.06),
    new THREE.MeshStandardMaterial({ color: '#4a9eda' }),
  );
  leaf.add(panel);
  const handle = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.06, 0.1),
    new THREE.MeshStandardMaterial({ color: '#e0a63f' }),
  );
  handle.position.set(0.45, 0, 0);
  handle.geometry.translate(-0.07, 0, 0.06);
  leaf.add(handle);
  scene.add(doorRoot);

  const applyClippingMode = (mode: ClippingMode, rig: CameraRig): void => {
    const preset = CLIPPING_PRESETS[mode];
    // 两台相机都写同一组 near/far：裁剪面按「到相机平面的距离」计量，
    // 语义在两种投影下一致，切投影后故障对照继续成立
    for (const camera of [rig.perspective, rig.ortho]) {
      camera.near = preset.near;
      camera.far = preset.far;
      camera.updateProjectionMatrix();
    }
  };

  return { scene, doorRoot, applyClippingMode };
}
