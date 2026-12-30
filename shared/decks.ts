import type { DeckDefinition, DeckSummary } from './types';

function repeat(id: number, count: number): number[] {
  return Array.from({ length: count }, () => id);
}

export const STARTER_DECKS: DeckDefinition[] = [
  {
    id: 'dragons',
    rivalName: 'Seto Kaiba',
    color: '#38bdf8',
    coverCardId: 555,
    bosses: [380, 1], // Blue-eyes Ultimate Dragon and a second Blue-eyes
    cards: [
      ...repeat(1, 1), // Blue-eyes White Dragon
      ...repeat(82, 1), // Red-eyes B. Dragon
      ...repeat(712, 1), // Meteor Dragon (+ Red-eyes -> Meteor B. Dragon)
      ...repeat(318, 1), // Elegant Egotist (+ Blue-eyes White Dragon -> Blue-eyes Ultimate Dragon)
      ...repeat(4, 2),   // Baby Dragon
      ...repeat(7, 2),   // Winged Dragon #1
      ...repeat(10, 2),  // Blackland Fire Dragon
      ...repeat(39, 2),  // Curse of Dragon
      ...repeat(425, 1), // Thunder Dragon
      ...repeat(555, 2), // Tyhone #2
      ...repeat(571, 1), // B. Dragon Jungle King (with Egotist -> Tri-horned Dragon!)
      ...repeat(315, 2), // Dragon Treasure
      ...repeat(332, 2), // Mountain
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(347, 1), // Tremendous Fire
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(685, 2), // Acid Trap Hole
      ...repeat(684, 1), // Invisible Wire
      ...repeat(31, 2),  // Koumori Dragon
      ...repeat(561, 1), // Lesser Dragon
      ...repeat(200, 2), // Petit Dragon
      ...repeat(29, 1), // Mountain Warrior
      ...repeat(101, 1), // Wings of Wicked Flame
      ...repeat(666, 1), // Yamadron Ritual
      ...repeat(344, 1), // Hinotama
      ...repeat(345, 1), // Final Flame
    ],
  },
  {
    id: 'insects',
    rivalName: 'Weevil Underwood',
    color: '#4ade80',
    coverCardId: 56, // Larvae Moth
    bosses: [67], // Perfectly Ultimate Great Moth
    cards: [
      ...repeat(56, 3),  // Larvae Moth
      ...repeat(72, 3),  // Cocoon of Evolution
      ...repeat(278, 2), // Petit Moth
      ...repeat(50, 3),  // Basic Insect
      ...repeat(52, 2),  // Hercules Beetle
      ...repeat(480, 2), // Kuwagata α
      ...repeat(533, 3), // Kwagar Hercules
      ...repeat(696, 2), // Javelin Beetle Pact (Ritual)
      ...repeat(57, 2),  // Great Moth
      ...repeat(75, 1),  // Man-eating Plant
      ...repeat(305, 2), // Laser Cannon Armor
      ...repeat(657, 1), // Megamorph
      ...repeat(330, 3), // Forest
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(341, 1), // Soul of the Pure
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(683, 2), // Bear Trap
      ...repeat(614, 2), // Hunter Spider
      ...repeat(55, 1),  // Giant Flea
    ],
  },
  {
    id: 'dinosaurs',
    rivalName: 'Rex Raptor',
    color: '#f59e0b',
    coverCardId: 509, // Bracchio-raidus
    bosses: [705], // Tri-horned Dragon
    cards: [
      ...repeat(32, 3),  // Two-headed King Rex
      ...repeat(81, 3),  // Crawling Dragon #2
      ...repeat(11, 3),  // Sword Arm of Dragon
      ...repeat(79, 3),  // Megazowler
      ...repeat(80, 2), // Uraby
      ...repeat(509, 1), // Bracchio-raidus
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
      ...repeat(347, 1), // Tremendous Fire
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 2), // Invisible Wire
      ...repeat(345, 1), // Final Flame
    ],
  },
  {
    id: 'yami',
    rivalName: 'Yugi Muto',
    color: '#c084fc',
    coverCardId: 83, // Castle of Dark Illusions: the sign on it reads "yami"
    bosses: [364, 35], // Black Luster Soldier, Dark Magician
    cards: [
      ...repeat(35, 1),  // Dark Magician
      ...repeat(22, 1),  // Summoned Skull
      ...repeat(162, 3), // Tainted Wisdom
      ...repeat(175, 3), // Ancient Brain
      ...repeat(85, 2),  // King of Yamimakai
      ...repeat(6, 2),   // Feral Imp
      ...repeat(83, 1),  // Castle of Dark Illusions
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
      ...repeat(526, 1), // Neck Hunter
      ...repeat(281, 1), // Mystic Clown
      ...repeat(102, 1), // Mask of Darkness
    ],
  },
  {
    id: 'aqua',
    rivalName: 'Mako Tsunami',
    color: '#22d3ee',
    coverCardId: 73,
    bosses: [710, 718], // Crab Turtle, Fortress Whale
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
      ...repeat(442, 1), // Aqua Dragon
      ...repeat(710, 1), // Crab Turtle
    ],
  },
  {
    id: 'warriors',
    rivalName: 'Joey Wheeler',
    color: '#facc15',
    coverCardId: 364, // Black Luster Soldier
    bosses: [713, 82], // Meteor B. Dragon, Red-eyes B. Dragon
    cards: [
      ...repeat(378, 2), // Swordstalker
      ...repeat(15, 2),  // Flame Swordsman
      ...repeat(12, 1), // Swamp Battleguard
      ...repeat(38, 1), // Gaia the Fierce Knight
      ...repeat(78, 3),  // Axe Raider
      ...repeat(127, 2), // Ansatsu
      ...repeat(41, 3),  // Celtic Guardian
      ...repeat(234, 1), // Beautiful Headhuntress
      ...repeat(299, 2), // Sonic Maid (+ Headhuntress -> Warrior of Tradition)
      ...repeat(293, 1), // Masaki the Legendary Swordsman
      ...repeat(4, 3),   // Baby Dragon
      ...repeat(425, 2), // Thunder Dragon (+ Baby Dragon -> Twin-headed Thunder Dragon)
      ...repeat(301, 2), // Legendary Sword
      ...repeat(651, 2), // Kunai with Chain
      ...repeat(654, 1), // Salamandra
      ...repeat(657, 1), // Megamorph
      ...repeat(333, 3), // Sogen
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 1), // Swords of Revealing Light
      ...repeat(340, 1), // Goblin's Secret Remedy
      ...repeat(686, 1), // Widespread Ruin
      ...repeat(684, 1), // Invisible Wire
      ...repeat(670, 1), // Black Luster Ritual
      ...repeat(27, 1), // Beaver Warrior
      ...repeat(58, 1), // Kuriboh
    ],
  },
  {
    id: 'fairies',
    rivalName: 'Téa Gardner',
    color: '#f9a8d4',
    coverCardId: 608,
    bosses: [358, 35], // Seiyaryu, Dark Magician
    cards: [
      ...repeat(90, 3),  // Gyakutenno Megami
      ...repeat(126, 3), // Orion the Battle King
      ...repeat(582, 3), // Dark Witch
      ...repeat(396, 3), // Ocubeam
      ...repeat(111, 2), // Doma The Angel of Silence
      ...repeat(633, 2), // Winged Egg of New Life
      ...repeat(608, 3), // Shining Friendship
      ...repeat(91, 1),  // Mystic Horseman
      ...repeat(312, 3), // Silver Bow and Arrow
      ...repeat(659, 2), // Winged Trumpeter
      ...repeat(657, 3), // Megamorph
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(341, 2), // Soul of the Pure
      ...repeat(342, 2), // Dian Keto the Cure Master (two of them -> Megamorph)
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 1), // Invisible Wire
      ...repeat(63, 1),  // Harpie Lady Sisters
      ...repeat(198, 1), // Happy Lover
    ],
  },
  {
    id: 'machines',
    rivalName: 'Bandit Keith',
    color: '#94a3b8',
    coverCardId: 438, // Metal Fish
    bosses: [392], // Metalzoa
    cards: [
      ...repeat(407, 3), // Machine King
      ...repeat(645, 3), // Royal Guard
      ...repeat(409, 2), // Metal Dragon
      ...repeat(415, 3), // Mechanicalchacer
      ...repeat(441, 1), // Mech Bass
      ...repeat(438, 1), // Metal Fish
      ...repeat(388, 2), // Pendulum Machine
      ...repeat(423, 2), // Dice Armadillo
      ...repeat(405, 2), // Saber Slasher
      ...repeat(124, 2), // Ancient Tool
      ...repeat(512, 1), // Cannon Soldier
      ...repeat(413, 1), // Cyber Soldier
      ...repeat(325, 2), // Machine Conversion Factory
      ...repeat(305, 2), // Laser Cannon Armor
      ...repeat(657, 1), // Megamorph
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(347, 2), // Tremendous Fire
      ...repeat(340, 1), // Goblin's Secret Remedy
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(685, 1), // Acid Trap Hole
      ...repeat(658, 2), // Metalmorph (+ Zoa -> Metalzoa)
      ...repeat(391, 1), // Zoa
    ],
  },
  {
    id: 'zombies',
    rivalName: 'Bonz',
    color: '#a3e635',
    coverCardId: 97,
    bosses: [217], // B. Skull Dragon
    cards: [
      ...repeat(99, 3),  // Pumpking the King of Ghosts
      ...repeat(97, 3),  // Dragon Zombie
      ...repeat(368, 2), // Shadow Ghoul
      ...repeat(96, 2),  // Armored Zombie
      ...repeat(98, 2),  // Clown Zombie
      ...repeat(30, 3),  // Zombie Warrior
      ...repeat(59, 2),  // Mammoth Graveyard
      ...repeat(10, 2),  // Blackland Fire Dragon
      ...repeat(36, 2),  // The Snake Hair
      ...repeat(241, 2), // Dark Assailant
      ...repeat(322, 1), // Violet Crystal
      ...repeat(303, 2), // Dark Energy
      ...repeat(657, 1), // Megamorph
      ...repeat(331, 3), // Wasteland
      ...repeat(337, 1), // Raigeki
      ...repeat(336, 1), // Dark Hole
      ...repeat(348, 1), // Swords of Revealing Light
      ...repeat(340, 1), // Goblin's Secret Remedy
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 2), // Invisible Wire
      ...repeat(564, 1), // Great Mammoth of Goldfine
      ...repeat(661, 1), // Crush Card
    ],
  },
  {
    id: 'beasts',
    rivalName: 'Tristan Taylor',
    color: '#fb923c',
    coverCardId: 714, // Firewing Pegasus
    bosses: [703], // Sengenjin
    cards: [
      ...repeat(403, 3), // Leogun
      ...repeat(575, 2), // Ancient One of the Deep Forest
      ...repeat(487, 2), // Flower Wolf
      ...repeat(597, 1), // Pale Beast
      ...repeat(404, 1), // Tatsunootoshigo
      ...repeat(528, 1), // Togex
      ...repeat(68, 2),  // Garoozis
      ...repeat(26, 2),  // Battle Ox
      ...repeat(91, 2),  // Mystic Horseman
      ...repeat(65, 1),  // Silver Fang
      ...repeat(607, 2), // Great Bill
      ...repeat(308, 2), // Beast Fangs
      ...repeat(319, 2), // Mystical Moon
      ...repeat(657, 1), // Megamorph
      ...repeat(330, 3), // Forest
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(341, 1), // Soul of the Pure
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(683, 1), // Bear Trap
      ...repeat(714, 1), // Firewing Pegasus
      ...repeat(483, 2), // Garvas
      ...repeat(673, 1), // War-lion Ritual
      ...repeat(201, 1), // Frenzied Panda
      ...repeat(661, 1), // Crush Card
    ],
  },
  {
    id: 'plants',
    rivalName: 'Ishizu Ishtar',
    color: '#34d399',
    coverCardId: 489, // Barrel Lily
    bosses: [708], // Cosmo Queen
    cards: [
      ...repeat(594, 3), // Rose Spectre of Dunn
      ...repeat(638, 3), // Queen of Autumn Leaves
      ...repeat(637, 2), // Trent
      ...repeat(511, 3), // Bean Soldier
      ...repeat(567, 2), // Darkworld Thorns
      ...repeat(489, 1), // Barrel Lily
      ...repeat(180, 3), // Arlownay
      ...repeat(310, 3), // Vile Germs
      ...repeat(657, 2), // Megamorph
      ...repeat(330, 3), // Forest
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 2), // Invisible Wire
      ...repeat(571, 1), // B. Dragon Jungle King
      ...repeat(698, 1), // Cosmo Queen's Prayer
      ...repeat(266, 1), // Princess of Tsurugi
      ...repeat(635, 1), // Queen's Double
      ...repeat(318, 1), // Elegant Egotist (+ Queen of Autumn Leaves -> Cosmo Queen)
      ...repeat(158, 2), // Man Eater
    ],
  },
  {
    id: 'rocks',
    rivalName: 'Shadi',
    color: '#d6a77a',
    coverCardId: 453,
    bosses: [374], // Gate Guardian
    cards: [
      ...repeat(453, 3), // Millennium Golem
      ...repeat(426, 2), // Stone D.
      ...repeat(632, 3), // Stone Ogre Grotto
      ...repeat(454, 3), // Destroyer Golem
      ...repeat(74, 3),  // Giant Soldier of Stone
      ...repeat(456, 1), // Minomushi Warrior
      ...repeat(517, 1), // Sand Stone
      ...repeat(623, 2), // The Thing That Hides In the Mud
      ...repeat(2, 1),   // Mystical Elf
      ...repeat(62, 1), // Harpie Lady
      ...repeat(33, 2), // Judge Man (+ Millennium Golem -> Sengenjin)
      ...repeat(324, 3), // Invigoration
      ...repeat(657, 1), // Megamorph
      ...repeat(668, 1), // Bright Castle
      ...repeat(331, 3), // Wasteland
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(347, 1), // Tremendous Fire
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(685, 2), // Acid Trap Hole
      ...repeat(3, 1), // Hitotsu-me Giant
    ],
  },
  {
    id: 'wings',
    rivalName: 'Mai Valentine',
    color: '#a78bfa',
    coverCardId: 636, // Blue-winged Crown
    bosses: [386, 657], // Harpie's Pet Dragon, Megamorph
    cards: [
      ...repeat(521, 3), // Skullbird
      ...repeat(577, 3), // Crow Goblin
      ...repeat(464, 3), // Wing Eagle
      ...repeat(491, 1), // Peacock
      ...repeat(636, 3), // Blue-winged Crown
      ...repeat(522, 3), // Monstrous Bird
      ...repeat(467, 1), // Crimson Sunbird
      ...repeat(63, 1),  // Harpie Lady Sisters
      ...repeat(62, 2),  // Harpie Lady
      ...repeat(272, 3), // Mavelus
      ...repeat(318, 3), // Elegant Egotist
      ...repeat(657, 1), // Megamorph
      ...repeat(332, 3), // Mountain
      ...repeat(337, 1), // Raigeki
      ...repeat(672, 1), // Harpie's Feather Duster
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(340, 1), // Goblin's Secret Remedy
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 1), // Invisible Wire
      ...repeat(465, 2), // Punished Eagle
    ],
  },
  {
    id: 'spellcasters',
    rivalName: 'Arkana',
    color: '#818cf8',
    coverCardId: 42, // Illusionist Faceless Mage
    bosses: [722, 35], // Magician of Black Chaos, Dark Magician
    cards: [
      // The five pieces of Exodia win the duel when they meet in the hand
      ...repeat(17, 1), // Right Leg of the Forbidden One
      ...repeat(18, 1), // Left Leg of the Forbidden One
      ...repeat(19, 1), // Right Arm of the Forbidden One
      ...repeat(20, 1), // Left Arm of the Forbidden One
      ...repeat(21, 1), // Exodia the Forbidden
      ...repeat(551, 2), // Dark Elf
      ...repeat(532, 3), // Gemini Elf
      ...repeat(495, 1), // Musician King
      ...repeat(106, 1), // Spirit of the Winds
      ...repeat(707, 1), // Skull Knight
      ...repeat(44, 3), // Rogue Doll
      ...repeat(622, 2), // Ill Witch
      ...repeat(42, 1), // Illusionist Faceless Mage
      ...repeat(213, 2), // Aqua Madoor
      ...repeat(619, 2), // Rock Spirit
      ...repeat(323, 3), // Book of Secret Arts
      ...repeat(657, 1), // Megamorph
      ...repeat(335, 3), // Yami
      ...repeat(337, 1), // Raigeki
      ...repeat(336, 1), // Dark Hole
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(669, 1), // Shadow Spell
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 1), // Invisible Wire
      ...repeat(661, 1), // Crush Card
    ],
  },
  {
    id: 'fiends',
    rivalName: 'Yami Bakura',
    color: '#ef4444',
    coverCardId: 360, // Zera The Mant
    bosses: [360, 22], // Zera The Mant, Summoned Skull
    cards: [
      ...repeat(22, 1), // Summoned Skull
      ...repeat(377, 3), // Ryu-kishin Powered
      ...repeat(318, 2), // Elegant Egotist (+ Ryu-kishin Powered -> Zera The Mant)
      ...repeat(671, 1), // Zera Ritual
      ...repeat(85, 2), // King of Yamimakai
      ...repeat(298, 1), // Wicked Dragon with the Ersatz Head
      ...repeat(379, 2), // La Jinn the Mystical Genie
      ...repeat(523, 2), // The Bistro Butcher
      ...repeat(204, 2), // Mabarrel
      ...repeat(526, 2), // Neck Hunter
      ...repeat(281, 2), // Mystic Clown
      ...repeat(401, 1), // Ushi Oni
      ...repeat(6, 2), // Feral Imp
      ...repeat(25, 2), // Horn Imp
      ...repeat(303, 3), // Dark Energy
      ...repeat(657, 1), // Megamorph
      ...repeat(335, 3), // Yami
      ...repeat(337, 1), // Raigeki
      ...repeat(336, 1), // Dark Hole
      ...repeat(348, 1), // Swords of Revealing Light
      ...repeat(669, 1), // Shadow Spell
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 1), // Invisible Wire
      ...repeat(5, 1), // Ryu-kishin
    ],
  },
];

export const DECK_BY_ID = new Map<string, DeckDefinition>(
  STARTER_DECKS.map((d) => [d.id, d])
);

/** Rivals from the easiest to the hardest, measured in thousands of simulated duels. They are met in this order. */
export const RIVAL_LADDER = [
  'wings', 'aqua', 'dinosaurs', 'beasts', 'plants', 'fairies', 'machines', 'fiends',
  'zombies', 'yami', 'insects', 'spellcasters', 'rocks', 'warriors', 'dragons',
];

export function getDeckSummaries(): DeckSummary[] {
  return STARTER_DECKS.map(({ id, color, coverCardId, rivalName }) => ({ id, color, coverCardId, rivalName }));
}
