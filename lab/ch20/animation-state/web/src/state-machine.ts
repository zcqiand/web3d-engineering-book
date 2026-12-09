import * as THREE from 'three';

/**
 * AnimationMixer 状态机播放组件
 *
 * 复用边界与依赖口径：
 * - 依赖 three（本书锁定的 three 基线，见工程 package.json 的实装版本字段），
 *   仅依赖 AnimationMixer / AnimationClip / AnimationAction 公开 API，
 *   不触碰 WebGLRenderer，Node 环境可直接运行（自测即借此实现）。
 * - 适用面：任何挂载了 AnimationClip 的 glTF 角色资产——glTFLoader 加载出的
 *   scene 与 animations 数组接进来即可用（register + switchTo 两条语句起步）。
 * - 不做的事：不加载资产（加载方交给 glTFLoader）、不做状态图编排（条件转移、
 *   并行层留给上层）、不管理渲染循环（调用方每帧喂 update(deltaSeconds)）。
 * - 语义约定：同一时刻只有一个「当前态」；切换即过渡混合（cross-fade），
 *   旧态权重线性降为零、新态线性升至一，过渡结束旧态停播回收。
 */

/** 过渡混合的可配置项 */
export interface StateMachineOptions {
  /** 默认过渡时长（秒）。switchTo 不显式给时长时生效；默认 0.3 秒 */
  defaultTransition?: number;
  /** 未知状态名时是否抛错。默认 true；上层做安全 UI 时可关掉改为静默忽略 */
  throwOnUnknownState?: boolean;
}

/** 一次过渡混合的运行中记录：起点态、目标态、已流逝时长、总时长 */
interface PendingTransition {
  from: string;
  to: string;
  elapsed: number;
  duration: number;
}

export class AnimationStateMachine {
  /** 混合器挂在哪个根对象上（glTF 场景或任意 Object3D） */
  readonly root: THREE.Object3D;

  private mixer: THREE.AnimationMixer;
  /** 状态名 → 动作。注册表即状态机的全部状态集 */
  private states = new Map<string, THREE.AnimationAction>();
  private currentState: string | null = null;
  private pending: PendingTransition | null = null;
  private defaultTransition: number;
  private throwOnUnknownState: boolean;

  constructor(root: THREE.Object3D, options: StateMachineOptions = {}) {
    this.root = root;
    this.mixer = new THREE.AnimationMixer(root);
    this.defaultTransition = options.defaultTransition ?? 0.3;
    this.throwOnUnknownState = options.throwOnUnknownState ?? true;
  }

  // ---------- 状态注册 ----------

  /**
   * 注册一个状态。同名重复注册会抛错——状态集应当在初始化阶段一次定好，
   * 运行期改动状态集属于上层职责，组件不背这个复杂度。
   */
  register(name: string, clip: THREE.AnimationClip): this {
    if (this.states.has(name)) {
      throw new Error(`AnimationStateMachine: 状态「${name}」已注册`);
    }
    const action = this.mixer.clipAction(clip);
    // 每个状态独立一行，避免跨状态共享权重缓存带来的隐式串扰
    action.setLoop(THREE.LoopRepeat, Infinity);
    this.states.set(name, action);
    return this;
  }

  /** 批量注册：与 glTFLoader 的 animations 数组对位使用最顺手 */
  registerAll(namesAndClips: Array<[string, THREE.AnimationClip]>): this {
    for (const [name, clip] of namesAndClips) this.register(name, clip);
    return this;
  }

  has(name: string): boolean {
    return this.states.has(name);
  }

  /** 已注册状态名列表（按注册顺序） */
  get stateNames(): string[] {
    return [...this.states.keys()];
  }

  // ---------- 查询 ----------

  /** 当前状态名；从未切换过返回 null */
  get current(): string | null {
    return this.currentState;
  }

  /** 是否处于过渡混合中 */
  get isTransitioning(): boolean {
    return this.pending !== null;
  }

  /** 当前过渡信息（无过渡返回 null）。上层 UI 可用它画混合进度条 */
  get transition(): { from: string; to: string; progress: number } | null {
    if (!this.pending) return null;
    return {
      from: this.pending.from,
      to: this.pending.to,
      progress: Math.min(this.pending.elapsed / this.pending.duration, 1),
    };
  }

  /** 读某状态的实时权重。过渡混合期间两态权重交叉即由此读出 */
  getWeight(name: string): number {
    const action = this.states.get(name);
    if (!action) throw new Error(`AnimationStateMachine: 状态「${name}」未注册`);
    return action.getEffectiveWeight();
  }

  // ---------- 切换触发 ----------

  /**
   * 切到目标状态。
   * - 首次进入（无当前态）或 duration<=0：硬切，立即单态播放。
   * - 否则：过渡混合，旧态权重降零、新态升一，时长由 duration 或默认值定。
   * - 重复切到当前态是空操作（幂等），上层按钮乱点不会打断过渡。
   */
  switchTo(name: string, duration = this.defaultTransition): this {
    const target = this.states.get(name);
    if (!target) {
      if (this.throwOnUnknownState) {
        throw new Error(`AnimationStateMachine: 未注册状态「${name}」`);
      }
      return this;
    }
    if (name === this.currentState) return this; // 幂等

    // 过渡中有新指令：立刻结算旧过渡（硬停起点态），再开新过渡
    if (this.pending) this.finalizeTransition();

    if (this.currentState === null || duration <= 0) {
      if (this.currentState !== null) {
        this.states.get(this.currentState)!.stop();
      }
      target.reset().setEffectiveWeight(1).play();
      this.currentState = name;
      this.pending = null;
      return this;
    }

    const prev = this.states.get(this.currentState)!;
    // reset 后基础权重为 1，fadeIn 的插值器在过渡时长内把最终权重从 0 拉到 1；
    // 此处禁再 setEffectiveWeight(0)——插值与基础权重相乘，压零即永远零
    target.reset().play();
    prev.crossFadeTo(target, duration, false);
    this.pending = { from: this.currentState, to: name, elapsed: 0, duration };
    this.currentState = name;
    return this;
  }

  // ---------- 帧驱动 ----------

  /**
   * 每帧调用。deltaSeconds 用真实帧间隔（clock.getDelta()），
   * 过渡混合的进度推进也在这里结算——组件不自带时钟。
   */
  update(deltaSeconds: number): this {
    this.mixer.update(deltaSeconds);
    if (this.pending) {
      this.pending.elapsed += deltaSeconds;
      if (this.pending.elapsed >= this.pending.duration) {
        this.finalizeTransition();
      }
    }
    return this;
  }

  /** 停掉全部动作并回到「无当前态」。场景销毁或重载资产时用 */
  stopAll(): this {
    this.pending = null;
    for (const action of this.states.values()) action.stop();
    this.currentState = null;
    return this;
  }

  /** 释放混合器持有的内部缓存，随场景一起销毁 */
  dispose(): void {
    this.stopAll();
    this.mixer.uncacheRoot(this.root);
  }

  /** 过渡到期收尾：起点态停播回收，权重回到单态满值 */
  private finalizeTransition(): void {
    if (!this.pending) return;
    const from = this.states.get(this.pending.from);
    if (from) from.stop();
    const to = this.states.get(this.pending.to);
    if (to) to.setEffectiveWeight(1);
    this.pending = null;
  }
}
