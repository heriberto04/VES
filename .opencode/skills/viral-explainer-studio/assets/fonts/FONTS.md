# Bundled caption fonts

Open-license fonts bundled locally for burned-in captions. They are embedded
into the render page as base64 `@font-face` data URIs at template assembly
(`scripts/caption_fonts.py`), so rendering never loads a web font and works
fully offline. The catalog and style mapping live in
`templates/caption-fonts.json`.

Every file here is a subset build (Basic Latin + Latin-1 Supplement, so
Spanish á é í ó ú ñ ¡ ¿ are covered, plus common punctuation/arrows) produced
with fontTools from the upstream release; variable fonts were instanced to a
single caption weight first. Each font's license ships next to it as
`<name>-LICENSE.txt`.

| Caption font id | Upstream font | File | License | Source |
|---|---|---|---|---|
| `grotesque-bold` | Archivo Black | `ArchivoBlack-Regular.ttf` | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/archivoblack |
| `condensed-poster` | Anton | `Anton-Regular.ttf` | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/anton |
| `serif-editorial` | Playfair Display Bold | `PlayfairDisplay-Bold-subset.ttf` | SIL OFL 1.1 (Reserved Font Name "Playfair Display") | https://github.com/google/fonts/tree/main/ofl/playfairdisplay |
| `typewriter` | Special Elite | `SpecialElite-Regular.ttf` | Apache License 2.0 | https://github.com/google/fonts/tree/main/apache/specialelite |
| `rounded-friendly` | Fredoka SemiBold | `Fredoka-SemiBold-subset.ttf` | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/fredoka |
| `stencil-industrial` | Black Ops One | `BlackOpsOne-Regular.ttf` | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/blackopsone |
| `elegant-script` | Dancing Script Bold | `DancingScript-Bold-subset.ttf` | SIL OFL 1.1 (Reserved Font Name 'Dancing Script') | https://github.com/google/fonts/tree/main/ofl/dancingscript |
| `pixel-retro` | VT323 | `VT323-Regular.ttf` | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/vt323 |
| `handwritten-marker` | Permanent Marker | `PermanentMarker-Regular.ttf` | Apache License 2.0 | https://github.com/google/fonts/tree/main/apache/permanentmarker |
| `clean-minimal` | Inter SemiBold | `Inter-SemiBold-subset.ttf` | SIL OFL 1.1 | https://github.com/google/fonts/tree/main/ofl/inter |

Reserved Font Name note: the Playfair Display and Dancing Script subsets are
modified builds, so per the OFL their internal family names were changed to
"VES Caption Serif" and "VES Caption Script" respectively (see the `family`
field in `templates/caption-fonts.json`). The other fonts declare no Reserved
Font Name and keep their upstream family names.
