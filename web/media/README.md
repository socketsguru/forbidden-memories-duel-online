# Imágenes, música y sonidos

Aquí vive todo lo que se ve y se oye. **El nombre del archivo dice qué es**: para reemplazar algo, pon otro archivo con el
mismo nombre, borra el anterior y publica con `npm run deploy`. No hay que tocar código, ni importa si cambia el formato
(imágenes: `svg`, `png`, `webp`, `jpg`; audio: `mp3`, `ogg`, `m4a`, `wav`).

| Carpeta | Qué es | Nombre del archivo | De dónde sale hoy |
| --- | --- | --- | --- |
| `cards/` | Dorso y cartas | `back`, o el número de la carta (`1.jpg` es Blue-eyes White Dragon; están en `data/cards.yaml`) | Las que no están aquí llegan de internet: `data/card-art.csv` |
| `types/` | Logos de los 20 tipos | `Dragon`, `Spellcaster`, `Winged Beast`… | Dibujos propios |
| `stars/` | Estrellas guardianas | `Sun`, `Moon`, `Mercury`… | Dibujos propios |
| `categories/` | Magia, trampa, equipo y ritual | `magic`, `trap`, `equip`, `ritual` | Dibujos propios |
| `terrain/` | Textura del suelo de cada terreno | `normal`, `forest`, `wasteland`, `mountain`, `sogen`, `umi`, `yami` | Fotos de [Poly Haven](https://polyhaven.com/textures), dominio público (CC0) |
| `terrain-relief/` | Relieve de esa misma foto: hacia dónde mira cada punto y qué tan alto está | Igual que `terrain/` | Igual. Las dos salen de `node scripts/build-terrains.mjs <carpeta>` |
| `music/` | Canción de cada momento | El terreno, o `menu`, `victory`, `defeat` | Temas propios: [music/README.md](../../music/README.md) |
| `rivals/` | Retrato de cada rival | El mazo: `dragons` es Kaiba, `yami` es Yugi… (`shared/decks.ts`) | Vacía: los dibuja `web/src/lib/portraits.ts` |
| `sounds/` | Efectos de sonido | El efecto: `strike`, `fusion`, `thunder`… (`EFFECTS` en `web/src/lib/sound.svelte.ts`) | Vacía: los sintetiza ese mismo archivo |

`web/src/lib/media.ts` es el único código que lee estas carpetas.

## Lo que se dibuja con código

| Qué | Dónde |
| --- | --- |
| Montañas, luz, sombras y agua de los terrenos | `web/src/lib/ground/shaders.ts` |
| Árboles, rocas, pasto, cristales y columnas | `web/src/lib/ground/props.ts` |
| Fuego de las cartas y explosiones | `web/src/lib/blaze.ts` |
| Rayos, agujero negro, viento, curación | `web/src/lib/field-fx.ts` |
| Peleas, fusiones y equipos | `web/src/components/Stage.svelte` |
| Espadas de Swords of Revealing Light | `web/src/components/LightSwords.svelte` |

## Fuera de aquí

El icono de la página y la imagen que se ve al compartir el enlace necesitan una dirección fija y están en `web/public/`;
se regeneran con `npm run build:brand`.
