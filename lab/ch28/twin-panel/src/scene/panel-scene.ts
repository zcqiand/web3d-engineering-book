/**
 * 面板场景骨架（scene 模块）——N 工位网格布局 + 状态标签数据面。
 *
 * 布局：stationCount 台工位按 GRID_COLS × GRID_ROWS 网格排开，
 * 每工位一件低模代表资产（台体，示意几何即可）+ 一面状态标签数据面
 * （贴图承载状态文字/编号，随状态换图）。工位间距 SPACING 与网格
 * 尺寸联动，包围盒取景按工位分组对象整体计算。
 *
 * 显存预算（估算值；编制方法唯一权威 = 第 24 章表 24-1，直接填用不复算，
 * 各项独立四舍五入取整、整数 MB 零小数；估算与实测分列互不顶替）：
 *
 * | 资产族             | 贴图项 | 几何项 | 合计 |
 * | ------------------ | ------ | ------ | ---- |
 * | 工位台体低模族     | 8      | 1      | 9    |
 * | 状态标签数据面族   | 16     | 2      | 18   |
 * | 地面垫层贴图族     | 5      | 1      | 6    |
 *
 * 全场景合计 33 MB（估算值，整数 MB；贴图项按
 * 宽×高×每像素字节×mipmap 系数×数量，几何项按顶点数×每顶点 32 字节）。
 * 实测读数另行落 records/ 留档，四件套制式（指标名/数值/单位/环境注）。
 */

/** 网格列数：4 列 × 3 行 = 12 台，与数据接入模块缺省 stationCount 一致 */
export const GRID_COLS = 4;
export const GRID_ROWS = 3;
export const STATION_COUNT = GRID_COLS * GRID_ROWS;

/** 工位间距（世界单位）：台体留出通道观感，取景不挤边 */
export const SPACING = 3;

export interface StationSlot {
  /** 工位标识（与 mock-stream.stationIds 同序同名，装配按序号对位） */
  id: string;
  /** 网格行号（0 起） */
  row: number;
  /** 网格列号（0 起） */
  col: number;
  /** 世界坐标 x（以网格中心为原点） */
  x: number;
  /** 世界坐标 z（以网格中心为原点；面板俯视布局，y 留给高度） */
  z: number;
}

/**
 * 纯布局函数：给定工位数，返回网格槽位表（确定性，可被自测直接驱动）。
 * 行优先排布：从左到右、从上到下，序号与状态流快照一一对应。
 */
export function computeStationLayout(stationCount: number = STATION_COUNT): StationSlot[] {
  const slots: StationSlot[] = [];
  for (let i = 0; i < stationCount; i += 1) {
    const row = Math.floor(i / GRID_COLS);
    const col = i % GRID_COLS;
    const x = (col - (GRID_COLS - 1) / 2) * SPACING;
    const z = (row - (GRID_ROWS - 1) / 2) * SPACING;
    slots.push({ id: `st-${String(i + 1).padStart(2, '0')}`, row, col, x, z });
  }
  return slots;
}

import * as THREE from 'three';
import { resolveStatus } from '../ingestion/schema.js';
import { createHighlightLedger } from '../grading/dispose.js';

/** 工位台体的原材质颜色（日常底色；高亮挂载期间由组件句柄接管呈现） */
const STATION_BASE_COLOR = 0x8a9bb0;

export interface PanelSceneBundle {
  /** 全场景根分组（含地面垫层与全部工位） */
  root: THREE.Group;
  /** 工位分组表：key 与槽位 id（亦即状态流快照 id）同名对位 */
  stations: Map<string, THREE.Group>;
  /** 高亮释放登记面（挂载/卸载接线，释放纪律见 dispose.js） */
  ledger: ReturnType<typeof createHighlightLedger>;
}

/**
 * 场景装配：按槽位表逐台建组——低模台体（示意几何，各台独立原材质，
 * 卸载还原时引用可核对）+ 承接网格的地面垫层；分组名与槽位 id 对齐，
 * 供高亮挂载与取景触发按 id 定位。相机接入第 7 章 camera-rig、特效接入
 * 第 21 章 shader-fx，两组件均原样挂载零改动（复用面登记见 README）。
 */
export function buildPanelScene(stationCount: number = STATION_COUNT): PanelSceneBundle {
  const root = new THREE.Group();
  root.name = 'twin-panel';

  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(GRID_COLS * SPACING + 2, 0.2, GRID_ROWS * SPACING + 2),
    new THREE.MeshLambertMaterial({ color: 0x141821 }),
  );
  ground.name = 'ground';
  root.add(ground);

  const stations = new Map<string, THREE.Group>();
  for (const slot of computeStationLayout(stationCount)) {
    const station = new THREE.Group();
    station.name = slot.id;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 1.6, 1.2),
      new THREE.MeshLambertMaterial({ color: STATION_BASE_COLOR }),
    );
    body.name = `${slot.id}:body`;
    body.position.set(slot.x, 0.9, slot.z);
    station.add(body);
    root.add(station);
    stations.set(slot.id, station);
  }

  return { root, stations, ledger: createHighlightLedger() };
}

/**
 * 状态 → 档位着色接线：消费状态映射契约（schema.js）的三元换算结果，
 * 按动作把档位落到各工位的呈现面——none 档卸载高亮（还原原材质），
 * highlight / highlight_focus 档挂载或就地改写 uniform 配置面
 * （档位取值表见 tier-uniforms.ts；泛光档位切换走 postfx.setBloomTier，
 * 由装配侧对后处理链调用，本函数不触链）。
 * 枚举外状态不在此静默处置（契约违例交由上游守门），跳过该工位。
 * 纯状态面接线，零相机联动（取景触发归 interaction 模块）。
 */
export function applyStateTiers(
  bundle: PanelSceneBundle,
  snapshot: Array<{ id: string; state: string }>,
): { mounted: number; released: number } {
  let mounted = 0;
  let released = 0;
  for (const row of snapshot) {
    const resolved = resolveStatus(row.state);
    if (resolved === null) continue;
    const station = bundle.stations.get(row.id);
    if (!station) continue;
    if (resolved.action === 'none') {
      if (bundle.ledger.release(row.id)) released += 1;
    } else if (bundle.ledger.has(row.id)) {
      bundle.ledger.retier(row.id, resolved.tier);
      mounted += 1;
    } else {
      bundle.ledger.mount(row.id, station, resolved.tier);
      mounted += 1;
    }
  }
  return { mounted, released };
}
