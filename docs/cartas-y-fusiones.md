---
title: Cartas y fusiones
description: De dónde salen los datos de las cartas y cómo se decide una unión.
---

El juego tiene las 722 cartas del original. Usa **todas las fusiones del Forbidden Memories de PS1 (25 131) más las 25 que agregó el Mod 15**: 25 156 en total.

## Los datos

| Archivo en `data/` | Contenido |
|---|---|
| `cards.yaml` | Las 722 cartas: número, nombre, tipo, ataque, defensa y estrellas |
| `vanilla-fusions.json` | Las 25 131 fusiones del original |
| `mod15-overrides.json` | Las 25 fusiones que agregó el Mod 15 |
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

## Qué cambia el Mod 15

El Mod 15 no es otra tabla: es la del juego original con unas fusiones agregadas y otras quitadas.

:::caution[Aquí se revelan fusiones]
Si prefieres descubrirlas jugando, no sigas leyendo.
:::

### Las 25 que agregó

Todas funcionan en el juego y ninguna existe en el original. El 31 de diciembre de 2026 se confirmaron una por una en [TEA Online](https://www.basededatostea.xyz/extend), con la versión Mod 15 elegida.

| Cartas | Sale | ATK/DEF |
|---|---|---|
| Blue-eyes White Dragon + Elegant Egotist | Blue-eyes Ultimate Dragon | 4500/3800 |
| Great Moth + Cocoon of Evolution | Perfectly Ultimate Great Moth | 3500/3000 |
| Red-eyes B. Dragon + Dark-piercing Light | Blue-eyes White Dragon | 3000/2500 |
| Elegant Egotist + Queen of Autumn Leaves | Cosmo Queen | 2900/2450 |
| Elegant Egotist + B. Dragon Jungle King | Tri-horned Dragon | 2850/2350 |
| Elegant Egotist + Ryu-kishin Powered | Zera The Mant | 2800/2300 |
| Judge Man + Millennium Golem | Sengenjin | 2750/2500 |
| Tainted Wisdom + Ancient Brain | Skull Knight | 2650/2250 |
| Larvae Moth + Cocoon of Evolution | Great Moth | 2600/2500 |
| Raigeki + Millennium Golem | Sanga of the Thunder | 2600/2200 |
| Umi + Millennium Golem | Suijin | 2500/2400 |
| Hercules Beetle + Cocoon of Evolution | Javelin Beetle | 2450/2550 |
| Yami + Millennium Golem | Kazejin | 2400/2200 |
| Giga-tech Wolf + Cannon Soldier | Labyrinth Tank | 2400/2400 |
| Crass Clown + Dream Clown | Bickuribox | 2300/2000 |
| Winged Dragon #1 + Fairy Dragon | Kaiser Dragon | 2300/2000 |
| Two-headed King Rex + Crawling Dragon #2 | Bracchio-raidus | 2200/2000 |
| Queen's Double + Hibikime | Empress Judge | 2100/1700 |
| Niwatori + Blue-winged Crown | Punished Eagle | 2100/1800 |
| Mystic Lamp + Hyosube | Roaring Ocean Snake | 2100/1800 |
| Bottom Dweller + Tongyo | Deepsea Shark | 1900/1600 |
| Temple of Skulls + Takuhee | Skullbird | 1900/1700 |
| Beautiful Headhuntress + Sonic Maid | Warrior of Tradition | 1900/1700 |
| Guardian of the Labyrinth + Protector of the Throne | Giltia the D. Knight | 1850/1500 |
| Labyrinth Wall + Shadow Ghoul | Wall Shadow | 1600/3000 |

### Las que quitó

El juego las conserva, porque vienen del original. Estas cinco aparecen en TEA Online en la versión Original y no en la Mod 15:

| Cartas | En el original sale |
|---|---|
| Catapult Turtle + Takuhee | Turtle Bird |
| Beast Fangs + Beast Fangs | Eatgaboon |
| Beast Fangs + Elegant Egotist | War-lion Ritual |
| Beast Fangs + Megamorph | Bear Trap |
| Cursebreaker + Megamorph | Reverse Trap |

### Lo que no se sabe

Si el Mod 15 tiene algún otro cambio. Se compararon completas las listas de 12 de las 722 cartas: no falta ninguna fusión del mod, y las únicas diferencias son las cinco de arriba. La tabla entera no está publicada; solo se obtiene de una copia propia del disco. El método está en `research/mod15-fusions-and-rules.md`.
