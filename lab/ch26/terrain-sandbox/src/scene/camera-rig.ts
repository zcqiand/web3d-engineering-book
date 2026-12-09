// 复用自 lab/ch07/camera-rig/src/camera-rig.ts（第 7 章相机组件：双相机+包围盒自动取景，逐字节摘录；仅 import 补 .ts 扩展名以适配 node 直跑）
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { setupControls, type ControlsTuning } from './controls-setup.ts';

// 本组件按「可复用」设计：只管相机与取景，不含任何场景内容——
// 第 25 章与第 28 章的案例将原样引用本文件，参数化接口与场景解耦即为此处埋的口子。
export type ProjectionMode = 'perspective' | 'ortho';

export interface CameraRigOptions {
  /** 视场角（度）。60 = 前六章模板沿用的遗产参数，本章正式立词（透视与正交投影的对照落点） */
  fov: number;
  /** 近裁剪面距离。0.1 = 模板遗产参数（视锥与裁剪面的解释落点） */
  near: number;
  /** 远裁剪面距离。100 = 模板遗产参数 */
  far: number;
  /** 视口宽高比，resize 时经 handleResize 刷新 */
  aspect: number;
}

// 取景留白系数：按包围盒最大维度刚好装满视口会顶到屏幕边缘，
// 留 25% 呼吸空间，物体轮廓不贴边、观感不至于憋闷
const FRAME_MARGIN = 1.25;

// 方向兜底值：相机正好压在目标点上时视线方向退化成零向量，无法退距离；
// 取一个斜上方向的定值，首帧自动取景或极端操作下取景仍有合理机位
const FALLBACK_DIRECTION = new THREE.Vector3(1, 0.7, 1).normalize();

export class CameraRig {
  /** 透视相机（主相机）：所有取景计算以它为基准 */
  readonly perspective: THREE.PerspectiveCamera;
  /** 正交相机：切换时按透视参数换算视口，两相机同轴同尺寸 */
  readonly ortho: THREE.OrthographicCamera;
  /** 视口交互件：阻尼配置在 controls-setup.ts，组件只持有实例 */
  readonly controls: OrbitControls;

  private mode: ProjectionMode = 'perspective';
  // 正交视口半高缓存：由「透视 fov + 取景距离」换算而来（见 syncOrthoFromPerspective），
  // resize 只按宽高比重算左右边，半高保持换算值，切投影才不会跳尺寸
  private orthoHalfHeight = 1;

  constructor(
    domElement: HTMLElement,
    options: CameraRigOptions,
    tuning?: ControlsTuning,
  ) {
    this.perspective = new THREE.PerspectiveCamera(
      options.fov,
      options.aspect,
      options.near,
      options.far,
    );
    // near/far 与透视相机取同值不是巧合：两者的裁剪面都按「到相机平面的距离」计量，
    // 相机位置不动时直接沿用同一对数值，裁剪深度区间在切换前后完全一致
    this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, options.near, options.far);
    // 初始视口先给个无害的 1×1，真正的尺寸在首次切正交时按透视参数换算覆写
    this.controls = setupControls(this.perspective, domElement, tuning);
  }

  /** 当前生效相机：render 的入参永远从这取，不自行判断模式 */
  get activeCamera(): THREE.Camera {
    return this.mode === 'ortho' ? this.ortho : this.perspective;
  }

  get projection(): ProjectionMode {
    return this.mode;
  }

  /**
   * 透视/正交无跳变切换。核心换算：距目标 d 处、视场角 fov 的透视相机，
   * 在目标平面上的可见高度 = 2·d·tan(fov/2)——把这个值定为正交视口高度，
   * 两台相机在同一位置看向同一目标时画面取景完全一致，切换瞬间零跳变。
   */
  switchProjection(): ProjectionMode {
    if (this.mode === 'perspective') {
      this.syncOrthoFromPerspective();
      this.ortho.position.copy(this.perspective.position);
      // up 是相机姿态参数（机顶朝向），保持与透视相机一致才能同机位同滚转——
      // 沿 ch2 右手系约定做本章内的方向陈述，默认竖直向上
      this.ortho.up.copy(this.perspective.up);
      this.ortho.lookAt(this.controls.target);
      this.controls.object = this.ortho;
      this.mode = 'ortho';
    } else {
      // OrbitControls 对正交相机的缩放改的是 zoom、对透视相机改的是机位距离，
      // 切回透视时把 zoom 折算回距离，否则滚轮缩放过的画面会突然弹回原尺寸
      const offset = this.ortho.position.clone().sub(this.controls.target);
      const distance = offset.length() / this.ortho.zoom;
      this.perspective.position
        .copy(this.controls.target)
        .addScaledVector(offset.normalize(), distance);
      this.perspective.lookAt(this.controls.target);
      this.ortho.zoom = 1;
      this.ortho.updateProjectionMatrix();
      this.controls.object = this.perspective;
      this.mode = 'perspective';
    }
    return this.mode;
  }

  /**
   * 包围盒自动取景实现：输入任意 Object3D，
   * 算法约定 = 读包围盒（Box3.setFromObject 得中心与尺寸）→
   * 按最大维度与 fov 反算相机距离 → 相机与 OrbitControls target 同步落位。
   */
  frameObject(object: THREE.Object3D): void {
    // 父链变换先刷新到最新再读包围盒：刚改过结构或姿态时，
    // 跳过这步会拿到上一帧的矩阵级联结果，框到旧位置上
    object.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return; // 没有可见几何的对象无框可取，静默跳过
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // 取最大维度参与反算：立体对象只保证装下最长边，其余两维必然更短
    const maxDim = Math.max(size.x, size.y, size.z);
    // tan(fov/2) 把「半张角」换算成「装下半尺寸所需的距离」，这是取景算法的几何核心
    const distance =
      (maxDim / 2 / Math.tan(THREE.MathUtils.degToRad(this.perspective.fov) / 2)) *
      FRAME_MARGIN;
    // 沿当前视线方向后退到目标距离：保留用户此刻的观察角度，
    // 一键取景只修正「远近与对中」，不擅自换机位
    const direction = this.activeCamera.position
      .clone()
      .sub(this.controls.target);
    if (direction.lengthSq() < 1e-10) direction.copy(FALLBACK_DIRECTION);
    direction.normalize();

    this.controls.target.copy(center);
    this.perspective.position.copy(center).addScaledVector(direction, distance);
    this.perspective.lookAt(center);
    // 双相机保持同轴同尺寸：无论当前哪个在生效，切换与再取景都不跳
    this.syncOrthoFromPerspective();
    this.ortho.position.copy(this.perspective.position);
    this.ortho.lookAt(center);
    this.controls.update();
  }

  /** 窗口尺寸变化：两台相机同步刷宽高比，只对透视相机写 aspect、正交相机重算左右边 */
  handleResize(aspect: number): void {
    this.perspective.aspect = aspect;
    this.perspective.updateProjectionMatrix();
    const halfWidth = this.orthoHalfHeight * aspect;
    this.ortho.left = -halfWidth;
    this.ortho.right = halfWidth;
    this.ortho.updateProjectionMatrix();
  }

  /** 每帧调用：阻尼收敛依赖 update() 的逐帧推进，漏调则惯性永远滑不到头 */
  update(): void {
    this.controls.update();
  }

  /** 由透视 fov + 当前距离换算正交视口（无跳变切换的换算出口） */
  private syncOrthoFromPerspective(): void {
    const distance = this.perspective.position.distanceTo(this.controls.target);
    this.orthoHalfHeight =
      distance * Math.tan(THREE.MathUtils.degToRad(this.perspective.fov) / 2);
    const halfWidth = this.orthoHalfHeight * this.perspective.aspect;
    this.ortho.left = -halfWidth;
    this.ortho.right = halfWidth;
    this.ortho.top = this.orthoHalfHeight;
    this.ortho.bottom = -this.orthoHalfHeight;
    this.ortho.updateProjectionMatrix();
  }
}
