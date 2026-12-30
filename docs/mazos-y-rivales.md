---
title: Mazos y rivales
description: Los quince mazos, el orden de los rivales y cómo cambiarlos sin romper el equilibrio.
---

Hay quince mazos de 40 cartas. En computadora se ofrecen cinco al azar; en celular pasan los quince en un carrusel. La máquina usa cualquiera, cada uno con su personaje. Todo está en `shared/decks.ts`.

## Los rivales, en orden

Se enfrentan del más fácil al más difícil. No se avanza hasta vencer al que sigue; después de vencer a los quince, salen al azar. El avance se guarda en el navegador de cada quien.

| # | Rival | Mazo | Cartas de jefe | Gana |
|---|---|---|---|---|
| 1 | Mako Tsunami | Océano (`aqua`) | Crab Turtle (2550), Fortress Whale (2350) | 58 % |
| 2 | Yami Bakura | Demonios (`fiends`) | Zera The Mant (2800), Summoned Skull (2500) | 64 % |
| 3 | Téa Gardner | Hadas (`fairies`) | Seiyaryu (2500), Dark Magician (2500) | 65 % |
| 4 | Tristan Taylor | Bestias (`beasts`) | Sengenjin (2750) | 65 % |
| 5 | Ishizu Ishtar | Plantas (`plants`) | Cosmo Queen (2900) | 66 % |
| 6 | Rex Raptor | Dinosaurios (`dinosaurs`) | Tri-horned Dragon (2850) | 68 % |
| 7 | Bandit Keith | Máquinas (`machines`) | Metalzoa (3000) | 70 % |
| 8 | Mai Valentine | Aladas (`wings`) | Harpie's Pet Dragon (2000), Megamorph | 70 % |
| 9 | Arkana | Magos (`spellcasters`) | Magician of Black Chaos (2800), Dark Magician (2500) | 72 % |
| 10 | Yugi Muto | Yami (`yami`) | Black Luster Soldier (3000), Dark Magician (2500) | 74 % |
| 11 | Weevil Underwood | Insectos (`insects`) | Perfectly Ultimate Great Moth (3500) | 76 % |
| 12 | Bonz | Zombis (`zombies`) | B. Skull Dragon (3200) | 78 % |
| 13 | Joey Wheeler | Guerreros (`warriors`) | Meteor B. Dragon (3500), Red-eyes B. Dragon (2400) | 80 % |
| 14 | Shadi | Rocas (`rocks`) | Gate Guardian (3750) | 81 % |
| 15 | Seto Kaiba | Dragones (`dragons`) | Blue-eyes Ultimate Dragon (4500), Blue-eyes White Dragon (3000) | 88 % |

**Gana** es el porcentaje de duelos que vence con sus cartas de jefe a los otros catorce mazos, con la misma máquina jugando de los dos lados. Se midió en diciembre de 2026 con 5600 duelos por rival. Entre vecinos la diferencia es mínima y depende de quién juegue; lo que importa es que suba de principio a fin.

## Cartas de jefe

Solo las tiene la máquina. Reemplazan a sus monstruos más débiles y llegan entre las primeras cartas que roba, nunca en la mano inicial.

## Cómo piensa la máquina

Vive en `worker/src/engine/ai.ts`. Compara todas las jugadas posibles, incluidas las uniones de hasta tres cartas, y elige la de más puntos. No hace trampa: a un monstruo boca abajo le calcula 1500 porque no puede verlo.

No hay niveles de dificultad. Lo que cambia entre rivales son sus cartas.

## Qué tan parejos son los mazos

Aquí se comparan los mazos que elige quien juega, sin cartas de jefe: 5600 duelos por mazo contra los demás, con la misma máquina de los dos lados. Un mazo es justo si cumple dos cosas: **gana cerca de la mitad** y **puede llegar a un monstruo gigante**, de 2500 de ataque o más.

| Mazo | Gana | Duelos con un gigante | Fusiones por duelo |
|---|---|---|---|
| Bestias | 52 % | 38 % | 1.9 |
| Dinosaurios | 52 % | 54 % | 2.0 |
| Rocas | 52 % | 54 % | 2.5 |
| Hadas | 52 % | 49 % | 3.1 |
| Insectos | 51 % | 69 % | 1.6 |
| Máquinas | 51 % | 45 % | 1.0 |
| Aladas | 50 % | 34 % | 2.6 |
| Dragones | 50 % | 59 % | 1.7 |
| Yami | 50 % | 78 % | 1.5 |
| Océano | 49 % | 70 % | 1.8 |
| Zombis | 49 % | 47 % | 3.5 |
| Demonios | 49 % | 71 % | 1.2 |
| Guerreros | 48 % | 35 % | 2.3 |
| Plantas | 48 % | 50 % | 2.3 |
| Magos | 47 % | 48 % | 1.4 |

Hasta diciembre de 2026 solo se medía cuánto ganaban, y eso escondía el problema: Hadas, Bestias, Zombis y Aladas **nunca** llegaban a un gigante. Las hadas se quedaban en 2000 mientras los insectos llegaban a 3500.

## La escalera de cada mazo

Lo más divertido del juego es convertir cartas débiles en una muy fuerte, así que cada mazo tiene su escalera. Todas las fusiones vienen de la tabla del juego; ninguna es inventada.

:::caution[Arruina la sorpresa]
El juego nunca dice estos resultados. Si prefieres descubrirlos, no abras la lista.
:::

<details>
<summary>Ver las escaleras</summary>

| Mazo | Camino |
|---|---|
| Hadas | Una diosa + una planta → Queen of Autumn Leaves; + Elegant Egotist → Cosmo Queen (2900) |
| Plantas | Una planta + Goddess of Whim → Queen of Autumn Leaves; + Elegant Egotist → Cosmo Queen (2900) |
| Zombis | Un zombi + un dragón pequeño → Dragon Zombie; + Thunder Dragon → Twin-headed Thunder Dragon (2800) |
| Aladas | Harpie Lady + Baby Dragon → Harpie's Pet Dragon; + Thunder Dragon → Twin-headed Thunder Dragon (2800) |
| Rocas | Una roca pequeña + Petit Dragon → Stone D.; + Thunder Dragon → Twin-headed Thunder Dragon (2800) |
| Guerreros | Un guerrero + Baby Dragon → Sword Arm of Dragon; + Thunder Dragon → Twin-headed Thunder Dragon (2800) |
| Dinosaurios | Un reptil grande + Thunder Dragon → Twin-headed Thunder Dragon (2800) |
| Océano | Una serpiente marina + Thunder Dragon → Twin-headed Thunder Dragon (2800) |
| Bestias | Judge Man + Millennium Golem → Sengenjin (2750) |
| Insectos | Larvae Moth + Cocoon of Evolution → Great Moth; + otro Cocoon → Perfectly Ultimate Great Moth (3500) |
| Máquinas | Zoa + Metalmorph → Metalzoa (3000) |
| Dragones | Blue-eyes White Dragon + Elegant Egotist → Blue-eyes Ultimate Dragon (4500) |
| Demonios | Ryu-kishin Powered + Elegant Egotist → Zera The Mant (2800) |
| Yami | Tainted Wisdom + Ancient Brain → Skull Knight (2650) |
| Magos | Un mago + Mystic Lamp → Lord of the Lamp; + Job-Change Mirror → Summoned Skull (2500) |

</details>

## Cambiar un mazo

1. Edita sus cartas en `shared/decks.ts`. Cada línea es `repeat(número de carta, copias)`; los números están en `data/cards.yaml`.
2. Corre `npm test`: avisa si no suma 40 cartas, si alguna no existe, si el mazo se quedó sin escalera hacia un gigante o si trae un ritual sin sus tributos.
3. Cuidado con Megamorph: una copia de más sube al mazo unos 12 puntos.
4. Actualiza esta página si el cambio es grande.
