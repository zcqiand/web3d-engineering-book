pip install cadquery trimesh
cd code/web3d-engineering-book/lab/ch14/cadquery-parts/cadquery
python build_variants.py
cp ../assets/glb/*.glb ../web/public/assets/glb/
cd ../web
npm install
npx vite --port 5256 --strictPort