# Mod 15: fusiones y reglas de Forbidden Memories

Actualizado: 2026-12-31.

Etiquetas usadas:

- **[V]** verificado contra datos extraídos del disco o contra la fuente leída directamente.
- **[R]** reportado por la comunidad, sin tabla que lo respalde.
- **[?]** incierto o sin fuente.

## 1. Resumen

- **No encontré una tabla completa del Mod 15 descargable limpiamente.** Lo guardado son las 25 recetas que agrega, todas vistas una por una en TEA [V].
- **El Mod 15 también quita fusiones de vanilla [V].** Se conocen cinco (sección 3.3) y el juego no las quita.
- **La base vanilla está completa y verificada [V]:** 25.131 fusiones, 4.041 pares de equipo y 24 rituales.
- **BEUD en Mod 15 = Blue-Eyes White Dragon + Elegant Egotist**, no 2x Elegant Egotist [V en TEA].
- **Revisión de referencia: la que muestra TEA Online.** Es posterior a la de 2015: ya funcionan recetas que el foro daba por rotas.
- **Para tener la tabla completa:** extraerla del `WA_MRG.MRG` de tu propia copia del Mod 15 (sección 5).

## 2. Fuentes

| Fuente | Contenido | Estado |
|---|---|---|
| [falsepopsky/YGO-FM-Database](https://github.com/falsepopsky/YGO-FM-Database/tree/development/data) | Cartas, fusiones y equipos vanilla | [V] GPL-3.0. Sin datos de Mod 15 |
| [Solumin/YGO-FM-FusionCalc](https://github.com/Solumin/YGO-FM-FusionCalc/tree/master/data) | Origen del anterior. `Cards.json` incluye rituales | [V] Fusiones y equipos idénticos. Sin licencia declarada |
| [krystalgamer/...-Recompiled](https://github.com/krystalgamer/Yu-Gi-Oh-Forbidden-Memories-Recompiled/tree/master/notes/research/fusion-and-drop-tables) | Tablas extraídas del disco NTSC-U, extractor y [reglas del motor](https://github.com/krystalgamer/Yu-Gi-Oh-Forbidden-Memories-Recompiled/blob/master/notes/research/the-game.md) | [V] Mejor referencia de vanilla |
| [TEA Online](https://www.basededatostea.xyz/extend) | Fusiones, equipos, rituales y drops por mod, según [YGOFMVN](https://ygofmvn.blogspot.com/2018/01/forbidden-memories-mod-15.html) | [V] Consultada a mano, carta por carta. API protegida, ver 2.1 |
| [FAQ del Mod 15 (Pastebin)](https://pastebin.com/ZWxwkrsH) | Cambios y algunas fusiones | Leído directamente |
| [Hilo de Neoseeker](https://forums.neoseeker.com/3085/t2111952-yu-gi-oh-forbidden-memories-mod-2015/) | Fusiones probadas jugando la versión de 2015 | Leídas las 13 páginas |
| [Droplist Mod 15 (Google Sheets)](https://docs.google.com/spreadsheets/d/1VeL6MZhGPNq3oxxulfZwADrW_RXrrucal307eBCYoI8/edit) | Drops, passwords y costos. Sin fusiones | Público, incompleto |
| [fmdrops-yugioh](https://github.com/brandaobrunobr-lgtm/fmdrops-yugioh) | Tabla del **Mod 13** extraída de ISO y su extractor | Útil como referencia, no es Mod 15 |

### 2.1 API de TEA

- El sitio es una app Vue. No hay JSON estático de fusiones: `/Assets/json/` solo expuso `sups.json` y `bgs.json`.
- Rutas en los bundles: `/api/v1/Version`, `/api/v2/cards/search?v=<mod>&semilla=<texto>`, `/api/v2/equip/getList?v=<mod>`, `/api/v2/oponent/getList?v=<mod>`.
- [Un script de terceros](https://github.com/Gabmelom/forbidden-memories-mod13-db) usa además `/api/v2/cards/getData?v=<mod>&card=<id>`, con cookie de sesión, y contempla bloqueos 403.
- Una petición simple a `/api/v1/Version` devolvió `404 {"ok":false,"sms":"Forbidden"}`.
- Las consultas de cartas llevan una firma MD5 por petición, con hora y un texto ofuscado. Es un control contra la extracción automática y **no lo eludí**.
- Se consulta a mano: cada carta muestra todas sus fusiones. Para la tabla entera habría que pedir un export al administrador.

### 2.2 Qué es "Mod 15"

- Es el mod de 2015 de **arukadopsx** (foro VCGI). El 15 viene del año [R].
- No es lo mismo que el mod "15 card drop", que da 15 cartas por duelo.
- Hay varias revisiones: YGOFMVN enlaza un archivo `MOD15(11-07-16)`, se reporta una actualización de 2016 que corrigió fusiones y equipos, y una versión "final" de 2023 [R]. **La referencia es la que muestra TEA Online.**

## 3. Fusiones del Mod 15 frente a vanilla

Ninguna de estas 25 parejas fusiona en vanilla [V]. Las 25 aparecen en TEA con la versión Mod 15 (2026-12-31) [V].

| Receta Mod 15 | Resultado | Fuentes |
|---|---|---|
| Blue-eyes White Dragon (1) + Elegant Egotist (318) | Blue-eyes Ultimate Dragon (380) | pastebin, neoseeker, tea-online |
| Tainted Wisdom (162) + Ancient Brain (175) | Skull Knight (707) | pastebin, neoseeker, mod13-iso, tea-online |
| Two-headed King Rex (32) + Crawling Dragon #2 (81) | Bracchio-raidus (509) | pastebin, neoseeker, mod13-iso, tea-online |
| Elegant Egotist (318) + Queen of Autumn Leaves (638) | Cosmo Queen (708) | neoseeker, tea-online |
| Elegant Egotist (318) + Ryu-kishin Powered (377) | Zera The Mant (360) | tea-online |
| Elegant Egotist (318) + B. Dragon Jungle King (571) | Tri-horned Dragon (705) | tea-online |
| Larvae Moth (56) + Cocoon of Evolution (72) | Great Moth (57) | neoseeker, mod13-iso, tea-online |
| Great Moth (57) + Cocoon of Evolution (72) | Perfectly Ultimate Great Moth (67) | neoseeker, mod13-iso, tea-online |
| Beautiful Headhuntress (234) + Sonic Maid (299) | Warrior of Tradition (618) | neoseeker, mod13-iso, tea-online |
| Crass Clown (95) + Dream Clown (120) | Bickuribox (385) | neoseeker, mod13-iso, tea-online |
| Yami (335) + Millennium Golem (453) | Kazejin (372) | neoseeker, tea-online |
| Umi (334) + Millennium Golem (453) | Suijin (373) | neoseeker, tea-online |
| Raigeki (337) + Millennium Golem (453) | Sanga of the Thunder (371) | neoseeker, tea-online |
| Judge Man (33) + Millennium Golem (453) | Sengenjin (703) | neoseeker, tea-online |
| Bottom Dweller (439) + Tongyo (543) | Deepsea Shark (437) | neoseeker, tea-online, mod13-iso |
| Winged Dragon #1 (7) + Fairy Dragon (603) | Kaiser Dragon (427) | neoseeker, tea-online, mod13-iso |
| Giga-tech Wolf (412) + Cannon Soldier (512) | Labyrinth Tank (370) | neoseeker, tea-online, mod13-iso |
| Mystic Lamp (387) + Hyosube (647) | Roaring Ocean Snake (223) | neoseeker, tea-online, mod13-iso |
| Temple of Skulls (146) + Takuhee (581) | Skullbird (521) | neoseeker, tea-online, mod13-iso |
| Labyrinth Wall (366) + Shadow Ghoul (368) | Wall Shadow (369) | neoseeker, tea-online |
| Hercules Beetle (52) + Cocoon of Evolution (72) | Javelin Beetle (717) | neoseeker, tea-online |
| Red-eyes B. Dragon (82) + Dark-piercing Light (350) | Blue-eyes White Dragon (1) | neoseeker, tea-online |
| Niwatori (538) + Blue-winged Crown (636) | Punished Eagle (465) | tea-online, mod13-iso |
| Queen's Double (635) + Hibikime (649) | Empress Judge (572) | tea-online, mod13-iso |
| Guardian of the Labyrinth (236) + Protector of the Throne (280) | Giltia the D. Knight (389) | tea-online, mod13-iso |

### 3.1 Comprobaciones

- **Tabla de control [V]:** las listas completas de Cocoon of Evolution, Red-eyes B. Dragon, Shadow Ghoul, Kaiser Dragon y Skullbird (124 fusiones) son idénticas en TEA y en el juego.
- **Rituales [V]:** TEA lista los mismos 24. Solo se compararon los nombres, no los tributos.
- **Equipos [?]:** se reportan correcciones en 2016, sin detalle. El juego usa los de vanilla.

- **Listas completas comparadas el 2026-12-31 [V]:** Two-headed King Rex, Cocoon of Evolution, Red-eyes B. Dragon, Catapult Turtle, Crass Clown, Tainted Wisdom, Beast Fangs, Elegant Egotist, Bottom Dweller, Millennium Golem, Takuhee y Megamorph. Al juego no le falta ninguna; le sobran las cinco de la sección 3.3.

### 3.2 Descartadas

No existen en la revisión de referencia:

- Con Umi: Kairyu-shin, Takriminos, Sea King Dragon y Spike Seadra (Aqua Dragon).
- Petit Moth + Cocoon of Evolution, Feral Imp + Snakeyashi, Faith Bird + Skull Red Bird, Water Magician + Behegon, Witch of the Black Forest + Lady of Faith.
- Ryu-kishin + Frenzied Panda, M-warrior #1 + #2, Trakadon + Flame Viper, Ocubeam + Mega Thunderball, Lord of the Lamp + Dimensional Invader.
- Summoned Skull + Koumori Dragon = Cocoon of Evolution: funcionaba en 2015 según el foro.
- Conservan su resultado vanilla: Mystical Elf + Curtain of the Dark Ones, The Snake Hair + Dragon Zombie, Rhaimundos + Fireyarou, Firegrass + Petit Dragon, Armaill + One-eyed Shield Dragon, Fusionist + Enchanting Mermaid, Petit Angel + Mystical Sheep #2.

### 3.3 Fusiones de vanilla que el Mod 15 quita

Están en TEA con la versión Original y no con la Mod 15 [V]. Puede haber más [?]. El juego las conserva: `remove` está vacío en `mod15-overrides.json`.

| Receta | Resultado en vanilla |
|---|---|
| Catapult Turtle (89) + Takuhee (581) | Turtle Bird (520) |
| Beast Fangs (308) + Beast Fangs (308) | Eatgaboon (682) |
| Beast Fangs (308) + Elegant Egotist (318) | War-lion Ritual (673) |
| Beast Fangs (308) + Megamorph (657) | Bear Trap (683) |
| Cursebreaker (655) + Megamorph (657) | Reverse Trap (689) |

## 4. Archivos y capa de overrides

| Archivo en `data/` | Contenido |
|---|---|
| `vanilla-fusions.json` | 25.131 tripletas `[a, b, resultado]`, con `a <= b` |
| `vanilla-equips.json` | 34 equipos → IDs compatibles, más el bonus |
| `vanilla-rituals.json` | 24 rituales con IDs y nombres de `cards.yaml` |
| `mod15-overrides.json` | **Parcial** (`complete: false`): las 25 fusiones de la sección 3 |

Son JSON normalizados en lugar de copias de los `.js` originales, que solo declaran variables globales.

`npm run compile-data` carga vanilla y aplica encima `remove` y `fusions`. `status` indica cuántas fuentes hay: `corroborated` (dos o más) o `verified` (solo TEA).

## 5. Cómo obtener la tabla completa

Con tu propia copia del Mod 15. Offsets dentro de `DATA/WA_MRG.MRG` (NTSC-U):

| Tabla | Offset | Tamaño |
|---|---|---|
| Equipos | `0xB85000` | `0x2800` |
| Fusiones | `0xB87800` | `0x10000` |
| Rituales | `0xB97800` | `0x800` |

- [`extract_fusions.py`](https://github.com/brandaobrunobr-lgtm/fmdrops-yugioh/blob/HEAD/tools/extract_fusions.py) localiza el archivo en la ISO y ya se usó con Mod 13. Es la primera opción.
- [`extract_tables.py`](https://github.com/krystalgamer/Yu-Gi-Oh-Forbidden-Memories-Recompiled/blob/master/notes/research/fusion-and-drop-tables/extract_tables.py) también saca equipos y drops, pero sus `assert` exigen los totales de vanilla. Hay que quitarlos para un mod.
- Suposición [?]: que el Mod 15 conserva esos offsets. No descargué ni probé ninguna ISO.

## 6. Guardian Stars

- **`guardian-stars.json` es correcto en ciclos y ventajas [V].**
  - Sun > Moon > Venus > Mercury > Sun
  - Mars > Jupiter > Saturn > Uranus > Pluto > Neptune > Mars
- Al jugar un monstruo se elige **una** de sus dos estrellas. Entre ciclos distintos no hay efecto.
- **Matiz [V]:** el motor aplica un ajuste relativo a un solo lado de la comparación: +500 con ventaja, −500 con desventaja.
- Equivale a la nota del archivo ("solo el favorecido gana 500") salvo cerca del tope de 9999. No hace falta cambiarlo.

## 7. Los 24 rituales (vanilla)

Las 24 recetas coinciden en dos volcados comunitarios (Solumin y RandersonF) [V].

Los tributos deben estar en la fila de monstruos propia, en tres casillas distintas, boca arriba o boca abajo. Si faltan, la carta se gasta sin invocar.

| ID | Ritual | Tributos | Resultado | ATK/DEF |
|---|---|---|---|---|
| 665 | Curse of Millennium Shield | Prevent Rat (255) + One-eyed Shield Dragon (296) + Armored Rat (629) | Millennium Shield (362) | 0/3000 |
| 666 | Yamadron Ritual | Mountain Warrior (29) + Koumori Dragon (31) + Wings of Wicked Flame (101) | Yamadron (357) | 1600/1800 |
| 667 | Gate Guardian Ritual | Sanga of the Thunder (371) + Kazejin (372) + Suijin (373) | Gate Guardian (374) | 3750/3400 |
| 670 | Black Luster Ritual | Beaver Warrior (27) + Gaia the Fierce Knight (38) + Kuriboh (58) | Black Luster Soldier (364) | 3000/2500 |
| 671 | Zera Ritual | King of Yamimakai (85) + Wicked Dragon with the Ersatz Head (298) + Ryu-kishin Powered (377) | Zera The Mant (360) | 2800/2300 |
| 673 | War-lion Ritual | Frenzied Panda (201) + Leogun (403) + Garvas (483) | Super War-lion (356) | 2300/2100 |
| 674 | Beastry Mirror Ritual | Fiend Refrection #2 (186) + Wicked Mirror (261) + Fiend Refrection #1 (595) | Fiend's Mirror (365) | 2100/1800 |
| 675 | Ultimate Dragon | 3x Blue-eyes White Dragon (1) | Blue-eyes Ultimate Dragon (380) | 4500/3800 |
| 676 | Commencement Dance | Water Omotics (249) + Dancing Elf (395) + Bean Soldier (511) | Performance of Sword (701) | 1950/1850 |
| 677 | Hamburger Recipe | Battle Steer (14) + Bio Plant (295) + Griggle (547) | Hungry Burger (702) | 2000/1850 |
| 678 | Revival of Sennen Genjin | Hitotsu-me Giant (3) + Tiger Axe (64) + Millennium Golem (453) | Sengenjin (703) | 2750/2500 |
| 679 | Novox's Prayer | M-warrior #1 (160) + M-warrior #2 (161) + Kamakiriman (535) | Skull Guardian (704) | 2050/2500 |
| 680 | Curse of Tri-Horned Dragon | Feral Imp (6) + Torike (47) + B. Dragon Jungle King (571) | Tri-horned Dragon (705) | 2850/2350 |
| 691 | Revived of Serpent Night Dragon | Darkfire Dragon (168) + Dragoness the Wicked Knight (294) + Obese Marmot of Nefariousness (604) | Serpent Night Dragon (706) | 2350/2400 |
| 692 | Turtle Oath | Catapult Turtle (89) + 30,000-Year White Turtle (449) + Kanikabuto (451) | Crab Turtle (710) | 2550/2500 |
| 693 | Contruct of Mask | Mask of Darkness (102) + Masked Clown (182) + Masked Sorcerer (220) | Mask of Shine & Dark (720) | 2000/1800 |
| 694 | Resurrection of Chakra | Claw Reacher (178) + Versago the Destroyer (269) + Dark Artist (288) | Chakra (709) | 2450/2000 |
| 695 | Puppet Ritual | Mysterious Puppeteer (166) + Saber Slasher (405) + Blocker (416) | Psycho-Puppet (715) | 2000/2350 |
| 696 | Javelin Beetle Pact | Hercules Beetle (52) + Kuwagata α (480) + Kwagar Hercules (533) | Javelin Beetle (717) | 2450/2550 |
| 697 | Garma Sword Oath | Vishwar Randi (239) + Swordstalker (378) + Succubus Knight (621) | Garma Sword (716) | 2550/2150 |
| 698 | Cosmo Queen's Prayer | Princess of Tsurugi (266) + Queen's Double (635) + Queen of Autumn Leaves (638) | Cosmo Queen (708) | 2900/2450 |
| 699 | Revival of Skeleton Rider | Temple of Skulls (146) + Cockroach Knight (479) + Korogashi (485) | Dokurorider (719) | 1900/1850 |
| 700 | Fortress Whale's Oath | White Dolphin (436) + Mech Bass (441) + Misairuzame (542) | Fortress Whale (718) | 2350/2150 |
| 721 | Dark Magic Ritual | Winged Dragon #1 (7) + Dark Magician (35) + Blast Juggler (417) | Magician of Black Chaos (722) | 2800/2600 |

## 8. Mecánicas (vanilla)

### 8.1 Combinar cartas

1. Se busca **fusión**.
2. Si no hay, se busca **equipo** válido.
3. Si ambas fallan: entre monstruo y no monstruo queda el monstruo. Entre dos monstruos, o dos no monstruos, se descarta la **primera** y queda la segunda.

Las cadenas de tres o más cartas se resuelven de dos en dos, en orden. Que la fusión vaya antes que el equipo es lo que permite BEWD + Elegant Egotist.

### 8.2 Equipos

Todos dan +500/+500, salvo Megamorph, que da +1000/+1000. El bonus es permanente mientras viva el monstruo.

| Equipo | Monstruos compatibles |
|---|---|
| Megamorph (657), Bright Castle (668) | 621 (todos) |
| Dark Energy (303) | 292 |
| Beast Fangs (308) | 226 |
| Dragon Treasure (315) | 76, incluidos los 32 Dragon |
| Legendary Sword (301) | 63 |
| Elegant Egotist (318), Magical Labyrinth (652), Metalmorph (658) | 1 cada uno |

### 8.3 Campos

El terreno es común a ambos lados y dura hasta que otro lo reemplace. Modifica ATK y DEF en ±500.

| Campo | +500 | −500 |
|---|---|---|
| Forest (330) | Beast-Warrior, Beast, Insect, Plant | – |
| Wasteland (331) | Zombie, Dinosaur, Rock | – |
| Mountain (332) | Dragon, Winged Beast, Thunder | – |
| Sogen (333) | Warrior, Beast-Warrior | – |
| Umi (334) | Fish, Sea Serpent, Thunder, Aqua | Machine, Pyro |
| Yami (335) | Spellcaster, Fiend | Fairy |

### 8.4 Magia

| Cartas | Efecto |
|---|---|
| Raigeki (337) | Destruye todos los monstruos rivales |
| Dark Hole (336) | Destruye todas las cartas en juego de ambos lados |
| Dragon Capture Jar (329) | Destruye los Dragon rivales |
| Harpie's Feather Duster (672) | Destruye las mágicas y trampas rivales |
| Crush Card (661) | Destruye monstruos rivales con ATK ≥ 1500 |
| Warrior Elimination (653), Eternal Rest (656), Stain Storm (660), Eradicating Aerosol (662), Breath of Light (663), Eternal Draught (664) | Destruyen Warrior, Zombie, Machine, Insect, Rock y Fish rivales, respectivamente |
| Swords of Revealing Light (348) | Revela el campo rival e impide atacar durante 3 turnos |
| Spellbinding Circle (349), Shadow Spell (669) | −500 y −1000 a todos los monstruos rivales |
| Cursebreaker (655) | Anula las reducciones en tus monstruos |
| Stop Defense (320) | Pasa a ataque un monstruo rival en defensa |
| Dark-piercing Light (350) | Revela los monstruos rivales boca abajo |
| Mooyan Curry (338), Red Medicine (339), Goblin's Secret Remedy (340), Soul of the Pure (341), Dian Keto (342) | Curan 200, 500, 1000, 2000 y 5000 LP, con tope de 8000 |
| Sparks (343), Hinotama (344), Final Flame (345), Ookazi (346), Tremendous Fire (347) | Dañan 50, 100, 200, 500 y 1000 LP |

### 8.5 Trampas

Se activan solas. Se dispara una por ataque: la de menor umbral que cubra al atacante.

| Trampa | Condición | Efecto |
|---|---|---|
| House of Adhesive Tape (681) | Atacante con ATK ≤ 500 | Lo destruye |
| Eatgaboon (682) | ATK ≤ 1000 | Lo destruye |
| Bear Trap (683) | ATK ≤ 1500 | Lo destruye |
| Invisible Wire (684) | ATK ≤ 2000 | Lo destruye |
| Acid Trap Hole (685) | ATK ≤ 3000 | Lo destruye |
| Widespread Ruin (686) | Cualquier atacante | Lo destruye |
| Goblin Fan (687) | Magia de daño directo | Refleja el daño |
| Bad Reaction to Simochi (688) | Magia de curación | La convierte en daño |
| Reverse Trap (689) | Aumento de poder | Lo convierte en reducción |
| Fake Trap (690) | Señuelo | Se consume sin efecto |

### 8.6 Turno y victoria

- 8000 LP, mazo de 40 y mano de 5. Se juega una carta o una combinación por turno.
- No hay tributos por nivel, y un monstruo recién jugado puede atacar.
- Se gana por LP a 0, por mazo agotado del rival al robar, o con las cinco piezas de Exodia en la mano.

## 9. Pendiente

- La tabla completa del Mod 15 (fusiones y equipos) solo sale de una copia propia del disco, con los pasos de la sección 5.
- Licencias: falsepopsky es GPL-3.0 y Solumin no declara ninguna. Extraer las tablas de una copia propia también dejaría de depender de ellos.
