---
title: Mazos y rivales
description: Los quince mazos, el orden de los rivales y cómo cambiarlos sin romper el equilibrio.
---

Hay quince mazos de 40 cartas. En computadora se ofrecen cinco al azar y en celular pasan los quince en un carrusel. La máquina usa cualquiera, cada uno con su personaje. Todo está en `shared/decks.ts`.

Cada mazo contiene **un ritual con sus tres tributos, dos cartas de daño directo, trampas de ataque y una trampa especial**. Además, puedes reunir los materiales para invocar uno o dos monstruos distintos con más de 3000 ATK de base. El reparto sigue siendo aleatorio. Con dos cartas de daño en 40, la probabilidad de ver alguna en la primera mano de cinco es del 23,7 %.

## Los rivales, en orden

Se enfrentan del más fácil al más difícil. No se avanza hasta vencer al que sigue; después de vencer a los quince, salen al azar. El avance se guarda en el navegador de cada quien.

| # | Rival | Mazo | Cartas extra | No fusiona | Une dos cartas | Une hasta tres |
|---|---|---|---|---|---|---|
| 1 | Téa Gardner | Hadas (`fairies`) | Seiyaryu (2500) | 17,87 % | 47,57 % | 49,91 % |
| 2 | Mai Valentine | Aladas (`wings`) | Harpie's Pet Dragon (2000), Megamorph, Raigeki | 17,73 % | 43,77 % | 47,19 % |
| 3 | Mako Tsunami | Océano (`aqua`) | Crab Turtle (2550), Fortress Whale (2350), Megamorph | 12,63 % | 40,10 % | 42,80 % |
| 4 | Ishizu Ishtar | Plantas (`plants`) | Cosmo Queen (2900) | 12,90 % | 38,17 % | 40,54 % |
| 5 | Rex Raptor | Dinosaurios (`dinosaurs`) | Tri-horned Dragon (2850) | 10,50 % | 35,00 % | 39,42 % |
| 6 | Tristan Taylor | Bestias (`beasts`) | Sengenjin (2750), Megamorph | 7,00 % | 31,30 % | 35,02 % |
| 7 | Yami Bakura | Demonios (`fiends`) | Zera The Mant (2800), Summoned Skull (2500), Megamorph, Raigeki | 10,27 % | 30,83 % | 33,15 % |
| 8 | Bandit Keith | Máquinas (`machines`) | Metalzoa (3000), Megamorph, Raigeki | 7,47 % | 25,40 % | 28,69 % |
| 9 | Arkana | Magos (`spellcasters`) | Magician of Black Chaos (2800), Dark Magician (2500), Megamorph, Raigeki | 7,37 % | 26,83 % | 28,37 % |
| 10 | Bonz | Zombis (`zombies`) | 2 B. Skull Dragon (3200) | 7,47 % | 23,37 % | 25,65 % |
| 11 | Yugi Muto | Yami (`yami`) | 2 Black Luster Soldier (3000), Dark Magician (2500), Megamorph, Raigeki | 6,30 % | 20,80 % | 22,93 % |
| 12 | Weevil Underwood | Insectos (`insects`) | 3 Perfectly Ultimate Great Moth (3500) | 7,10 % | 18,47 % | 21,53 % |
| 13 | Shadi | Rocas (`rocks`) | 2 Gate Guardian (3750), Megamorph | 4,27 % | 15,50 % | 17,21 % |
| 14 | Joey Wheeler | Guerreros (`warriors`) | 3 Meteor B. Dragon (3500), Red-eyes B. Dragon (2400), Megamorph, Raigeki | 4,00 % | 11,50 % | 13,31 % |
| 15 | Seto Kaiba | Dragones (`dragons`) | 2 Blue-eyes Ultimate Dragon (4500), 2 Blue-eyes White Dragon (3000), 2 Megamorph, Dragon Treasure | 4,43 % | 9,47 % | 9,80 % |

Las tres últimas columnas muestran **cuántas veces gana quien juega**. En diciembre de 2026 se simularon 3000 duelos por rival para cada una de las dos primeras estrategias y 15 000 por rival para la tercera. Cada mazo se usó el mismo número de veces y el jugador empezó el duelo. En las tres estrategias la máquina rival conserva su propia dificultad.

La referencia para el equilibrio es la última columna. Con jugadas de hasta tres cartas, el jugador simulado ganó 7486 de 15 000 duelos contra Téa y 1470 contra Kaiba. Son estimaciones. La experiencia de cada persona depende del mazo, las cartas que robe y sus decisiones.

## Cartas de jefe

La máquina recibe las cartas extra de la tabla a cambio de sus monstruos más débiles. Conserva los tributos de ritual y las piezas de Exodia. **Una copia de la primera carta extra llega entre los cinco robos siguientes a la mano inicial.** Las demás se barajan como cualquier otra y pueden salir desde el inicio.

Más cartas fuertes no siempre hacen un rival más difícil: también le quitan los monstruos pequeños con los que fusiona. Otra copia de su gigante sí ayuda; otro monstruo mediano, casi nunca.

## Cómo piensa la máquina

Vive en `worker/src/engine/ai.ts`. Compara todas las jugadas posibles, incluidas las uniones de hasta tres cartas, y elige la de más puntos. No hace trampa: a un monstruo boca abajo le calcula 1500 porque no puede verlo.

No hay niveles de dificultad que elegir: la dificultad sube con cada rival, de dos maneras.

- **Sus cartas.** Los últimos tienen jefes más fuertes, y más de uno.
- **Qué tan seguido notan una fusión.** Téa la nota siete de cada diez veces, y cada rival lo hace más seguido que el anterior. Del rival 7 en adelante no se les escapa ninguna. Es `longestChain`, en ese mismo archivo.

Llegar aquí tomó varios intentos. Primero todos jugaban igual de bien desde el primer duelo, y las personas ganaron 1 de sus primeros 12 contra la máquina. Luego Téa no fusionaba nunca, y quien ya sabía le ganaba 9 de cada 10: aburrido.

## Qué tan parejos son los mazos

Se simularon 5600 duelos por mazo sin cartas de jefe. Cada mazo jugó 400 veces contra cada uno de los otros catorce y empezó la mitad de esas partidas. Ambos lados podían unir hasta tres cartas. La tabla también sirve para localizar las cartas especiales antes de elegir.

| Mazo | Gana | Ritual | Trampa especial | Daño directo |
|---|---|---|---|---|
| Hadas | 49,54 % | Cosmo Queen's Prayer | Reverse Trap | Sparks, Final Flame |
| Aladas | 51,09 % | Yamadron Ritual | Goblin Fan | Sparks, Tremendous Fire |
| Océano | 48,70 % | Fortress Whale's Oath | Bad Reaction to Simochi | Hinotama, Final Flame |
| Plantas | 46,84 % | Cosmo Queen's Prayer | Bad Reaction to Simochi | Sparks, Tremendous Fire |
| Dinosaurios | 52,64 % | Curse of Tri-Horned Dragon | Goblin Fan | Tremendous Fire, Final Flame |
| Bestias | 51,48 % | War-lion Ritual | Goblin Fan | Final Flame, Ookazi |
| Demonios | 48,23 % | Zera Ritual | Bad Reaction to Simochi | Tremendous Fire, Hinotama |
| Máquinas | 47,75 % | Puppet Ritual | Reverse Trap | 2 Tremendous Fire |
| Magos | 50,30 % | Dark Magic Ritual | Reverse Trap | Ookazi, Sparks |
| Zombis | 49,29 % | Revival of Skeleton Rider | Bad Reaction to Simochi | Final Flame, Tremendous Fire |
| Yami | 48,00 % | Dark Magic Ritual | Reverse Trap | Ookazi, Sparks |
| Insectos | 51,73 % | Javelin Beetle Pact | Bad Reaction to Simochi | Hinotama, Ookazi |
| Rocas | 53,36 % | Gate Guardian Ritual | Reverse Trap | Tremendous Fire, Hinotama |
| Guerreros | 48,30 % | Black Luster Ritual | Reverse Trap | Ookazi, Final Flame |
| Dragones | 49,68 % | Curse of Tri-Horned Dragon | Reverse Trap | Tremendous Fire, Sparks |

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

Estas son las combinaciones clásicas y todas las opciones de más de 3000 ATK.

| Materiales y resultado | Mazos |
|---|---|
| Baby Dragon + Time Wizard → Thousand Dragon (2400) | Dragones, Guerreros, Magos, Aladas |
| Gaia the Fierce Knight + Curse of Dragon → Gaia the Dragon Champion (2600) | Guerreros |
| Summoned Skull + Red-eyes B. Dragon → B. Skull Dragon (3200) | Yami, Zombis, Magos, Demonios |
| Red-eyes B. Dragon + Meteor Dragon → Meteor B. Dragon (3500) | Dragones, Dinosaurios, Océano, Guerreros, Máquinas, Bestias, Aladas |
| Great Moth + Cocoon of Evolution → Perfectly Ultimate Great Moth (3500) | Insectos, Hadas, Plantas |
| Gate Guardian Ritual con Sanga of the Thunder, Kazejin y Suijin en el campo → Gate Guardian (3750) | Rocas |
| Blue-eyes White Dragon + Elegant Egotist → Blue-eyes Ultimate Dragon (4500) | Dragones |

</details>

## Cambiar un mazo

1. Edita las cartas en `shared/decks.ts`. Cada línea indica el número de carta y cuántas copias incluye. Los números están en `data/cards.yaml`.
2. Corre `npm test` para comprobar los límites, los materiales, los rituales, las trampas y las cartas de daño.
3. Mide el efecto del cambio con `scripts/simulate-duels.ts`. El primer argumento es el número de duelos por pareja y el segundo es el máximo de cartas por jugada del jugador simulado. Usa `pvp` para comparar mazos sin jefes. Puedes añadir los identificadores de los rivales para limitar la prueba.
4. Actualiza las tablas con los nuevos resultados. Cada corrida vuelve a barajar.

```sh
npx vite-node scripts/simulate-duels.ts 1000 3 fairies dragons
npx vite-node scripts/simulate-duels.ts 1000 3
npx vite-node scripts/simulate-duels.ts 200 2
npx vite-node scripts/simulate-duels.ts 200 1
npx vite-node scripts/simulate-duels.ts 400 pvp
```
