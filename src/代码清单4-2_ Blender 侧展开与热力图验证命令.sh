blender.exe --background --python scripts/blender/unwrap_smart.py
blender.exe --background --python scripts/blender/unwrap_manual.py
blender.exe --background assets/uv-smart.blend --python scripts/blender/stretch_heatmap.py -- STRATEGY=smart
blender.exe --background assets/uv-manual.blend --python scripts/blender/stretch_heatmap.py -- STRATEGY=manual