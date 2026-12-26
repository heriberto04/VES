"""Style families: single source of truth for medium/camera rules.

Audit 2026-12-24 (Heriberto: "creo que es posible que algunos estilos
estan en las familias que no son las indicadas"): the catalog category
of all 99 styles matches upstream lemo-opuscar ``category_en``
exactly (0 mismatches, test-enforced against film-engines.json). The
misclassification was in the RULES: whole categories were treated as
flat/no-camera, so Line Diagrams styles whose real medium is
dimensional (teardown = orbiting exploded product, hardcore-info =
sectioned object turning in space, assembly = factory line in
perspective) were briefed and validated as 2D diagrams — which is how
flat plates with drawings shipped instead of full 3D elements.

So: ``category`` stays the opuscar catalog family (never renamed);
``rule_family`` is what brief/validation/camera must obey. Overrides
below carry the reason. ``docs/style-family-audit.md`` is generated
from this module; regenerate with
``python style_families.py --write-audit docs/style-family-audit.md``.
"""
import json
from pathlib import Path

TEMPLATES = Path(__file__).resolve().parent.parent / 'templates'

# Categories whose default grammar includes a film camera.
CAMERA_CATEGORIES = {
    'Cartoons', '3D & Miniature', 'Edit & Documentary', 'Film & Tape',
    'Games', 'Painting & Illustration', 'Traditional Crafts',
}
# Categories whose default grammar has no camera (sheet/screen/data).
EXEMPT_CATEGORIES = {
    'Line Diagrams', 'Data & Maps', 'Screens & Interfaces',
    'Light & Lines', 'Print & Printmaking', 'Graphic & Type',
    'Instruments & Evidence', 'Sketch & Board',
}

# slug -> (rule_family, camera, true3d, reason)
# Only styles whose RULES differ from their catalog category default.
OVERRIDES = {
    # --- technical 3D misruled as flat line diagram (the watch bug) ---
    'teardown': ('technical-3d', True, True,
                 'Upstream demo orbits an exploded product in 3D; '
                 'parts are volumetric PBR solids, never flat plates.'),
    'hardcore-info': ('technical-3d', True, True,
                      'Line-art medium over a real sectioned object '
                      'turning in space; ink rendering, 3D anatomy.'),
    'assembly-line-diagram': ('technical-3d', True, True,
                              'Factory line in perspective: conveyor, '
                              'volumetric machines, workers; never '
                              'flat front elevation.'),
    'precise-mechanism': ('technical-3d', True, False,
                          'Meshing gears at true ratios need orbit/'
                          'detail camera, not a flat diagram frame.'),
    'iso-infographic': ('dimensional-diagram', True, False,
                        'Isometric grid is dimensional staging; '
                        'reframing/orbit grammar applies.'),
    # --- dimensional styles inside exempt categories ---
    'data-physical': ('dimensional-diagram', True, False,
                      'Physicalized data objects in a dimensional '
                      'set; camera moves over them.'),
    'white-model': ('dimensional-diagram', True, False,
                    'Projection-mapped physical model; orbit grammar.'),
    'map-explainer': ('dimensional-diagram', True, False,
                      '3D map explainer by name; terrain camera.'),
    'lidar-survey': ('instrument-spatial', True, False,
                     'Point-cloud survey of a space; orbit/dolly.'),
    'microscope': ('instrument-spatial', True, False,
                   'Zoom into the specimen is the camera grammar.'),
    'thermal-camera': ('instrument-spatial', True, False,
                       'Camera POV over a scene, thermal palette.'),
    'security-xray': ('instrument-spatial', True, False,
                      'Scanner POV; objects pass through the frame.'),
    'hologram-hud': ('screen-spatial', True, False,
                     'Hologram floats in space; orbit around it.'),
    'desktop-flythrough': ('screen-spatial', True, False,
                           'Flythrough by name; travelling camera.'),
    'stick-explainer': ('cartoon', True, False,
                        'Staged character performance on a board.'),
    'flat-space-explainer': ('cartoon', True, False,
                             'Scale-zoom staging needs camera grammar.'),
    'silhouette-rhythm': ('cartoon', True, False,
                          'Staged silhouette performance.'),
    'printed-long-take': ('print-spatial', True, False,
                          'One long take travelling over the print.'),
    'shadow-puppet': ('crafts-stage', True, False,
                      'Puppet stage with depth; already in a camera '
                      'category, named for the audit trail.'),
}

# Dimension audit (2026-12-24, Heriberto: "quizas hayan algunos
# estilos que si pertenescan a una familia pero requieran 3D en ves
# de 2D"): dimension is independent of family. Marked from the real
# opuscar medium/demo (upstream demos using Three.js/WebGL with
# perspective/orbit, dimensional staging, or a sheet/screen medium).
# 'full-3d' styles must render volumetric geometry with a
# perspective camera (Three.js/WebGL in Film scenes; true3d.js
# adapters for teardown/hardcore/assembly) and flat scenes bounce.
# '2.5d' = layered/parallax/isometric staging, camera grammar but
# no volumetric subject required. '2d' = sheet/screen/print medium.
DIMENSION_OVERRIDES = {
    'teardown': ('full-3d', 'Demo opuscar orbita el producto explotado en Three.js.'),
    'hardcore-info': ('full-3d', 'Objeto seccionado girando en Three.js; tinta sobre volumen.'),
    'assembly-line-diagram': ('full-3d', 'Orden de Heriberto: línea en perspectiva, nunca elevación plana.'),
    'precise-mechanism': ('full-3d', 'Engranajes dentados engranando en Three.js.'),
    'iso-infographic': ('2.5d', 'Rejilla isométrica: staging dimensional sin volumen libre.'),
    'data-physical': ('full-3d', 'Objetos de datos físicos en set dimensional Three.js.'),
    'white-model': ('full-3d', 'Modelo físico con proyección; órbita Three.js.'),
    'map-explainer': ('full-3d', 'Mapa 3D con terreno y cámara en perspectiva.'),
    'pip-simulation': ('full-3d', 'Simulación de agentes en espacio 3D Three.js.'),
    'lidar-survey': ('full-3d', 'Nube de puntos de un espacio; órbita Three.js.'),
    'dark-documentary': ('2.5d', 'Escena espacial con profundidad; cámara documental.'),
    'microscope': ('2.5d', 'Zoom al espécimen con profundidad de campo.'),
    'thermal-camera': ('2.5d', 'POV de cámara sobre escena real.'),
    'security-xray': ('2.5d', 'Objetos volumétricos pasan por el escáner.'),
    'satellite-briefing': ('2.5d', 'Vista orbital/terreno con paralaje.'),
    'archive-lighttable': ('2.5d', 'Mesa de luz con capas y profundidad.'),
    'backrooms': ('full-3d', 'Interior liminal navegable en Three.js.'),
    'desktop-flythrough': ('full-3d', 'Vuelo entre tarjetas en espacio Three.js.'),
    'hologram-hud': ('2.5d', 'Holograma flotando con paralaje.'),
    'one-bit-dither': ('2.5d', 'Escena espacial dithered con profundidad.'),
    'hd-2d': ('2.5d', 'Planos en capas con profundidad de campo.'),
    'pixel-rpg': ('2.5d', 'Mapa RPG con staging y cámara.'),
    'game-show': ('2.5d', 'Set de concurso con profundidad.'),
    'colored-pencil': ('2.5d', 'Ilustración científica con staging espacial.'),
    'paper-lantern': ('2.5d', 'Caja de luz con capas recortadas en profundidad.'),
    'shadow-puppet': ('2.5d', 'Escenario de sombras con capas.'),
    'printed-long-take': ('2.5d', 'Travelling largo sobre la superficie impresa.'),
    'flat-space-explainer': ('2.5d', 'Zoom de escala entre planos.'),
    'silhouette-rhythm': ('2.5d', 'Escenario de siluetas con capas.'),
    'stick-explainer': ('2d', 'Personaje dibujado en pizarra; cámara de encuadre.'),
}
DIMENSION_BY_CATEGORY = {
    '3D & Miniature': 'full-3d',
}


def dimension_before(slug, category):
    """Dimension the old category rules implied."""
    if category == '3D & Miniature':
        return 'full-3d'
    return '2d'


def dimension_of(slug, category):
    if slug in DIMENSION_OVERRIDES:
        return DIMENSION_OVERRIDES[slug]
    dim = DIMENSION_BY_CATEGORY.get(category, '2d')
    return dim, ('Set dimensional con cámara en perspectiva.'
                 if dim == 'full-3d' else
                 'Medio de hoja/pantalla/impresión; 2D correcto.')


# Explicitly correct as flat/sheet/top-down (named so nobody
# "fixes" them into 3D by mistake).
CONFIRMED_FLAT = {
    'blueprint': 'Cyanotype drafting sheet, 2D by design.',
    'instruction-manual': 'Printed manual illustration on paper.',
    'pen-plotter': 'One ink line on graph paper.',
    'circuit-board': 'Top-down PCB; traces are the drawing.',
}


def catalog():
    data = json.loads(
        (TEMPLATES / 'lemo-catalog.json').read_text(encoding='utf-8'))
    return data


def slug_of(style):
    return str(style or '').replace('lemo:', '').strip()


def family(style):
    """Rule family record for a style slug or lemo: id."""
    slug = slug_of(style)
    entry = catalog().get(slug)
    if entry is None:
        return None
    category = entry.get('category')
    if slug in OVERRIDES:
        rule_family, camera, true3d, reason = OVERRIDES[slug]
        verdict = 'reclasificado (reglas)'
    else:
        rule_family = category
        camera = category in CAMERA_CATEGORIES
        true3d = category == '3D & Miniature'
        reason = CONFIRMED_FLAT.get(
            slug, 'Categoría opuscar y reglas coinciden.')
        verdict = 'correcta'
    dimension, dimension_reason = dimension_of(slug, category)
    return {
        'slug': slug, 'label': entry.get('label', slug),
        'category': category, 'ruleFamily': rule_family,
        'camera': camera,
        'true3d': true3d or dimension == 'full-3d',
        'dimensionBefore': dimension_before(slug, category),
        'dimension': dimension,
        'dimensionReason': dimension_reason,
        'verdict': verdict, 'reason': reason,
    }


def all_families():
    return [family(slug) for slug in sorted(catalog())]


def needs_camera(style):
    record = family(style)
    return bool(record and record['camera'])


def is_true3d(style):
    record = family(style)
    return bool(record and record['true3d'])


def dimension(style):
    record = family(style)
    return record['dimension'] if record else None


def render_audit():
    rows = all_families()
    changed = [r for r in rows if r['verdict'] != 'correcta']
    lines = [
        '# Auditoría de familias de estilo — 99 estilos',
        '',
        'Generado por `scripts/style_families.py` (no editar a mano).',
        'La categoría de catálogo de los 99 estilos coincide con la',
        'categoría real de lemo-opuscar (`category_en`): 0 diferencias.',
        'Lo mal clasificado eran las REGLAS: categorías enteras tratadas',
        'como planas/sin cámara hacían que estilos dimensionales',
        '(teardown, hardcore-info, assembly) se produjeran como',
        'diagramas 2D con placas planas en vez de elementos full 3D.',
        '',
        f"## Reclasificados en reglas ({len(changed)})",
        '',
        '| Estilo | Categoría opuscar | Familia de reglas | Cámara | '
        'Full 3D | Razón |',
        '|---|---|---|---|---|---|',
    ]
    for r in changed:
        lines.append(
            f"| {r['slug']} | {r['category']} | {r['ruleFamily']} | "
            f"{'sí' if r['camera'] else 'no'} | "
            f"{'sí' if r['true3d'] else 'no'} | {r['reason']} |")
    dim_changed = [r for r in rows
                   if r['dimension'] != r['dimensionBefore']]
    lines += [
        '',
        f"## Dimensión antes/después ({len(dim_changed)} cambian)",
        '',
        'Dimensión independiente de familia: un estilo puede estar en',
        'la familia correcta y aun así requerir 3D. Full-3D exige',
        'geometría volumétrica con cámara en perspectiva (Three.js/',
        'WebGL); escena plana en estilo full-3D rebota en validación.',
        '',
        '| Estilo | Familia opuscar | Antes | Después | Razón |',
        '|---|---|---|---|---|',
    ]
    for r in dim_changed:
        lines.append(
            f"| {r['slug']} | {r['category']} | {r['dimensionBefore']} "
            f"| {r['dimension']} | {r['dimensionReason']} |")
    lines += [
        '',
        '## Confirmados planos por diseño',
        '',
    ]
    for slug, reason in sorted(CONFIRMED_FLAT.items()):
        lines.append(f'- {slug}: {reason}')
    lines += [
        '',
        '## Los 99',
        '',
        '| Estilo | Categoría opuscar | Familia de reglas | Dimensión | '
        'Cámara | Full 3D | Veredicto |',
        '|---|---|---|---|---|---|---|',
    ]
    for r in rows:
        lines.append(
            f"| {r['slug']} | {r['category']} | {r['ruleFamily']} | "
            f"{r['dimension']} | {'sí' if r['camera'] else 'no'} | "
            f"{'sí' if r['true3d'] else 'no'} | {r['verdict']} |")
    lines.append('')
    return '\n'.join(lines)


def main(argv=None):
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--write-audit', metavar='PATH')
    args = parser.parse_args(argv)
    if args.write_audit:
        Path(args.write_audit).write_text(render_audit(), encoding='utf-8')
        print(f'wrote {args.write_audit}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
