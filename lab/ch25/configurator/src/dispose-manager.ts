/**
 * 释放管理器 —— 沿 ch24 dispose 纪律口径直接沿用（ch24 权威句预授权「后续案例章直接沿用」；
 * 口径唯一权威 = lab/ch24/lod-budget/web/src/dispose-manager.ts，本文件为案例章沿用副本，
 * 仅把资产类型从 ch24 的 TierAsset 泛化为本工程的三件套接口，纪律本体零改动）。
 *
 * 资产卸载钩子：几何/材质/贴图三样逐一 dispose，
 * 每样释放前可挂 onBeforeDispose 钩子（审计、计数、级联清理都在钩子上做）。
 */
import * as THREE from 'three';

/** 沿用面资产三件套：几何+材质+贴图（与 ch24 TierAsset 同构） */
export interface DisposableAsset {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  texture: THREE.Texture;
}

/** 释放对象三类：几何/材质/贴图 */
export type DisposalKind = 'geometry' | 'material' | 'texture';

export interface DisposalRecord {
  key: string;
  kind: DisposalKind;
}

export interface DisposeManagerOptions {
  /** 资产卸载钩子：每样释放前触发（kind 顺序=texture→material→geometry） */
  onBeforeDispose?: (key: string, kind: DisposalKind, asset: DisposableAsset) => void;
}

/**
 * 释放管理器：register 登记资产，release 逐一 dispose 并留释放序记录。
 * 释放序固定为 贴图→材质→几何（先拆引用面，再卸数据体）。
 */
export class DisposeManager {
  private readonly assets = new Map<string, DisposableAsset>();

  private readonly log: DisposalRecord[] = [];

  private readonly hook?: DisposeManagerOptions['onBeforeDispose'];

  constructor(options: DisposeManagerOptions = {}) {
    this.hook = options.onBeforeDispose;
  }

  /** 登记资产（同 key 重复登记视为违规，直接抛错暴露时序问题） */
  register(key: string, asset: DisposableAsset): void {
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
