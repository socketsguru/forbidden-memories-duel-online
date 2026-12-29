# Música

Cada momento del juego tiene su archivo en `web/public/music/`:

| Archivo | Cuándo suena |
| --- | --- |
| `menu.mp3` | Inicio y sala de espera |
| `normal.mp3` | Duelo sin terreno |
| `forest.mp3`, `wasteland.mp3`, `mountain.mp3`, `sogen.mp3`, `umi.mp3`, `yami.mp3` | Duelo en ese terreno |
| `victory.mp3`, `defeat.mp3` | Al terminar el duelo |

**Para cambiar una canción**, reemplaza su archivo por otro con el mismo nombre y publica. Si tiene otro formato
(`.m4a`, `.ogg`…), escribe su nombre en `web/src/lib/music.ts`. El volumen general también está ahí.

**Para cambiar las notas** de los temas originales, edita `music/scores.mjs` y corre `npm run build:music` (o
`npm run build:music -- yami` para uno solo). Ojo: vuelve a crear los `.mp3` y pisa los que hayas reemplazado.
