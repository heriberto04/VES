# Data Physicalization — film engine (vendor)

stacks.js — buildStacks(scene, renderer, {labels, series:[{name,material:'alu'|'acrylic',values}], unitPerSheet, brassEvery}) -> {update(u), stacks, topY}. Adapted from demo set.js; demo data/timeline/HDR/textures removed, data injected.

Material: sourced data series (real films); synthetic must be labelled.
Credit: Lemo-Opuscar by Lemomo (LemoLab), MIT — see `engine/LEMO-OPUSCAR-MIT.txt`.
Guides (STYLE.md etc.) are CC BY-NC and live only in the user's local library; never copy them here.
Imports: `/shared/lib.js`, `/shared/three-post.js`, bare `three` / `three/addons/...` (import map in film_render).
