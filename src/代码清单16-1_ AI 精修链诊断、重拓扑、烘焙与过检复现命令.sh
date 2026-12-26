pip install trimesh
cd code
python web3d-engineering-book/lab/ch16/ai-refinery/blender/diagnose.py
python web3d-engineering-book/lab/ch16/ai-refinery/blender/clean_high.py
blender --background --factory-startup --python web3d-engineering-book/lab/ch16/ai-refinery/blender/voxel_topo.py
blender --background --factory-startup --python web3d-engineering-book/lab/ch16/ai-refinery/blender/bake.py
python code/w3d-asset-pipeline/asset-check/asset_check.py web3d-engineering-book/lab/ch16/ai-refinery/assets/refined/robot-tier-a-refined.glb --report web3d-engineering-book/lab/ch16/ai-refinery/assets/check-report.json
cd web3d-engineering-book/lab/ch16/ai-refinery/web
npm install
npx tsc --noEmit
npx vite --port 5258 --strictPort