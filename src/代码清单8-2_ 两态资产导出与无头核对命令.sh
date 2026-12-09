blender.exe --background --python blender/build_alignment_assets.py
python check_alignment.py public/assets/alignment-wrong.glb --check
python check_alignment.py public/assets/alignment-fixed.glb --check