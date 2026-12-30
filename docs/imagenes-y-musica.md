---
title: Imágenes y música
description: Dónde está cada imagen, canción y sonido, y cómo reemplazarlos por los originales.
---

Todo está en `web/media/`. Para cambiar algo:

1. Pon tu archivo en su carpeta **con el mismo nombre** que el actual.
2. Borra el anterior.
3. Corre `npm test`, que avisa si falta alguno, y publica.

No importa si cambia el formato: imágenes `svg`, `png`, `webp` o `jpg`; audio `mp3`, `ogg`, `m4a` o `wav`.

| Carpeta | Qué es | Nombre del archivo |
|---|---|---|
| `cards/` | Dorso y cartas | `back`, o el número de la carta |
| `types/` | Logos de los 20 tipos | `Dragon`, `Spellcaster`… |
| `stars/` | Estrellas guardianas | `Sun`, `Moon`… |
| `categories/` | Magia, trampa, equipo y ritual | `magic`, `trap`, `equip`, `ritual` |
| `terrain/` | Textura de cada suelo | `normal`, `forest`, `umi`… |
| `music/` | Canción de cada momento | El terreno, o `menu`, `victory`, `defeat` |
| `rivals/` | Retrato de cada rival | El mazo: `dragons` es Kaiba |
| `sounds/` | Efectos de sonido | `strike`, `fusion`, `thunder`… |

## Lo que hoy se genera con código

`rivals/` y `sounds/` están vacías a propósito: los retratos se dibujan en `web/src/lib/portraits.ts` y los sonidos se sintetizan en `web/src/lib/sound.svelte.ts`. Si pones un archivo, gana el archivo.

El fuego, los rayos, las peleas y el relieve de los terrenos son código y no se reemplazan con archivos. `web/media/README.md` dice dónde está cada uno.

## De dónde sale lo actual

| Qué | Origen |
|---|---|
| Cartas | Escaneos de YGOPRODeck, que llegan por `/art/`. 16 que solo existen en el PS1 están en `cards/` |
| Logos, estrellas y retratos | Dibujos propios, hechos para este juego |
| Música | Temas propios, con instrumentos de MuseScore_General (licencia MIT) |

## Con el permiso de Konami

Reemplaza primero `cards/back`, `types/`, `stars/` y `music/`, que son lo que más se nota. Las cartas pueden entrar de una en una: un archivo en `cards/` siempre gana sobre el de internet.

Mientras no llegue el permiso, el proyecto no incluye música ni sprites sacados del disco.
