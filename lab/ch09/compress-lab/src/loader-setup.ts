// 解码模块配置完整链：GLTFLoader 之外再挂三件解码器，各管一种压缩扩展。
// 解码器文件一律取 three 仓自带的 examples/jsm/libs 同仓路径（已由
// setup-decoders.mjs 复制到 public/decoders/），版本随 three@0.187.0 走，
// 不另行拉取独立版本的解码器——解码器与编码器版本错位是加载失败的经典来源。
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface LoaderChain {
  loader: GLTFLoader;
  dracoLoader: DRACOLoader;
  ktx2Loader: KTX2Loader;
}

/**
 * 组装带完整解码能力的加载器。
 * 三个解码器无条件全部挂载：本页五种变体共用同一个加载链，
 * 文件用不用某种压缩是文件自己的事，加载端按需取用即可——
 * 这正是「兼容面」的观察点：缺了哪件解码器，对应压缩的文件就加载不出来。
 *
 * @param renderer KTX2 转码要用 GPU 能力探测（WebGL2 + 压缩纹理格式支持），
 *                 必须传入渲染器实例做 detectSupport
 */
export function createLoaderChain(renderer: THREE.WebGLRenderer): LoaderChain {
  // Draco：只装解码 wasm（public/decoders/draco/gltf/ 是 three 仓的解码器目录，
  // 不含编码器——加载端永远不需要编码器）
  const dracoLoader = new DRACOLoader().setDecoderPath('/decoders/draco/gltf/');

  // KTX2：Basis Universal 转码器，加载时把 ETC1S 压缩的贴图转码成
  // 当前 GPU 支持的硬件压缩格式（detectSupport 逐项探测）
  const ktx2Loader = new KTX2Loader()
    .setTranscoderPath('/decoders/basis/')
    .detectSupport(renderer);

  // meshopt：纯 wasm 解码器，直接挂到 GLTFLoader 上
  const loader = new GLTFLoader()
    .setDRACOLoader(dracoLoader)
    .setKTX2Loader(ktx2Loader)
    .setMeshoptDecoder(MeshoptDecoder);

  return { loader, dracoLoader, ktx2Loader };
}
