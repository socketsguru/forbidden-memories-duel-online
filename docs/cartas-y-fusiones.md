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

Las trampas esperan boca abajo y se activan solas. Se gasta una sola copia por jugada que cumpla la condición.

| Trampa | Cuándo se activa | Resultado |
|---|---|---|
| Reverse Trap | El rival equipa a un monstruo | Cada equipo nuevo que queda en ese monstruo resta lo que iba a sumar. Los equipos de turnos anteriores se conservan. |
| Reverse Trap | El rival lanza Spellbinding Circle o Shadow Spell contra tus monstruos | La penalización se convierte en un aumento para todos los afectados. |
| Goblin Fan | El rival usa magia de daño directo | El daño lo recibe quien lanzó la magia. |
| Bad Reaction to Simochi | El rival usa magia de curación | Pierde la cantidad impresa en la carta, incluso si ya tenía 8000 puntos de vida. |
| Fake Trap | Llega un ataque que ninguna trampa destructiva ha detenido | Se descubre y se consume. El ataque continúa. |

Si el rival juega Curse of Dragon (2000/1500) con dos Megamorph a la vez en terreno normal, Reverse Trap resta 2000 de ATK y DEF y el resultado es **0/0**. Si activa dos equipos colocados por separado, cada activación cuenta como una jugada. Una fusión que sustituye al monstruo descarta sus equipos. El terreno y la estrella guardiana se calculan aparte.

Las otras seis trampas destruyen al atacante. Primero se revisa su ATK con terreno, equipos y penalizaciones, antes del duelo de estrellas. Se usa la trampa colocada con el límite más bajo que alcance ese ATK. House of Adhesive Tape cubre hasta 500, Eatgaboon hasta 1000, Bear Trap hasta 1500, Invisible Wire hasta 2000 y Acid Trap Hole hasta 3000. Widespread Ruin cubre cualquier ataque.

En `worker/src/engine/rules.ts`, `executeSpellEffect` resuelve las magias, `playCombination` procesa los equipos y `attack` consulta las trampas al atacar. Las cantidades de daño, curación y los límites están en `shared/catalog.ts`.

## La tabla completa del Mod 15

No existe publicada. Las 25 que hay se comprobaron una por una; las fuentes y el método están en `research/mod15-fusions-and-rules.md`. Para tenerlas todas hay que extraerlas de una copia propia del disco.
