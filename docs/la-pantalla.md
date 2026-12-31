---
title: La pantalla
description: Cómo está armada la interfaz del duelo y dónde se toca cada cosa.
---

| Quiero cambiar… | Archivo en `web/src/` |
|---|---|
| El inicio: mazos y modos | `components/Lobby.svelte` |
| La fila de rivales vencidos | `components/RivalStrip.svelte`, `lib/rivals.svelte.ts` |
| El duelo: tablero, mano, reloj, teclas | `components/DuelArena.svelte` |
| Las peleas, fusiones y equipos | `components/Stage.svelte` |
| La carta de la mano, con ataque y defensa grandes | `components/CardFace.svelte` |
| La carta en grande con su detalle | `components/CardSheet.svelte` |
| La escena de Exodia | `components/Exodia.svelte`; sus tiempos, en `playExodia` de `lib/director.svelte.ts` |
| Los puntos de vida | `components/LpMeter.svelte` |
| El final del duelo | `components/EndScreen.svelte` |
| Cualquier texto | `lib/i18n/es.ts` |

## La mano y el tablero

Mientras eliges cartas solo hay dos vistas, y la variable `atTable` dice cuál:

- **La mano en grande**, con el tablero desenfocado detrás. Es la normal, y elegir varias cartas no te saca de ella.
- **El tablero al frente**, para estudiarlo o señalar una zona.

Tocar el tablero lleva al tablero; tocar las cartas, o el tablero otra vez, regresa a la mano.

## En celular

Nunca hay dos filas de lo mismo: la mano es un abanico, los mazos un carrusel y los rivales una tira que se desliza. En el inicio se desplaza la página entera, y por eso jalar hacia abajo la recarga; durante un duelo eso está apagado.

## Los efectos

`lib/field-fx.ts` dibuja los de las magias sobre el tablero. El fuego y el agujero negro están en `lib/blaze.ts`, pintados por la tarjeta gráfica: el agujero sigue cada rayo de luz mientras la gravedad lo dobla, como en *Interstellar*, y de ahí sale el aro que lo rodea.

## El teclado

En `DuelArena.svelte`, `spots` es la lista de todo lo que se puede tocar en ese momento, y `KEYS` dice qué hace cada tecla. Las teclas llaman a las mismas funciones que el ratón, así que no hay reglas repetidas.

## El terreno en 3D

`components/Ground.svelte` dibuja el suelo con WebGL2, sin bibliotecas. Copia la inclinación del tablero de CSS, y por eso las cartas y el suelo giran juntos.

- `lib/ground/shaders.ts`: relieve, colores, agua, luz y sombras.
- `lib/ground/props.ts`: árboles, rocas, pasto, cristales y columnas.
- `lib/ground/renderer.ts`: los dibuja.

El color sale de una fotografía real. Su relieve mueve el suelo de verdad, y por eso cada grieta y cada piedra tiene sombra. No usa un motor como Unity o Godot: el navegador alcanza, y cada duelo solo descarga su terreno, menos de 1 MB.

El relieve más alto se concentra en el centro y a los lados para que se lean las cartas. Cuando un monstruo avanza, el terreno reacciona en el punto al que llega. En el mar se forma una onda, en la pradera se inclina el pasto y en Yami se iluminan las grietas.

Las nubes y el polvo se actualizan con menos frecuencia que las olas. El movimiento ambiental se pausa al ampliar la mano o mostrar una escena de combate. Si el sistema pide reducir el movimiento, el suelo se queda quieto. Sin WebGL2 se ve la textura plana.

## Traducir

Los textos están en `lib/i18n/es.ts`. Para agregar un idioma, copia ese archivo, tradúcelo y regístralo en `lib/i18n/catalogs.ts`: el juego elige según el navegador. Los nombres de las cartas se quedan en inglés.
