---
title: Mazos y rivales
description: Los quince mazos, el orden de los rivales y cómo cambiarlos sin romper el equilibrio.
---

Hay quince mazos de 40 cartas. Quien juega elige entre cinco al azar; la máquina usa cualquiera, cada uno con su personaje. Todo está en `shared/decks.ts`.

## Los rivales, en orden

Se enfrentan del más fácil al más difícil. No se avanza hasta vencer al que sigue; después de vencer a los quince, salen al azar. El avance se guarda en el navegador de cada quien.

| # | Rival | Mazo | Cartas de jefe | Gana |
|---|---|---|---|---|
| 1 | Mai Valentine | Aladas (`wings`) | Harpie's Pet Dragon (2000), Megamorph | 61 % |
| 2 | Mako Tsunami | Océano (`aqua`) | Crab Turtle (2550), Fortress Whale (2350) | 60 % |
| 3 | Rex Raptor | Dinosaurios (`dinosaurs`) | Tri-horned Dragon (2850) | 65 % |
| 4 | Tristan Taylor | Bestias (`beasts`) | Sengenjin (2750) | 64 % |
| 5 | Ishizu Ishtar | Plantas (`plants`) | Cosmo Queen (2900) | 66 % |
| 6 | Téa Gardner | Hadas (`fairies`) | Seiyaryu (2500), Dark Magician (2500) | 64 % |
| 7 | Bandit Keith | Máquinas (`machines`) | Metalzoa (3000) | 66 % |
| 8 | Yami Bakura | Demonios (`fiends`) | Zera The Mant (2800), Summoned Skull (2500) | 70 % |
| 9 | Bonz | Zombis (`zombies`) | B. Skull Dragon (3200) | 73 % |
| 10 | Yugi Muto | Yami (`yami`) | Black Luster Soldier (3000), Dark Magician (2500) | 72 % |
| 11 | Weevil Underwood | Insectos (`insects`) | Perfectly Ultimate Great Moth (3500) | 73 % |
| 12 | Arkana | Magos (`spellcasters`) | Magician of Black Chaos (2800), Dark Magician (2500) | 73 % |
| 13 | Shadi | Rocas (`rocks`) | Gate Guardian (3750) | 74 % |
| 14 | Joey Wheeler | Guerreros (`warriors`) | Meteor B. Dragon (3500), Red-eyes B. Dragon (2400) | 79 % |
| 15 | Seto Kaiba | Dragones (`dragons`) | Blue-eyes Ultimate Dragon (4500), Blue-eyes White Dragon (3000) | 85 % |

**Gana** es el porcentaje de duelos que vence con sus cartas de jefe a los otros catorce mazos, con la misma máquina jugando de los dos lados. Se midió en diciembre de 2026 con 5040 duelos por rival. Entre vecinos la diferencia es mínima y depende de quién juegue; lo que importa es que suba de principio a fin.

## Cartas de jefe

Solo las tiene la máquina. Reemplazan a sus monstruos más débiles y llegan entre las primeras cartas que roba, nunca en la mano inicial.

## Cómo piensa la máquina

Vive en `worker/src/engine/ai.ts`. Compara todas las jugadas posibles, incluidas las uniones de hasta tres cartas, y elige la de más puntos. No hace trampa: a un monstruo boca abajo le calcula 1500 porque no puede verlo.

No hay niveles de dificultad. Lo que cambia entre rivales son sus cartas.

## Qué tan parejos son los mazos

Sin cartas de jefe, en 5040 duelos por mazo contra los demás. Lo ideal es 50 %, y todos quedan entre 46 y 53 %.

| Mazo | Gana |
|---|---|
| Magos | 53 % |
| Demonios | 53 % |
| Insectos | 52 % |
| Yami | 52 % |
| Plantas | 52 % |
| Rocas | 50 % |
| Guerreros | 50 % |
| Bestias | 50 % |
| Dinosaurios | 50 % |
| Océano | 49 % |
| Hadas | 49 % |
| Máquinas | 48 % |
| Zombis | 48 % |
| Aladas | 46 % |
| Dragones | 46 % |

## Cambiar un mazo

1. Edita sus cartas en `shared/decks.ts`. Cada línea es `repeat(número de carta, copias)`; los números están en `data/cards.yaml`.
2. Corre `npm test`: avisa si no suma 40 cartas o si alguna no existe.
3. Actualiza esta página si el cambio es grande.
