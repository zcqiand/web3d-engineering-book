/**
 * dispose 释放管理器 —— 资产卸载钩子：几何/材质/贴图三样逐一 dispose，
 * 每样释放前可挂 onBeforeDispose 钩子（审计、计数、级联清理都在钩子上做）。
 * 泄漏对照入口：releaseWithoutManager 提供不走管理器的卸载路径（只解引用不 dispose），
 * 该路径下 GPU 侧计数不回落，供泄漏对照实验复现（实测归浏览器侧）。
 */
import * as THREE from 'three';
import type { TierAsset } from './asset-family.ts';

/** 释放对象三类：几何/材质/贴图 */
export type DisposalKind = 'geometry' | 'material' | 'texture';

export interface DisposalRecord {
  key: string;
  kind: DisposalKind;
}

export interface DisposeManagerOptions {
  /** 资产卸载钩子：每样释放前触发（kind 顺序=texture→material→geometry） */
  onBeforeDispose?: (key: string, kind: DisposalKind, asset: TierAsset) => void;
}

/**
 * 释放管理器：register 登记资产，release 逐一 dispose 并留释放序记录。
 * 释放序固定为 贴图→材质→几何（先拆引用面，再卸数据体）。
 */
export class DisposeManager {
  private readonly assets = new Map<string, TierAsset>();

  private readonly log: DisposalRecord[] = [];

  private readonly hook?: DisposeManagerOptions['onBeforeDispose'];

  constructor(options: DisposeManagerOptions = {}) {
    this.hook = options.onBeforeDispose;
  }

  /** 登记资产（同 key 重复登记视为违规，直接抛错暴露时序问题） */
  register(key: string, asset: TierAsset): void {
    if (this.assets.has(key)) {
      throw new Error(`dispose-manager: key already registered: ${key}`);
    }
    this.assets.set(key, asset);
  }

  /** 释放登记中的资产：三样逐一 dispose，返回释放序记录 */
  release(key: string): DisposalRecord[] {
    const asset = this.assets.get(key);
    if (!asset) return [];
    this.assets.delete(key);
    const kinds: DisposalKind[] = ['texture', 'material', 'geometry'];
    const released: DisposalRecord[] = [];
    for (const kind of kinds) {
      if (this.hook) this.hook(key, kind, asset);
      if (kind === 'texture') asset.texture.dispose();
      if (kind === 'material') asset.material.dispose();
      if (kind === 'geometry') asset.geometry.dispose();
      const record: DisposalRecord = { key, kind };
      this.log.push(record);
      released.push(record);
    }
    return released;
  }

  /** 全部释放（按登记序逐一走 release） */
  releaseAll(): DisposalRecord[] {
    const records: DisposalRecord[] = [];
    for (const key of [...this.assets.keys()]) {
      records.push(...this.release(key));
    }
    return records;
  }

  get releaseLog(): readonly DisposalRecord[] {
    return this.log;
  }

  get size(): number {
    return this.assets.size;
  }
}

/**
 * 泄漏对照路径：不走管理器的卸载——只把引用从场景摘除并解引用，
 * 不调用任何 dispose。GPU 侧几何/贴图计数不会回落，即泄漏可复现入口。
 * 注意：这是有意保留的反面路径，仅用于泄漏对照实验，正文与演示不得推荐。
 */
export function releaseWithoutManager(scene: THREE.Scene, mesh: THREE.Mesh): void {
  scene.remove(mesh);
  mesh.geometry = new THREE.BufferGeometry();
  mesh.material = new THREE.MeshBasicMaterial();
}
