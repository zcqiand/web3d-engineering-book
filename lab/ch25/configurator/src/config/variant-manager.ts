/**
 * 变体切换管理器 —— 同族多态资产切换 + 材质联动钩子（配置器三模块范式之「资产」接入面）。
 *
 * 接口契约（与装配层共同冻结，禁改动）：
 *   createVariantManager(scene, families, configState) → { apply(), dispose() }
 * 切换驱动：subscribe 配置状态，seatVariant/trimVariant 变化即换挂对应变体；
 * 氛围灯族无变体键（单变体常驻挂载，开关/强度归 ambient-linkage 联动）。
 * 材质联动钩子：切挂前后触发 onVariantChange（装配层可在此挂报价刷新等联动）。
 * 释放：家族全部变体的 GPU 三样统一经释放管理器逐一 dispose（沿 ch24 口径，不提供绕开管理器的卸载路径）。
 */
import type * as THREE from 'three';
import type { ConfigStore } from './config-state.ts';
import type { AssetFamily, FamilyVariant } from '../assets/procedural-family.ts';
import { DisposeManager } from '../dispose-manager.ts';

/** 切换联动钩子：家族/旧变体/新变体三元组，装配层按需订阅 */
export type VariantChangeHook = (
  familyId: AssetFamily['id'],
  previous: FamilyVariant | null,
  next: FamilyVariant,
) => void;

export interface VariantManagerOptions {
  /** 变体切换联动钩子（材质联动/报价刷新的接线点，可选） */
  onVariantChange?: VariantChangeHook;
  /** 变体挂载锚点：族→场景坐标（装配层可覆写，缺省给舱室内合理位） */
  anchors?: Partial<Record<AssetFamily['id'], [number, number, number]>>;
}

export interface VariantManager {
  /** 按当前配置状态对齐场景挂载（首次调用完成初始挂载，此后订阅自动驱动） */
  apply(): void;
  /** 退订配置状态 + 摘除全部挂载 + 全部变体 GPU 三样逐一 dispose */
  dispose(): void;
}

/** 族标识 → 配置状态字段映射；不在表内的族（ambient）视为常驻单变体 */
const FAMILY_CONFIG_KEYS: Partial<Record<AssetFamily['id'], 'seatVariant' | 'trimVariant'>> = {
  seat: 'seatVariant',
  trim: 'trimVariant',
};

/** 缺省锚点：三族在舱室内的缺省摆放位 */
const DEFAULT_ANCHORS: Record<AssetFamily['id'], [number, number, number]> = {
  seat: [0, 0, 0.3],
  trim: [0, 0, 0],
  ambient: [0, 0, 0],
};

export function createVariantManager(
  scene: THREE.Scene,
  families: AssetFamily[],
  configState: ConfigStore,
  options: VariantManagerOptions = {},
): VariantManager {
  const anchors = { ...DEFAULT_ANCHORS, ...(options.anchors ?? {}) };
  const manager = new DisposeManager();
  const familyById = new Map<AssetFamily['id'], AssetFamily>();
  /** 当前挂载中的变体（族→变体），apply 按此差量换挂 */
  const attached = new Map<AssetFamily['id'], FamilyVariant>();

  for (const family of families) {
    familyById.set(family.id, family);
    for (const variant of family.variants) {
      manager.register(`${family.id}/${variant.variant}`, variant);
    }
  }

  /** 某族当前配置应生效的变体：变体键缺省/查无时回落首变体（不至于空挂） */
  function desiredFor(family: AssetFamily): FamilyVariant {
    const key = FAMILY_CONFIG_KEYS[family.id];
    if (!key) return family.variants[0];
    const configured = configState.get()[key];
    return family.variants.find((variant) => variant.variant === configured)
      ?? family.variants[0];
  }

  function detach(familyId: AssetFamily['id']): void {
    const current = attached.get(familyId);
    if (current) {
      scene.remove(current.object);
      attached.delete(familyId);
    }
  }

  function attach(familyId: AssetFamily['id'], next: FamilyVariant): void {
    const [x, y, z] = anchors[familyId];
    next.object.position.set(x, y, z);
    scene.add(next.object);
    attached.set(familyId, next);
  }

  /** 按配置状态对齐挂载：差量换挂（只动变化的族），换挂前后触发联动钩子 */
  function apply(): void {
    for (const family of familyById.values()) {
      const next = desiredFor(family);
      const current = attached.get(family.id);
      if (current === next) continue;
      options.onVariantChange?.(family.id, current ?? null, next);
      detach(family.id);
      attach(family.id, next);
    }
  }

  const unsubscribe = configState.subscribe(() => apply());

  return {
    apply,
    dispose(): void {
      unsubscribe();
      for (const familyId of [...attached.keys()]) {
        detach(familyId);
      }
      // 全族变体（含未挂载的）逐一走释放管理器：贴图→材质→几何
      manager.releaseAll();
    },
  };
}
