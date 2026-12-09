# ① 位姿重建（自写脚本调用 pycolmap API，CPU 即可）
pip install pycolmap
python - <<'EOF'
import pycolmap

ex = pycolmap.FeatureExtractionOptions()
ex.use_gpu = False  # pip 轮 CPU-only，显式关闭避免歧义
pycolmap.extract_features(
    database_path="database.db", image_path="images_2",
    camera_mode=pycolmap.CameraMode.AUTO,
    extraction_options=ex, device=pycolmap.Device.cpu,
)
mo = pycolmap.FeatureMatchingOptions()
mo.use_gpu = False
po = pycolmap.SequentialPairingOptions()
po.overlap = 10
po.quadratic_overlap = True
pycolmap.match_sequential("database.db", matching_options=mo,
                          pairing_options=po, device=pycolmap.Device.cpu)
opts = pycolmap.IncrementalPipelineOptions()
reconstructions = pycolmap.incremental_mapping(
    database_path="database.db", image_path="images_2",
    output_path="sparse", options=opts)
EOF

# ② 3DGS 训练（gsplat 官方示例训练脚本；本章取 7000 步，
#    训练参数以该示例自带的配置项为准）
python simple_trainer.py default --data-dir <场景目录> --data-factor 1
# 产物：bonsai_7k.ply，约 301MB，1,215,607 个 splat

# ③ Web 端查看（随书仓 splat 查看器工程）
cd code/web3d-engineering-book/lab/ch17/splat-viewer
npm install
npm run dev
# 浏览器打开终端提示的本地地址，并以 ?asset=assets/splats/bonsai_7k.ply 指定资产