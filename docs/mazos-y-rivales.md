---
title: Mazos y rivales
description: Los quince mazos, el orden de los rivales y cómo cambiarlos sin romper el equilibrio.
---

Hay quince mazos de 40 cartas. En computadora se ofrecen cinco al azar; en celular pasan los quince en un carrusel. La máquina usa cualquiera, cada uno con su personaje. Todo está en `shared/decks.ts`.

## Los rivales, en orden

Se enfrentan del más fácil al más difícil. No se avanza hasta vencer al que sigue; después de vencer a los quince, salen al azar. El avance se guarda en el navegador de cada quien.

| # | Rival | Mazo | Cartas de jefe | No fusiona | Une dos cartas | Une hasta tres |
|---|---|---|---|---|---|---|
| 1 | Téa Gardner | Hadas (`fairies`) | Seiyaryu (2500) | 32 % | 70 % | 74 % |
| 2 | Mai Valentine | Aladas (`wings`) | Harpie's Pet Dragon (2000) | 22 % | 66 % | 69 % |
| 3 | Rex Raptor | Dinosaurios (`dinosaurs`) | Tri-horned Dragon (2850) | 17 % | 48 % | 51 % |
| 4 | Mako Tsunami | Océano (`aqua`) | Crab Turtle (2550), Fortress Whale (2350) | 12 % | 48 % | 52 % |
| 5 | Ishizu Ishtar | Plantas (`plants`) | Cosmo Queen (2900) | 13 % | 42 % | 44 % |
| 6 | Tristan Taylor | Bestias (`beasts`) | Sengenjin (2750) | 8 % | 41 % | 43 % |
| 7 | Yami Bakura | Demonios (`fiends`) | Zera The Mant (2800), Summoned Skull (2500) | 12 % | 39 % | 43 % |
| 8 | Bandit Keith | Máquinas (`machines`) | Metalzoa (3000) | 9 % | 33 % | 36 % |
| 9 | Arkana | Magos (`spellcasters`) | Magician of Black Chaos (2800), Dark Magician (2500) | 7 % | 27 % | 34 % |
| 10 | Bonz | Zombis (`zombies`) | B. Skull Dragon (3200) | 6 % | 24 % | 29 % |
| 11 | Yugi Muto | Yami (`yami`) | Black Luster Soldier (3000), Dark Magician (2500) | 7 % | 27 % | 31 % |
| 12 | Weevil Underwood | Insectos (`insects`) | Perfectly Ultimate Great Moth (3500) | 9 % | 24 % | 28 % |
| 13 | Shadi | Rocas (`rocks`) | Gate Guardian (3750) | 6 % | 19 % | 24 % |
| 14 | Joey Wheeler | Guerreros (`warriors`) | Meteor B. Dragon (3500), Red-eyes B. Dragon (2400) | 4 % | 18 % | 23 % |
| 15 | Seto Kaiba | Dragones (`dragons`) | Blue-eyes Ultimate Dragon (4500) | 7 % | 19 % | 21 % |

Las tres últimas columnas dicen **cuántas veces gana quien juega**, según cuánto sepa fusionar. Se midió en diciembre de 2026 con 2800 duelos simulados por casilla, usando los quince mazos.

La idea es que al principio se pueda ganar sin saber fusionar, uno de cada tres duelos, y que aprender a hacerlo sea lo que abre el resto del camino. A Kaiba, alguien que ya sabe le gana más o menos uno de cada cinco.

## Cartas de jefe

Solo las tiene la máquina. Reemplazan a sus monstruos más débiles y llegan entre las primeras cartas que roba, nunca en la mano inicial.

## Cómo piensa la máquina

Vive en `worker/src/engine/ai.ts`. Compara todas las jugadas posibles, incluidas las uniones de hasta tres cartas, y elige la de más puntos. No hace trampa: a un monstruo boca abajo le calcula 1500 porque no puede verlo.

No hay niveles de dificultad que elegir: la dificultad sube con cada rival, de dos maneras.

- **Sus cartas.** Los últimos tienen jefes más fuertes.
- **Qué tan seguido notan una fusión.** Téa la nota una de cada cuatro veces, y cada rival lo hace más seguido que el anterior. Del rival 10 en adelante no se les escapa ninguna. Es `longestChain`, en ese mismo archivo.

Llegar aquí tomó dos intentos. Primero todos jugaban igual de bien desde el primer duelo, y las personas ganaron 1 de sus primeros 12 contra la máquina. Luego Téa no fusionaba nunca, y quien ya sabía le ganaba 9 de cada 10: aburrido.

## Qué tan parejos son los mazos

Aquí se comparan los mazos que elige quien juega, sin cartas de jefe: 5600 duelos por mazo contra los demás, con la misma máquina de los dos lados. Un mazo es justo si cumple dos cosas: **gana cerca de la mitad** y **puede llegar a un monstruo gigante**, de 2500 de ataque o más.

| Mazo | Gana | Duelos con un gigante | Fusiones por duelo |
|---|---|---|---|
| Dragones | 54 % | 60 % | 2.0 |
| Guerreros | 54 % | 57 % | 2.5 |
| Bestias | 51 % | 39 % | 1.9 |
| Rocas | 51 % | 53 % | 2.5 |
| Dinosaurios | 50 % | 54 % | 2.0 |
| Yami | 50 % | 79 % | 1.5 |
| Hadas | 50 % | 49 % | 3.0 |
| Máquinas | 50 % | 44 % | 1.1 |
| Insectos | 50 % | 68 % | 1.6 |
| Demonios | 49 % | 71 % | 1.2 |
| Zombis | 49 % | 47 % | 3.5 |
| Océano | 48 % | 69 % | 1.8 |
| Plantas | 48 % | 51 % | 2.4 |
| Magos | 48 % | 47 % | 2.0 |
| Aladas | 48 % | 33 % | 2.6 |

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

Las que todo el mundo recuerda, y una prueba cuida que no se pierdan:

| Fusión | Mazos |
|---|---|
| Baby Dragon + Time Wizard → Thousand Dragon (2400) | Dragones, Guerreros, Magos, Aladas |
| Gaia the Fierce Knight + Curse of Dragon → Gaia the Dragon Champion (2600) | Guerreros |
| Summoned Skull + Red-eyes B. Dragon → B. Skull Dragon (3200) | Yami |
| Red-eyes B. Dragon + Meteor Dragon → Meteor B. Dragon (3500) | Dragones |

</details>

## Cambiar un mazo

1. Edita sus cartas en `shared/decks.ts`. Cada línea es `repeat(número de carta, copias)`; los números están en `data/cards.yaml`.
2. Corre `npm test`: avisa si no suma 40 cartas, si alguna no existe, si el mazo se quedó sin escalera hacia un gigante o si trae un ritual sin sus tributos.
3. Cuidado con Megamorph: una copia de más sube al mazo unos 12 puntos.
4. Actualiza esta página si el cambio es grande.
