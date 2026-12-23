# 3D Map Explainer — film engine (vendor)

terrain.js — minimal own layer (upstream had no separable engine beyond post, identical to /shared/three-post.js): makeTerrain({w,d,height}), makeRoute(terrain, pts), makeMarker(p). Geography injected.

Material: real geographic data (DEM/coastline) with credit.
Credit: Lemo-Opuscar by Lemomo (LemoLab), MIT — see `engine/LEMO-OPUSCAR-MIT.txt`.
Guides (STYLE.md etc.) are CC BY-NC and live only in the user's local library; never copy them here.
Imports: `/shared/lib.js`, `/shared/three-post.js`, bare `three` / `three/addons/...` (import map in film_render).
