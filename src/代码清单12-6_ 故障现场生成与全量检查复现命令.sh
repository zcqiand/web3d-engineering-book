cd code/web3d-engineering-book/lab/ch12/scene-lab
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python blender/build_fault_assets.py -- --fault=multi
cd ../../../..
python asset-pipeline-scripts/asset-check/asset_check.py web3d-engineering-book/lab/ch12/scene-lab/public/assets --report web3d-engineering-book/lab/ch12/scene-lab/_work/check-report.json