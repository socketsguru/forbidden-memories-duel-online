import type { DeckDefinition, DeckSummary } from './types';

function repeat(id: number, count: number): number[] {
  return Array.from({ length: count }, () => id);
}

export const STARTER_DECKS: DeckDefinition[] = [
  {
    id: 'dragons',
    name: 'Dragones',
    character: 'Kaiba',
    theme: 'Dragon / Thunder',
    description: 'Fusión de Twin-Headed Thunder Dragon y Blue-Eyes + Elegant Egotist (Mod 15).',
    color: '#38bdf8',
    coverCardId: 1,
    cards: [
      ...repeat(1, 3),   // Blue-eyes White Dragon
      ...repeat(318, 2), // Elegant Egotist (BEWD + Egotist -> BEUD in Mod 15!)
      ...repeat(4, 3),   // Baby Dragon
      ...repeat(7, 3),   // Winged Dragon #1
      ...repeat(10, 2),  // Blackland Fire Dragon
      ...repeat(39, 3),  // Curse of Dragon
      ...repeat(425, 3), // Thunder Dragon
      ...repeat(298, 2), // Wicked Dragon with the Ersatz Head
      ...repeat(571, 2), // B. Dragon Jungle King (with Egotist -> Tri-horned Dragon!)
      ...repeat(315, 2), // Dragon Treasure
      ...repeat(657, 2), // Megamorph
      ...repeat(332, 2), // Mountain
      ...repeat(337, 2), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(347, 1), // Tremendous Fire
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(685, 2), // Acid Trap Hole
      ...repeat(684, 1), // Invisible Wire
    ],
  },
  {
    id: 'insects',
    name: 'Insectos',
    character: 'Weevil',
    theme: 'Insect / Forest',
    description: 'Evolución Mod 15: Larvae Moth + Cocoon → Great Moth → Perfectly Ultimate.',
    color: '#4ade80',
    coverCardId: 57,
    cards: [
      ...repeat(56, 3),  // Larvae Moth
      ...repeat(72, 3),  // Cocoon of Evolution
      ...repeat(278, 3), // Petit Moth
      ...repeat(50, 3),  // Basic Insect
      ...repeat(52, 2),  // Hercules Beetle
      ...repeat(480, 2), // Kuwagata α
      ...repeat(533, 2), // Kwagar Hercules
      ...repeat(696, 2), // Javelin Beetle Pact (Ritual)
      ...repeat(57, 1),  // Great Moth
      ...repeat(8, 2),   // Mushroom Man
      ...repeat(75, 2),  // Man-eating Plant
      ...repeat(305, 2), // Laser Cannon Armor
      ...repeat(657, 1), // Megamorph
      ...repeat(330, 3), // Forest
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(349, 1), // Spellbinding Circle
      ...repeat(341, 1), // Soul of the Pure
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(683, 2), // Bear Trap
    ],
  },
  {
    id: 'dinosaurs',
    name: 'Dinosaurios',
    character: 'Rex',
    theme: 'Dinosaur / Wasteland',
    description: 'Two-Headed King Rex + Crawling Dragon #2 → Bracchio-raidus (Mod 15).',
    color: '#f59e0b',
    coverCardId: 32,
    cards: [
      ...repeat(32, 3),  // Two-headed King Rex
      ...repeat(81, 3),  // Crawling Dragon #2
      ...repeat(11, 3),  // Sword Arm of Dragon
      ...repeat(79, 3),  // Megazowler
      ...repeat(80, 3),  // Uraby
      ...repeat(94, 3),  // Crawling Dragon
      ...repeat(9, 2),   // Shadow Specter
      ...repeat(3, 2),   // Hitotsu-me Giant
      ...repeat(425, 2), // Thunder Dragon
      ...repeat(326, 2), // Raise Body Heat
      ...repeat(308, 2), // Beast Fangs
      ...repeat(657, 1), // Megamorph
      ...repeat(331, 3), // Wasteland
      ...repeat(661, 1), // Crush Card
      ...repeat(337, 1), // Raigeki
      ...repeat(347, 2), // Tremendous Fire
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 2), // Invisible Wire
    ],
  },
  {
    id: 'yami',
    name: 'Oscuridad',
    character: 'Yugi',
    theme: 'Spellcaster / Fiend',
    description: 'Dark Magician, Summoned Skull, Ritual de Chaos y Skull Knight (Mod 15).',
    color: '#c084fc',
    coverCardId: 35,
    cards: [
      ...repeat(35, 3),  // Dark Magician
      ...repeat(22, 3),  // Summoned Skull
      ...repeat(162, 3), // Tainted Wisdom
      ...repeat(175, 3), // Ancient Brain
      ...repeat(2, 2),   // Mystical Elf
      ...repeat(6, 2),   // Feral Imp
      ...repeat(16, 2),  // Time Wizard
      ...repeat(7, 2),   // Winged Dragon #1 (ritual tribute)
      ...repeat(417, 2), // Blast Juggler (ritual tribute)
      ...repeat(721, 1), // Dark Magic Ritual
      ...repeat(377, 2), // Ryu-kishin Powered
      ...repeat(303, 2), // Dark Energy
      ...repeat(657, 1), // Megamorph
      ...repeat(335, 3), // Yami
      ...repeat(337, 1), // Raigeki
      ...repeat(336, 1), // Dark Hole
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(349, 1), // Spellbinding Circle
      ...repeat(342, 1), // Dian Keto
      ...repeat(686, 1), // Widespread Ruin
      ...repeat(685, 1), // Acid Trap Hole
      ...repeat(689, 1), // Reverse Trap
    ],
  },
  {
    id: 'aqua',
    name: 'Océano',
    character: 'Mako',
    theme: 'Aqua / Fish / Umi',
    description: 'Monstruos marinos, Thunder con Umi y Ritual de Fortress Whale.',
    color: '#22d3ee',
    coverCardId: 73,
    cards: [
      ...repeat(73, 3),  // Kairyu-Shin
      ...repeat(443, 3), // Sea King Dragon
      ...repeat(448, 3), // Spike Seadra
      ...repeat(436, 2), // White Dolphin (ritual tribute)
      ...repeat(441, 2), // Mech Bass (ritual tribute)
      ...repeat(542, 2), // Misairuzame (ritual tribute)
      ...repeat(700, 2), // Fortress Whale's Oath (Ritual)
      ...repeat(89, 2),  // Catapult Turtle
      ...repeat(449, 2), // 30,000-Year White Turtle
      ...repeat(451, 2), // Kanikabuto
      ...repeat(425, 2), // Thunder Dragon
      ...repeat(328, 2), // Power of Kaishin
      ...repeat(657, 1), // Megamorph
      ...repeat(334, 3), // Umi
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 1), // Swords of Revealing Light
      ...repeat(341, 2), // Soul of the Pure
      ...repeat(346, 1), // Ookazi
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 2), // Invisible Wire
    ],
  },
  {
    id: 'mod15_special',
    name: 'Combos',
    character: 'Pegasus',
    theme: 'Combos Mod 15',
    description: 'BEWD/Cosmo/Zera + Elegant Egotist y Millennium Golem → Kazejin, Suijin, Sanga.',
    color: '#facc15',
    coverCardId: 371,
    cards: [
      ...repeat(1, 2),   // Blue-eyes White Dragon
      ...repeat(318, 3), // Elegant Egotist
      ...repeat(638, 2), // Queen of Autumn Leaves (+ Egotist -> Cosmo Queen)
      ...repeat(377, 2), // Ryu-kishin Powered (+ Egotist -> Zera The Mant)
      ...repeat(571, 2), // B. Dragon Jungle King (+ Egotist -> Tri-horned Dragon)
      ...repeat(453, 3), // Millennium Golem
      ...repeat(335, 2), // Yami (+ Golem -> Kazejin)
      ...repeat(334, 2), // Umi (+ Golem -> Suijin)
      ...repeat(337, 2), // Raigeki (+ Golem -> Sanga of the Thunder)
      ...repeat(33, 2),  // Judge Man (+ Golem -> Sengenjin)
      ...repeat(667, 1), // Gate Guardian Ritual
      ...repeat(234, 2), // Beautiful Headhuntress
      ...repeat(299, 2), // Sonic Maid (+ Headhuntress -> Warrior of Tradition)
      ...repeat(95, 2),  // Crass Clown
      ...repeat(120, 2), // Dream Clown (+ Crass Clown -> Bickuribox)
      ...repeat(62, 1),  // Harpie Lady (+ Egotist -> Harpie Lady Sisters)
      ...repeat(315, 1), // Dragon Treasure
      ...repeat(657, 2), // Megamorph
      ...repeat(348, 1), // Swords of Revealing Light
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(685, 2), // Acid Trap Hole
    ],
  },
];

export const DECK_BY_ID = new Map<string, DeckDefinition>(
  STARTER_DECKS.map((d) => [d.id, d])
);

export function getDeckSummaries(): DeckSummary[] {
  return STARTER_DECKS.map((d) => ({
    id: d.id,
    name: d.name,
    character: d.character,
    theme: d.theme,
    description: d.description,
    color: d.color,
    coverCardId: d.coverCardId,
    cardCount: d.cards.length,
  }));
}
