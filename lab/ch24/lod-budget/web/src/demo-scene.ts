/**
 * 演示场景 —— 同一资产三档精度同机位对照，相机距离可推拉。
 * 距离来源（按 ?mode= 分派，供截图与读数臂抓取）：
 *   mode=auto    自动推拉（正弦往返，覆盖三档全程）
 *   mode=manual  滚轮推拉（初始距离 40）
 *   ?dist=N      固定距离（配合截图定机位）
 * 策略=低模先行：首帧即渲染 low 档，精细档按需就绪后原地换几何/贴图，
 * 等待期旧档持续在屏（禁白屏），切换零跳变。
 */
import * as THREE from 'three';
import { LodController, DEFAULT_THRESHOLDS, type LodTier } from './lod-controller.ts';
import { TierLoader } from './async-loader.ts';
import { DisposeManager } from './dispose-manager.ts';
import { createTierAsset, type TierAsset } from './asset-family.ts';

export type DemoMode = 'auto' | 'manual';

export interface DemoBindings {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  statue: THREE.Mesh;
  controller: LodController;
  loader: TierLoader;
  manager: DisposeManager;
  /** 当前生效档位（已换装完成的档） */
  readonly activeTier: LodTier;
  /** 请求档位（控制器判定档；与 activeTier 的差即等待期窗口） */
  readonly requestedTier: LodTier;
  /** 当前相机距离 */
  readonly distance: number;
}

/** 相机推拉范围：8（近）到 110（远），覆盖 high→mid→low 全程 */
export const DIST_MIN = 8;
export const DIST_MAX = 110;

/** 原地换装：同网格换几何与材质引用，位置/缩放不动（切换零跳变的物理基础） */
function applyAsset(mesh: THREE.Mesh, asset: TierAsset): void {
  mesh.geometry = asset.geometry;
  mesh.material = asset.material;
}

/** 演示装配：控制器判定 → 加载器按需拉取 → 就绪后原地换装，返回每帧驱动绑定面 */
export function setupDemo(): DemoBindings {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101623);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300);
  camera.position.set(0, 4, 40);
  camera.lookAt(0, 1.2, 0);

  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(240, 0.2, 240),
    new THREE.MeshStandardMaterial({ color: 0x2a3550 }),
  );
  ground.position.y = -0.1;
  scene.add(ground);

  scene.add(new THREE.AmbientLight(0xffffff, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(10, 18, 8);
  scene.add(key);

  const requested = { tier: 'low' as LodTier };
  const active = { tier: 'low' as LodTier };

  const manager = new DisposeManager({
    onBeforeDispose: (key, kind) => {
      // 资产卸载钩子：释放序留痕面（贴图→材质→几何），自测断言经同一钩子口径
      void key;
      void kind;
    },
  });
  const loader = new TierLoader({
    build: (tier) => createTierAsset(tier),
    disposeManager: manager,
  });

  /** 换装调度：已就绪直接换；未就绪发起按需拉取（触发时机=档位变化即距离进阈值） */
  const schedule = (tier: LodTier): void => {
    requested.tier = tier;
    if (loader.isReady(tier)) {
      const asset = loader.get(tier);
      if (asset) {
        applyAsset(statue, asset);
        active.tier = asset.tier;
      }
      return;
    }
    void loader.request(tier).then((asset) => {
      applyAsset(statue, asset);
      active.tier = asset.tier;
    });
  };

  // 低模先行：首帧即 low 档在屏，禁白屏
  const start = createTierAsset('low');
  const statue = new THREE.Mesh(start.geometry, start.material);
  statue.position.y = 1.2;
  scene.add(statue);

  const controller = new LodController({
    thresholds: DEFAULT_THRESHOLDS,
    // 回调送 (from, to)：换装目标=to（目标档拉取换装）；首例实测发现原胶水误用 from 致
    // 高/中档截图显示的是来源档资产（arm2 实测臂修正，四模块本体不动）
    onTierChange: (_from, to) => schedule(to),
  });
  schedule('low');

  return {
    scene,
    camera,
    statue,
    controller,
    loader,
    manager,
    get activeTier() {
      return active.tier;
    },
    get requestedTier() {
      return requested.tier;
    },
    get distance() {
      return camera.position.z;
    },
  };
}

/** auto 模式距离函数：确定性正弦往返（时间毫秒→距离），全程覆盖三档 */
export function autoDistance(elapsedMs: number): number {
  const phase = (Math.sin((elapsedMs / 1000) * 0.35) + 1) / 2;
  return DIST_MIN + phase * (DIST_MAX - DIST_MIN);
}
