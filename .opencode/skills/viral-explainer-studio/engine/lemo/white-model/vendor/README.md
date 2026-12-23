# Projection-Mapped Model — film engine (vendor)

studio.js makeStudio(W,H,M,canvas,{ssaa}) -> {renderer,scene,camera,post,U,build(shadeOrder,waterTex,zsTex)}; M={size:[w,d],b:[[year,heightM]],p:[[bi,h,rings]],decks:[rings]}. overlay.js makeOverlay(canvas) readout/pin/rangeLine/endCard(text supplied).

Material: real model/scan data with credit.
Credit: Lemo-Opuscar by Lemomo (LemoLab), MIT — see `engine/LEMO-OPUSCAR-MIT.txt`.
Guides (STYLE.md etc.) are CC BY-NC and live only in the user's local library; never copy them here.
Imports: `/shared/lib.js`, `/shared/three-post.js`, bare `three` / `three/addons/...` (import map in film_render).
