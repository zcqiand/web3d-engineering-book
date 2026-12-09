cd code/web3d-engineering-book/lab/ch11/check-demo
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python blender/make_samples.py -- --out assets
cd ../../../..
python asset-pipeline-scripts/asset-check/asset_check.py web3d-engineering-book/lab/ch11/check-demo/assets --report web3d-engineering-book/lab/ch11/check-demo/report-sample.json