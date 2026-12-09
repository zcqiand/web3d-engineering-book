npx gltf-transform draco  输入.glb 输出.glb                 # Draco 几何压缩
npx gltf-transform meshopt 输入.glb 输出.glb                # meshopt 几何+缓冲压缩
npx gltf-transform etc1s  输入.glb 输出.glb                 # KTX2（ETC1S 档，经 Basis Universal 转码）
# 组合：先 KTX2 后 Draco（CLI 读入 Draco 文件会把几何解码还原，顺序反了会冲掉几何压缩）
npx gltf-transform etc1s 输入.glb 中间.glb && npx gltf-transform draco 中间.glb 输出.glb