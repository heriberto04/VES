# Auditoría de familias de estilo — 100 estilos

Generado por `scripts/style_families.py` (no editar a mano).
Comedia de barrio es un estilo original de VES. Los otros 99 coinciden con la
categoría real de lemo-opuscar (`category_en`): 0 diferencias.
Lo mal clasificado eran las REGLAS: categorías enteras tratadas
como planas/sin cámara hacían que estilos dimensionales
(teardown, hardcore-info, assembly) se produjeran como
diagramas 2D con placas planas en vez de elementos full 3D.

## Reclasificados en reglas (19)

| Estilo | Categoría opuscar | Familia de reglas | Cámara | Full 3D | Razón |
|---|---|---|---|---|---|
| assembly-line-diagram | Line Diagrams | technical-3d | sí | sí | Factory line in perspective: conveyor, volumetric machines, workers; never flat front elevation. |
| data-physical | Data & Maps | dimensional-diagram | sí | sí | Physicalized data objects in a dimensional set; camera moves over them. |
| desktop-flythrough | Screens & Interfaces | screen-spatial | sí | sí | Flythrough by name; travelling camera. |
| flat-space-explainer | Graphic & Type | cartoon | sí | no | Scale-zoom staging needs camera grammar. |
| hardcore-info | Line Diagrams | technical-3d | sí | sí | Line-art medium over a real sectioned object turning in space; ink rendering, 3D anatomy. |
| hologram-hud | Screens & Interfaces | screen-spatial | sí | no | Hologram floats in space; orbit around it. |
| iso-infographic | Line Diagrams | dimensional-diagram | sí | no | Isometric grid is dimensional staging; reframing/orbit grammar applies. |
| lidar-survey | Instruments & Evidence | instrument-spatial | sí | sí | Point-cloud survey of a space; orbit/dolly. |
| map-explainer | Data & Maps | dimensional-diagram | sí | sí | 3D map explainer by name; terrain camera. |
| microscope | Instruments & Evidence | instrument-spatial | sí | no | Zoom into the specimen is the camera grammar. |
| precise-mechanism | Line Diagrams | technical-3d | sí | sí | Meshing gears at true ratios need orbit/detail camera, not a flat diagram frame. |
| printed-long-take | Print & Printmaking | print-spatial | sí | no | One long take travelling over the print. |
| security-xray | Instruments & Evidence | instrument-spatial | sí | no | Scanner POV; objects pass through the frame. |
| shadow-puppet | Traditional Crafts | crafts-stage | sí | no | Puppet stage with depth; already in a camera category, named for the audit trail. |
| silhouette-rhythm | Graphic & Type | cartoon | sí | no | Staged silhouette performance. |
| stick-explainer | Sketch & Board | cartoon | sí | no | Staged character performance on a board. |
| teardown | Line Diagrams | technical-3d | sí | sí | Upstream demo orbits an exploded product in 3D; parts are volumetric PBR solids, never flat plates. |
| thermal-camera | Instruments & Evidence | instrument-spatial | sí | no | Camera POV over a scene, thermal palette. |
| white-model | Data & Maps | dimensional-diagram | sí | sí | Projection-mapped physical model; orbit grammar. |

## Dimensión antes/después (29 cambian)

Dimensión independiente de familia: un estilo puede estar en
la familia correcta y aun así requerir 3D. Full-3D exige
geometría volumétrica con cámara en perspectiva (Three.js/
WebGL); escena plana en estilo full-3D rebota en validación.

| Estilo | Familia opuscar | Antes | Después | Razón |
|---|---|---|---|---|
| archive-lighttable | Instruments & Evidence | 2d | 2.5d | Mesa de luz con capas y profundidad. |
| assembly-line-diagram | Line Diagrams | 2d | full-3d | Orden de Heriberto: línea en perspectiva, nunca elevación plana. |
| backrooms | Film & Tape | 2d | full-3d | Interior liminal navegable en Three.js. |
| colored-pencil | Painting & Illustration | 2d | 2.5d | Ilustración científica con staging espacial. |
| dark-documentary | Instruments & Evidence | 2d | 2.5d | Escena espacial con profundidad; cámara documental. |
| data-physical | Data & Maps | 2d | full-3d | Objetos de datos físicos en set dimensional Three.js. |
| desktop-flythrough | Screens & Interfaces | 2d | full-3d | Vuelo entre tarjetas en espacio Three.js. |
| flat-space-explainer | Graphic & Type | 2d | 2.5d | Zoom de escala entre planos. |
| game-show | Games | 2d | 2.5d | Set de concurso con profundidad. |
| hardcore-info | Line Diagrams | 2d | full-3d | Objeto seccionado girando en Three.js; tinta sobre volumen. |
| hd-2d | Games | 2d | 2.5d | Planos en capas con profundidad de campo. |
| hologram-hud | Screens & Interfaces | 2d | 2.5d | Holograma flotando con paralaje. |
| iso-infographic | Line Diagrams | 2d | 2.5d | Rejilla isométrica: staging dimensional sin volumen libre. |
| lidar-survey | Instruments & Evidence | 2d | full-3d | Nube de puntos de un espacio; órbita Three.js. |
| map-explainer | Data & Maps | 2d | full-3d | Mapa 3D con terreno y cámara en perspectiva. |
| microscope | Instruments & Evidence | 2d | 2.5d | Zoom al espécimen con profundidad de campo. |
| one-bit-dither | Screens & Interfaces | 2d | 2.5d | Escena espacial dithered con profundidad. |
| paper-lantern | Traditional Crafts | 2d | 2.5d | Caja de luz con capas recortadas en profundidad. |
| pip-simulation | Data & Maps | 2d | full-3d | Simulación de agentes en espacio 3D Three.js. |
| pixel-rpg | Games | 2d | 2.5d | Mapa RPG con staging y cámara. |
| precise-mechanism | Line Diagrams | 2d | full-3d | Engranajes dentados engranando en Three.js. |
| printed-long-take | Print & Printmaking | 2d | 2.5d | Travelling largo sobre la superficie impresa. |
| satellite-briefing | Instruments & Evidence | 2d | 2.5d | Vista orbital/terreno con paralaje. |
| security-xray | Instruments & Evidence | 2d | 2.5d | Objetos volumétricos pasan por el escáner. |
| shadow-puppet | Traditional Crafts | 2d | 2.5d | Escenario de sombras con capas. |
| silhouette-rhythm | Graphic & Type | 2d | 2.5d | Escenario de siluetas con capas. |
| teardown | Line Diagrams | 2d | full-3d | Demo opuscar orbita el producto explotado en Three.js. |
| thermal-camera | Instruments & Evidence | 2d | 2.5d | POV de cámara sobre escena real. |
| white-model | Data & Maps | 2d | full-3d | Modelo físico con proyección; órbita Three.js. |

## Confirmados planos por diseño

- blueprint: Cyanotype drafting sheet, 2D by design.
- circuit-board: Top-down PCB; traces are the drawing.
- instruction-manual: Printed manual illustration on paper.
- pen-plotter: One ink line on graph paper.

## Los 100

| Estilo | Categoría | Familia de reglas | Dimensión | Cámara | Full 3D | Veredicto |
|---|---|---|---|---|---|---|
| archive-lighttable | Instruments & Evidence | Instruments & Evidence | 2.5d | no | no | correcta |
| art-deco | Graphic & Type | Graphic & Type | 2d | no | no | correcta |
| ascii-crt | Film & Tape | Film & Tape | 2d | sí | no | correcta |
| assembly-line-diagram | Line Diagrams | technical-3d | full-3d | sí | sí | reclasificado (reglas) |
| backrooms | Film & Tape | Film & Tape | full-3d | sí | sí | correcta |
| barrio-sitcom | Cartoons | Cartoons | 2d | sí | no | correcta |
| bauhaus-shapes | Graphic & Type | Graphic & Type | 2d | no | no | correcta |
| blueprint | Line Diagrams | Line Diagrams | 2d | no | no | correcta |
| brick-toy | 3D & Miniature | 3D & Miniature | full-3d | sí | sí | correcta |
| briefing-board | Instruments & Evidence | Instruments & Evidence | 2d | no | no | correcta |
| caption-news | Edit & Documentary | Edit & Documentary | 2d | sí | no | correcta |
| cel-anime-80s | Cartoons | Cartoons | 2d | sí | no | correcta |
| chalkboard | Sketch & Board | Sketch & Board | 2d | no | no | correcta |
| circuit-board | Light & Lines | Light & Lines | 2d | no | no | correcta |
| city-symphony | Edit & Documentary | Edit & Documentary | 2d | sí | no | correcta |
| colored-pencil | Painting & Illustration | Painting & Illustration | 2.5d | sí | no | correcta |
| comic-history | Cartoons | Cartoons | 2d | sí | no | correcta |
| countdown | Edit & Documentary | Edit & Documentary | 2d | sí | no | correcta |
| crayon-book | Painting & Illustration | Painting & Illustration | 2d | sí | no | correcta |
| crayon-world | 3D & Miniature | 3D & Miniature | full-3d | sí | sí | correcta |
| dark-documentary | Instruments & Evidence | Instruments & Evidence | 2.5d | no | no | correcta |
| dark-keynote | Screens & Interfaces | Screens & Interfaces | 2d | no | no | correcta |
| data-physical | Data & Maps | dimensional-diagram | full-3d | sí | sí | reclasificado (reglas) |
| dataviz | Data & Maps | Data & Maps | 2d | no | no | correcta |
| desktop-flythrough | Screens & Interfaces | screen-spatial | full-3d | sí | sí | reclasificado (reglas) |
| double-exposure | Film & Tape | Film & Tape | 2d | sí | no | correcta |
| engraving | Print & Printmaking | Print & Printmaking | 2d | no | no | correcta |
| firefly-pointillism | Light & Lines | Light & Lines | 2d | no | no | correcta |
| flat-space-explainer | Graphic & Type | cartoon | 2.5d | sí | no | reclasificado (reglas) |
| flow-field | Light & Lines | Light & Lines | 2d | no | no | correcta |
| game-show | Games | Games | 2.5d | sí | no | correcta |
| gilded-illumination | Traditional Crafts | Traditional Crafts | 2d | sí | no | correcta |
| glass-product | 3D & Miniature | 3D & Miniature | full-3d | sí | sí | correcta |
| halftone-dossier | Print & Printmaking | Print & Printmaking | 2d | no | no | correcta |
| hardcore-info | Line Diagrams | technical-3d | full-3d | sí | sí | reclasificado (reglas) |
| hd-2d | Games | Games | 2.5d | sí | no | correcta |
| hologram-hud | Screens & Interfaces | screen-spatial | 2.5d | sí | no | reclasificado (reglas) |
| impasto | Painting & Illustration | Painting & Illustration | 2d | sí | no | correcta |
| ink-wash | Traditional Crafts | Traditional Crafts | 2d | sí | no | correcta |
| instruction-manual | Line Diagrams | Line Diagrams | 2d | no | no | correcta |
| ipad-sketch | Sketch & Board | Sketch & Board | 2d | no | no | correcta |
| iso-infographic | Line Diagrams | dimensional-diagram | 2.5d | sí | no | reclasificado (reglas) |
| isometric-picture-book | 3D & Miniature | 3D & Miniature | full-3d | sí | sí | correcta |
| kino-montage | Edit & Documentary | Edit & Documentary | 2d | sí | no | correcta |
| lidar-survey | Instruments & Evidence | instrument-spatial | full-3d | sí | sí | reclasificado (reglas) |
| living-screencast | Screens & Interfaces | Screens & Interfaces | 2d | no | no | correcta |
| lowpoly-island | 3D & Miniature | 3D & Miniature | full-3d | sí | sí | correcta |
| manga-panels | Cartoons | Cartoons | 2d | sí | no | correcta |
| map-explainer | Data & Maps | dimensional-diagram | full-3d | sí | sí | reclasificado (reglas) |
| marker-paper | Sketch & Board | Sketch & Board | 2d | no | no | correcta |
| memphis-diorama | 3D & Miniature | 3D & Miniature | full-3d | sí | sí | correcta |
| microgame | Games | Games | 2d | sí | no | correcta |
| microscope | Instruments & Evidence | instrument-spatial | 2.5d | sí | no | reclasificado (reglas) |
| midcentury-toon | Cartoons | Cartoons | 2d | sí | no | correcta |
| neon-tubes | Light & Lines | Light & Lines | 2d | no | no | correcta |
| news-package | Edit & Documentary | Edit & Documentary | 2d | sí | no | correcta |
| newsreel | Edit & Documentary | Edit & Documentary | 2d | sí | no | correcta |
| one-bit-dither | Screens & Interfaces | Screens & Interfaces | 2.5d | no | no | correcta |
| one-line | Sketch & Board | Sketch & Board | 2d | no | no | correcta |
| oscilloscope-math | Light & Lines | Light & Lines | 2d | no | no | correcta |
| paper-lantern | Traditional Crafts | Traditional Crafts | 2.5d | sí | no | correcta |
| paper-popup | 3D & Miniature | 3D & Miniature | full-3d | sí | sí | correcta |
| papercut-red | Traditional Crafts | Traditional Crafts | 2d | sí | no | correcta |
| pen-plotter | Line Diagrams | Line Diagrams | 2d | no | no | correcta |
| pictogram-motion | Graphic & Type | Graphic & Type | 2d | no | no | correcta |
| pip-simulation | Data & Maps | Data & Maps | full-3d | no | sí | correcta |
| pixel-rpg | Games | Games | 2.5d | sí | no | correcta |
| pop-art | Print & Printmaking | Print & Printmaking | 2d | no | no | correcta |
| precise-mechanism | Line Diagrams | technical-3d | full-3d | sí | sí | reclasificado (reglas) |
| printed-long-take | Print & Printmaking | print-spatial | 2.5d | sí | no | reclasificado (reglas) |
| risograph | Print & Printmaking | Print & Printmaking | 2d | no | no | correcta |
| rubber-hose | Cartoons | Cartoons | 2d | sí | no | correcta |
| satellite-briefing | Instruments & Evidence | Instruments & Evidence | 2.5d | no | no | correcta |
| scifi-toon | Cartoons | Cartoons | 2d | sí | no | correcta |
| scratch-film | Film & Tape | Film & Tape | 2d | sí | no | correcta |
| security-xray | Instruments & Evidence | instrument-spatial | 2.5d | sí | no | reclasificado (reglas) |
| shadow-puppet | Traditional Crafts | crafts-stage | 2.5d | sí | no | reclasificado (reglas) |
| silent-film | Film & Tape | Film & Tape | 2d | sí | no | correcta |
| silhouette-rhythm | Graphic & Type | cartoon | 2.5d | sí | no | reclasificado (reglas) |
| silkscreen-poster | Print & Printmaking | Print & Printmaking | 2d | no | no | correcta |
| sketchnote | Sketch & Board | Sketch & Board | 2d | no | no | correcta |
| spreadsheet | Screens & Interfaces | Screens & Interfaces | 2d | no | no | correcta |
| spy-titles | Graphic & Type | Graphic & Type | 2d | no | no | correcta |
| stained-glass | Traditional Crafts | Traditional Crafts | 2d | sí | no | correcta |
| stick-explainer | Sketch & Board | cartoon | 2d | sí | no | reclasificado (reglas) |
| swiss-motion | Graphic & Type | Graphic & Type | 2d | no | no | correcta |
| teardown | Line Diagrams | technical-3d | full-3d | sí | sí | reclasificado (reglas) |
| telestrator | Edit & Documentary | Edit & Documentary | 2d | sí | no | correcta |
| text-flash-cuts | Graphic & Type | Graphic & Type | 2d | no | no | correcta |
| thermal-camera | Instruments & Evidence | instrument-spatial | 2.5d | sí | no | reclasificado (reglas) |
| tilt-shift | 3D & Miniature | 3D & Miniature | full-3d | sí | sí | correcta |
| transit-map | Data & Maps | Data & Maps | 2d | no | no | correcta |
| ukiyoe | Traditional Crafts | Traditional Crafts | 2d | sí | no | correcta |
| urban-sketch | Painting & Illustration | Painting & Illustration | 2d | sí | no | correcta |
| vintage-collage | Print & Printmaking | Print & Printmaking | 2d | no | no | correcta |
| visual-investigation | Edit & Documentary | Edit & Documentary | 2d | sí | no | correcta |
| watercolor | Painting & Illustration | Painting & Illustration | 2d | sí | no | correcta |
| white-model | Data & Maps | dimensional-diagram | full-3d | sí | sí | reclasificado (reglas) |
| whiteboard | Sketch & Board | Sketch & Board | 2d | no | no | correcta |
| woodcut | Print & Printmaking | Print & Printmaking | 2d | no | no | correcta |
