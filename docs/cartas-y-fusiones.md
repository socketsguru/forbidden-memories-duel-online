---
title: Cartas y fusiones
description: De dónde salen los datos de las cartas y cómo se decide una unión.
---

El juego tiene las 722 cartas del original. Los datos vienen del Forbidden Memories de PS1, con 25 fusiones del Mod 15 encima.

## Los datos

| Archivo en `data/` | Contenido |
|---|---|
| `cards.yaml` | Las 722 cartas: número, nombre, tipo, ataque, defensa y estrellas |
| `vanilla-fusions.json` | Las 25 131 fusiones del original |
| `mod15-overrides.json` | Las 25 fusiones del Mod 15 |
| `vanilla-equips.json` | Qué equipo le queda a qué monstruo |
| `vanilla-rituals.json` | Los 24 rituales |
| `guardian-stars.json` | Qué estrella le gana a cuál |
| `card-art.csv` | De qué dirección sale la imagen de cada carta |

Después de editarlos corre `npm run compile-data`, que los convierte en `shared/generated/`. No edites esa carpeta a mano.

## Cómo se decide una unión

Las cartas se unen de dos en dos, en el orden en que se eligieron (`shared/combination.ts`):

1. **¿Hay fusión?** Sale el monstruo nuevo, y pierde los equipos que traía.
2. **¿Una es equipo y le queda al monstruo?** Suma 500, o 1000 con Megamorph.
3. **Si no combinan,** entre un monstruo y una magia se queda el monstruo; en cualquier otro caso se queda la segunda carta.

El resultado se une con la siguiente carta, y así hasta terminar.

El juego nunca anuncia qué va a salir. Descubrirlo es parte de la diversión.

## Cartas con efecto propio

Los efectos de magias y trampas están en `executeSpellEffect`, en `worker/src/engine/rules.ts`. Las cantidades de daño, curación y los límites de cada trampa están en `shared/catalog.ts`.

## La tabla completa del Mod 15

No existe publicada. Las 25 que hay se comprobaron una por una; las fuentes y el método están en `research/mod15-fusions-and-rules.md`. Para tenerlas todas hay que extraerlas de una copia propia del disco.
