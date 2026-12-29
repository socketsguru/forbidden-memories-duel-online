# Música

Cada momento del juego tiene su archivo en `web/public/music/`:

| Archivo | Cuándo suena | Carácter |
| --- | --- | --- |
| `menu.mp3` | Inicio y sala de espera | Templo: corno inglés y arpa sobre una nota fija |
| `normal.mp3` | Duelo sin terreno | Chelos a la carrera, tambores de guerra y trompas |
| `forest.mp3` | Forest | Danza en seis tiempos: flauta, arpa y pájaros |
| `wasteland.mp3` | Wasteland | Siete tiempos, congas, guitarra y oboe del desierto |
| `mountain.mp3` | Mountain | Himno lento de trompas, timbales y coro |
| `sogen.mp3` | Sogen | Cabalgata alegre de trompeta y guitarra |
| `umi.mp3` | Umi | Vals del mar, sin tambores: flauta, arpa, celesta y olas |
| `yami.mp3` | Yami | Órgano, coro grave, campana y un latido |
| `victory.mp3`, `defeat.mp3` | Al terminar el duelo | Marcha de orquesta; chelo y piano |

**Para cambiar una canción**, reemplaza su archivo por otro con el mismo nombre y publica. Si tiene otro formato
(`.m4a`, `.ogg`…), escribe su nombre en `web/src/lib/music.ts`. El volumen general también está ahí.

**Para cambiar las notas** de los temas originales, edita `music/scores.mjs` y corre `npm run build:music` (o
`npm run build:music -- yami` para uno solo). Ojo: vuelve a crear los `.mp3` y pisa los que hayas reemplazado.
Necesita una Mac con `ffmpeg`, las herramientas de Xcode y las grabaciones de los instrumentos, que pesan 206 MB y no
están en git:

```sh
curl -L -o music/soundfont/MuseScore_General.sf2 https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/MuseScore_General.sf2
```

Las grabaciones son de MuseScore_General, con licencia MIT. Sus créditos están en `music/soundfont/LICENSE.md` y se
publican con la música en `web/public/music/LICENSE.txt`; no los borres mientras uses estos temas.
