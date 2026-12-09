import * as THREE from 'three';

// 程序化贴图组生成（零外部资产）：一个木纹高度场函数同时驱动四张贴图，保证四张
// 图在视觉上属于同一材质。贴图组四槽位（基色 / 金属度-粗糙度 / 法线 / AO）与
// 色彩空间的对应关系沿第 4 章的分设规则回指：基色图=sRGB（颜色贴图，声明感知
// 空间），其余三张=Linear（数据贴图，NoColorSpace，跳过解码）——两侧设定咬合，
// 错位即发灰过亮的结论在第 4 章已讲过，这里只消费规则。

/** 木纹高度场：条带沿 x 方向铺开、随 y 流动，叠加高频细纹；取值域 0-1，峰=凸起处 */
function woodHeight(x: number, y: number): number {
  const bands = Math.sin((y * 6 + 0.35 * Math.sin(x * Math.PI * 4)) * Math.PI * 2);
  const grain = Math.sin(x * Math.PI * 2 * 40) * 0.08;
  return THREE.MathUtils.clamp(0.5 + bands * 0.35 + grain, 0, 1);
}

/** 基色图：木纹双色沿高度场插值，CanvasTexture 走 sRGB 档（颜色贴图的唯一合法解释） */
function makeBaseColor(): THREE.CanvasTexture {
  const N = 256;
  const canvas = document.createElement('canvas');
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  // 亮/暗两档木色：暗档落在高度场低谷（沟槽），亮档在峰（板面）——基色与几何起伏同源
  const light = [217, 160, 102], dark = [128, 84, 48];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const h = woodHeight(x / N, y / N);
    const c = light.map((v, i) => Math.round(v * h + dark[i] * (1 - h)));
    img.data.set([...c, 255], (y * N + x) * 4);
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false; // 与 DataTexture（缺省 flipY=false）取齐，四张贴图的高度场同向对齐
  tex.colorSpace = THREE.SRGBColorSpace; // 唯一一张 sRGB：解释错位会复现 ch4 的发灰故障
  return tex;
}

/** 数据贴图通用收尾：DataTexture 缺省是 NearestFilter 且不生成 mipmap，须手动改成
 *  线性过滤 + mipmap，否则放大锯齿、缩小闪烁；尺寸取 128（2 的幂）保证 mipmap 合法 */
function finishDataTexture(data: Uint8Array, N: number): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, N, N);
  tex.colorSpace = THREE.NoColorSpace; // 数据贴图按 Linear 档消费，绝不可声明成 sRGB
  tex.generateMipmaps = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 金属度-粗糙度数据贴图（G 通道承载粗糙度）：three 的 roughnessMap 读 .g 通道，
 * 与 glTF 的 ORM 约定一致——R 留给 AO、G 粗糙度、B 金属度。本材质金属度恒为 0，
 * 常量 0 与「不接金属度槽」等价，但 B 通道仍写 0，让这张图本身就是一张合法的
 * 金属度-粗糙度贴图（后续章把它接进金属度槽时无需改数据）。
 */
function makeMetalRough(): THREE.DataTexture {
  const N = 128;
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // 沟槽（高度低）更粗糙：0.45-0.75 的取值区间落在木材真实手感范围内
    const rough = 0.45 + 0.3 * (1 - woodHeight(x / N, y / N));
    const v = Math.round(rough * 255);
    data.set([255, v, 0, 255], (y * N + x) * 4);
  }
  return finishDataTexture(data, N);
}

/** 法线图：对同一高度场做中心差分求梯度，映射成切线空间法线并编码到 RGB。
 *  与顶点 normal 属性（ch3 的逐顶点几何属性）的关系：法线贴图在顶点法线的基底上
 *  做逐像素扰动，是同一物理量在贴图路径上的存在，两路数据不混写 */
function makeNormal(): THREE.DataTexture {
  const N = 128;
  const data = new Uint8Array(N * N * 4);
  const strength = 2.0; // 扰动幅度：过小看不出起伏，过大出现破面感，2.0 为目检校准值
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = woodHeight((x + 1) / N, y / N) - woodHeight((x - 1) / N, y / N);
    const dy = woodHeight(x / N, (y + 1) / N) - woodHeight(x / N, (y - 1) / N);
    const n = new THREE.Vector3(-strength * dx, -strength * dy, 1).normalize();
    const px = Math.round((n.x * 0.5 + 0.5) * 255);
    const py = Math.round((n.y * 0.5 + 0.5) * 255);
    const pz = Math.round((n.z * 0.5 + 0.5) * 255);
    data.set([px, py, pz, 255], (y * N + x) * 4);
  }
  return finishDataTexture(data, N);
}

/** AO 近似图：沟槽处环境光被遮挡、变暗——直接用高度场反推遮蔽量（低处暗、高处亮）。
 *  three 的 aoMap 读 .r 通道，与 glTF 的 ORM 约定一致；这只是一种程序化近似手段，
 *  AO 本身的产生方式不在本章展开（属后续章的工序话题） */
function makeAoApprox(): THREE.DataTexture {
  const N = 128;
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const ao = 0.55 + 0.45 * woodHeight(x / N, y / N);
    const v = Math.round(ao * 255);
    data.set([v, v, v, 255], (y * N + x) * 4);
  }
  return finishDataTexture(data, N);
}

/** 贴图组四槽位：槽位名与材质上的接入口一一对应（C021 成员枚举的工程面） */
export interface WoodTextureGroup {
  readonly baseColor: THREE.CanvasTexture;
  readonly metalRough: THREE.DataTexture;
  readonly normal: THREE.DataTexture;
  readonly ao: THREE.DataTexture;
}

export function makeWoodTextureGroup(): WoodTextureGroup {
  return { baseColor: makeBaseColor(), metalRough: makeMetalRough(), normal: makeNormal(), ao: makeAoApprox() };
}
