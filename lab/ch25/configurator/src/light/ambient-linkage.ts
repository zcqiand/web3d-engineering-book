/**
 * 氛围灯联动 —— 开关/强度联动灯光与受照材质参数更新（配置器三模块之「渲染联动」面）。
 *
 * 接口契约（与装配层共同冻结，禁改动）：
 *   createAmbientLinkage(scene, configState) → { dispose() }
 * 联动面两路：
 *   1) 灯光路：场景内点光源 visible/intensity 随配置状态 ambient.on/intensity 变化；
 *   2) 材质路：遍历场景找受体标记（userData.ambientReceptive）的网格，
 *      驱动其材质 emissiveIntensity = 配置强度 × 自发光增益（关灯归零）。
 * 解耦设计：联动模块只认「场景 + 配置状态」，不持有资产族引用——
 * 资产侧只需给受体网格打标记即可被驱动（程序化资产族的灯带已带标记）。
 */
import * as THREE from 'three';
import type { ConfigStore } from '../config/config-state.ts';

/** 氛围灯点光源名（场景内唯一，装配层如需移动位置按名查找） */
export const AMBIENT_LIGHT_NAME = 'ambient-light';

/** 受体网格的场景标记键（资产族生成器与联动模块的共享约定） */
export const AMBIENT_RECEPTIVE_KEY = 'ambientReceptive';

/** 点光源强度增益：配置强度（0..1）× 增益 = 光源实际强度 */
export const LIGHT_INTENSITY_GAIN = 6;

/** 自发光增益：配置强度（0..1）× 增益 = 受体材质 emissiveIntensity */
export const EMISSIVE_GAIN = 1.2;

export interface AmbientLinkage {
  /** 退订配置状态 + 摘除点光源 + 受体材质参数归零复位 */
  dispose(): void;
}

export function createAmbientLinkage(
  scene: THREE.Scene,
  configState: ConfigStore,
): AmbientLinkage {
  const light = new THREE.PointLight(0xffc06a, 0, 8, 2);
  light.name = AMBIENT_LIGHT_NAME;
  light.position.set(0, 0.9, 0);
  light.visible = false;
  scene.add(light);

  /** 本轮联动触碰过的受体材质（dispose 复位用） */
  const touchedMaterials = new Set<THREE.MeshStandardMaterial>();

  /** 材质路：按受体标记驱动自发光参数 */
  function updateReceptors(intensity: number): void {
    scene.traverse((node) => {
      if (!node.userData[AMBIENT_RECEPTIVE_KEY]) return;
      const mesh = node as THREE.Mesh;
      const material = mesh.material;
      if (!(material instanceof THREE.MeshStandardMaterial)) return;
      material.emissiveIntensity = intensity * EMISSIVE_GAIN;
      touchedMaterials.add(material);
    });
  }

  /** 单次联动：读配置状态，两路同步更新 */
  function sync(): void {
    const { on, intensity } = configState.get().ambient;
    light.visible = on;
    light.intensity = on ? intensity * LIGHT_INTENSITY_GAIN : 0;
    updateReceptors(on ? intensity : 0);
  }

  const unsubscribe = configState.subscribe(sync);
  // 创建即对齐一次：首帧状态与配置状态一致，不依赖装配层记得手动调
  sync();

  return {
    dispose(): void {
      unsubscribe();
      for (const material of touchedMaterials) {
        material.emissiveIntensity = 0;
      }
      touchedMaterials.clear();
      light.removeFromParent();
      light.dispose();
    },
  };
}
