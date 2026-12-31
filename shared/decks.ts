import type { DeckDefinition, DeckSummary } from './types';

function repeat(id: number, count: number): number[] {
  return Array.from({ length: count }, () => id);
}

/**
 * Every deck climbs the same way: weak cards that fuse into a decent one, and that one into a giant.
 * The notes beside the cards tell how. docs/mazos-y-rivales.md has the numbers.
 */
export const STARTER_DECKS: DeckDefinition[] = [
  {
    id: 'dragons',
    rivalName: 'Seto Kaiba',
    color: '#38bdf8',
    coverCardId: 555,
    bosses: [380, 380, 1, 1, 657, 657, 315], // Two Ultimate Dragons, two Blue-eyes, two Megamorphs, Dragon Treasure
    cards: [
      ...repeat(1, 1), // Blue-eyes White Dragon
      ...repeat(82, 1), // Red-eyes B. Dragon
      ...repeat(712, 1), // Meteor Dragon (+ Red-eyes B. Dragon -> Meteor B. Dragon)
      ...repeat(318, 2), // Elegant Egotist (+ Blue-eyes White Dragon -> Blue-eyes Ultimate Dragon)
      ...repeat(571, 1), // B. Dragon Jungle King (+ Elegant Egotist -> Tri-horned Dragon)
      ...repeat(555, 2), // Tyhone #2 (+ Blackland Fire Dragon -> Red-eyes B. Dragon)
      ...repeat(10, 2), // Blackland Fire Dragon
      ...repeat(4, 2), // Baby Dragon
      ...repeat(7, 2), // Winged Dragon #1
      ...repeat(39, 2), // Curse of Dragon
      ...repeat(31, 2), // Koumori Dragon
      ...repeat(200, 1), // Petit Dragon
      ...repeat(425, 1), // Thunder Dragon (+ any dragon -> Twin-headed Thunder Dragon)
      ...repeat(16, 2), // Time Wizard (+ any dragon -> Thousand Dragon)
      ...repeat(315, 2), // Dragon Treasure
      ...repeat(332, 2), // Mountain
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(347, 1), // Tremendous Fire
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(685, 2), // Acid Trap Hole
      ...repeat(680, 1), // Curse of Tri-Horned Dragon
      ...repeat(6, 1), // Feral Imp
      ...repeat(47, 1), // Torike
      ...repeat(689, 1), // Reverse Trap
      ...repeat(343, 1), // Sparks
    ],
  },
  {
    id: 'insects',
    rivalName: 'Weevil Underwood',
    color: '#4ade80',
    coverCardId: 56, // Larvae Moth
    bosses: [67, 67, 67], // Three Perfectly Ultimate Great Moths
    cards: [
      ...repeat(56, 3), // Larvae Moth (+ Cocoon of Evolution -> Great Moth)
      ...repeat(72, 3), // Cocoon of Evolution (+ Great Moth -> Perfectly Ultimate Great Moth)
      ...repeat(50, 2), // Basic Insect
      ...repeat(52, 3), // Hercules Beetle (+ Cocoon of Evolution -> Javelin Beetle)
      ...repeat(480, 3), // Kuwagata α
      ...repeat(533, 3), // Kwagar Hercules
      ...repeat(57, 2), // Great Moth
      ...repeat(305, 2), // Laser Cannon Armor
      ...repeat(657, 2), // Megamorph
      ...repeat(330, 2), // Forest
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(341, 1), // Soul of the Pure
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(614, 2), // Hunter Spider
      ...repeat(55, 2), // Giant Flea
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(696, 1), // Javelin Beetle Pact
      ...repeat(344, 1), // Hinotama
      ...repeat(346, 1), // Ookazi
      ...repeat(688, 1), // Bad Reaction to Simochi
    ],
  },
  {
    id: 'dinosaurs',
    rivalName: 'Rex Raptor',
    color: '#f59e0b',
    coverCardId: 509, // Bracchio-raidus
    bosses: [705], // Tri-horned Dragon
    cards: [
      ...repeat(32, 3), // Two-headed King Rex
      ...repeat(81, 3), // Crawling Dragon #2 (+ Two-headed King Rex -> Bracchio-raidus)
      ...repeat(11, 3), // Sword Arm of Dragon
      ...repeat(79, 3), // Megazowler
      ...repeat(80, 1), // Uraby
      ...repeat(509, 1), // Bracchio-raidus
      ...repeat(94, 2), // Crawling Dragon
      ...repeat(425, 3), // Thunder Dragon (+ any big reptile -> Twin-headed Thunder Dragon)
      ...repeat(16, 2), // Time Wizard (+ any big reptile -> Thousand Dragon)
      ...repeat(326, 2), // Raise Body Heat
      ...repeat(657, 1), // Megamorph
      ...repeat(331, 2), // Wasteland
      ...repeat(661, 1), // Crush Card
      ...repeat(337, 1), // Raigeki
      ...repeat(347, 1), // Tremendous Fire
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 1), // Invisible Wire
      ...repeat(345, 1), // Final Flame
      ...repeat(680, 1), // Curse of Tri-Horned Dragon
      ...repeat(6, 1), // Feral Imp
      ...repeat(47, 1), // Torike
      ...repeat(571, 1), // B. Dragon Jungle King
      ...repeat(82, 1), // Red-eyes B. Dragon
      ...repeat(712, 1), // Meteor Dragon
      ...repeat(687, 1), // Goblin Fan
    ],
  },
  {
    id: 'yami',
    rivalName: 'Yugi Muto',
    color: '#c084fc',
    coverCardId: 83, // Castle of Dark Illusions: the sign on it reads "yami"
    bosses: [364, 364, 35, 657, 337], // Black Luster Soldier twice, Dark Magician, Megamorph, Raigeki
    cards: [
      ...repeat(35, 1), // Dark Magician
      ...repeat(22, 1), // Summoned Skull
      ...repeat(162, 3), // Tainted Wisdom (+ Ancient Brain -> Skull Knight)
      ...repeat(175, 3), // Ancient Brain
      ...repeat(85, 2), // King of Yamimakai
      ...repeat(6, 1), // Feral Imp
      ...repeat(83, 1), // Castle of Dark Illusions
      ...repeat(16, 2), // Time Wizard (+ Winged Dragon -> Thousand Dragon)
      ...repeat(7, 2), // Winged Dragon #1
      ...repeat(417, 1), // Blast Juggler
      ...repeat(721, 1), // Dark Magic Ritual
      ...repeat(377, 2), // Ryu-kishin Powered
      ...repeat(103, 1), // Job-Change Mirror (+ any fiend -> Summoned Skull)
      ...repeat(303, 1), // Dark Energy
      ...repeat(657, 1), // Megamorph
      ...repeat(335, 3), // Yami
      ...repeat(337, 1), // Raigeki
      ...repeat(336, 1), // Dark Hole
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(349, 1), // Spellbinding Circle
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(686, 1), // Widespread Ruin
      ...repeat(685, 1), // Acid Trap Hole
      ...repeat(689, 1), // Reverse Trap
      ...repeat(526, 1), // Neck Hunter
      ...repeat(102, 1), // Mask of Darkness
      ...repeat(82, 1), // Red-eyes B. Dragon (+ Summoned Skull -> B. Skull Dragon)
      ...repeat(346, 1), // Ookazi
      ...repeat(343, 1), // Sparks
    ],
  },
  {
    id: 'aqua',
    rivalName: 'Mako Tsunami',
    color: '#22d3ee',
    coverCardId: 73,
    bosses: [710, 718, 657], // Crab Turtle, Fortress Whale, Megamorph
    cards: [
      ...repeat(73, 3), // Kairyu-Shin
      ...repeat(443, 3), // Sea King Dragon
      ...repeat(448, 3), // Spike Seadra
      ...repeat(436, 2), // White Dolphin
      ...repeat(441, 2), // Mech Bass
      ...repeat(542, 2), // Misairuzame
      ...repeat(700, 1), // Fortress Whale's Oath
      ...repeat(425, 3), // Thunder Dragon (+ any sea serpent -> Twin-headed Thunder Dragon)
      ...repeat(16, 1), // Time Wizard (+ any sea serpent -> Thousand Dragon)
      ...repeat(200, 1), // Petit Dragon (+ any sea creature -> Spike Seadra)
      ...repeat(328, 2), // Power of Kaishin
      ...repeat(657, 1), // Megamorph
      ...repeat(334, 2), // Umi
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 1), // Swords of Revealing Light
      ...repeat(341, 2), // Soul of the Pure
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 1), // Invisible Wire
      ...repeat(442, 1), // Aqua Dragon
      ...repeat(710, 1), // Crab Turtle
      ...repeat(82, 1), // Red-eyes B. Dragon
      ...repeat(712, 1), // Meteor Dragon
      ...repeat(344, 1), // Hinotama
      ...repeat(345, 1), // Final Flame
      ...repeat(688, 1), // Bad Reaction to Simochi
    ],
  },
  {
    id: 'warriors',
    rivalName: 'Joey Wheeler',
    color: '#facc15',
    coverCardId: 364, // Black Luster Soldier
    bosses: [713, 713, 713, 82, 657, 337], // Three Meteor B. Dragons, Red-eyes B. Dragon, Megamorph, Raigeki
    cards: [
      ...repeat(15, 2), // Flame Swordsman
      ...repeat(38, 2), // Gaia the Fierce Knight (+ Curse of Dragon -> Gaia the Dragon Champion)
      ...repeat(78, 2), // Axe Raider
      ...repeat(127, 2), // Ansatsu
      ...repeat(41, 2), // Celtic Guardian
      ...repeat(4, 3), // Baby Dragon (+ any warrior -> Sword Arm of Dragon)
      ...repeat(425, 3), // Thunder Dragon (+ any dragon -> Twin-headed Thunder Dragon)
      ...repeat(16, 2), // Time Wizard (+ any dragon -> Thousand Dragon)
      ...repeat(301, 1), // Legendary Sword
      ...repeat(651, 1), // Kunai with Chain
      ...repeat(654, 1), // Salamandra
      ...repeat(657, 1), // Megamorph
      ...repeat(333, 2), // Sogen
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 1), // Swords of Revealing Light
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 1), // Invisible Wire
      ...repeat(670, 1), // Black Luster Ritual
      ...repeat(27, 1), // Beaver Warrior
      ...repeat(58, 1), // Kuriboh
      ...repeat(39, 3), // Curse of Dragon
      ...repeat(82, 1), // Red-eyes B. Dragon
      ...repeat(712, 1), // Meteor Dragon
      ...repeat(346, 1), // Ookazi
      ...repeat(345, 1), // Final Flame
      ...repeat(689, 1), // Reverse Trap
    ],
  },
  {
    id: 'fairies',
    rivalName: 'Téa Gardner',
    color: '#f9a8d4',
    coverCardId: 608,
    bosses: [358], // Seiyaryu
    cards: [
      ...repeat(90, 3), // Gyakutenno Megami
      ...repeat(582, 2), // Dark Witch
      ...repeat(126, 1), // Orion the Battle King
      ...repeat(109, 2), // Goddess with the Third Eye
      ...repeat(592, 1), // Muse-A
      ...repeat(429, 2), // Goddess of Whim
      ...repeat(608, 1), // Shining Friendship
      ...repeat(489, 2), // Barrel Lily (+ any goddess -> Queen of Autumn Leaves)
      ...repeat(511, 1), // Bean Soldier
      ...repeat(638, 1), // Queen of Autumn Leaves
      ...repeat(318, 3), // Elegant Egotist (+ Queen of Autumn Leaves -> Cosmo Queen)
      ...repeat(74, 2), // Giant Soldier of Stone (+ any goddess -> Mystical Sand)
      ...repeat(312, 2), // Silver Bow and Arrow
      ...repeat(657, 2), // Megamorph
      ...repeat(659, 1), // Winged Trumpeter
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(686, 1), // Widespread Ruin
      ...repeat(685, 1), // Acid Trap Hole
      ...repeat(698, 1), // Cosmo Queen's Prayer
      ...repeat(266, 1), // Princess of Tsurugi
      ...repeat(635, 1), // Queen's Double
      ...repeat(57, 1), // Great Moth
      ...repeat(72, 1), // Cocoon of Evolution
      ...repeat(343, 1), // Sparks
      ...repeat(345, 1), // Final Flame
      ...repeat(689, 1), // Reverse Trap
    ],
  },
  {
    id: 'machines',
    rivalName: 'Bandit Keith',
    color: '#94a3b8',
    coverCardId: 438, // Metal Fish
    bosses: [392, 657, 337], // Metalzoa, Megamorph, Raigeki
    cards: [
      ...repeat(407, 3), // Machine King
      ...repeat(645, 2), // Royal Guard
      ...repeat(409, 2), // Metal Dragon
      ...repeat(415, 2), // Mechanicalchacer
      ...repeat(512, 3), // Cannon Soldier
      ...repeat(412, 3), // Giga-tech Wolf (+ Cannon Soldier -> Labyrinth Tank)
      ...repeat(425, 2), // Thunder Dragon (+ Metal Dragon -> Twin-headed Thunder Dragon)
      ...repeat(325, 2), // Machine Conversion Factory
      ...repeat(657, 1), // Megamorph
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(347, 2), // Tremendous Fire
      ...repeat(340, 1), // Goblin's Secret Remedy
      ...repeat(686, 3), // Widespread Ruin
      ...repeat(658, 2), // Metalmorph (+ Zoa -> Metalzoa)
      ...repeat(391, 1), // Zoa
      ...repeat(438, 1), // Metal Fish
      ...repeat(695, 1), // Puppet Ritual
      ...repeat(166, 1), // Mysterious Puppeteer
      ...repeat(405, 1), // Saber Slasher
      ...repeat(416, 1), // Blocker
      ...repeat(82, 1), // Red-eyes B. Dragon
      ...repeat(712, 1), // Meteor Dragon
      ...repeat(689, 1), // Reverse Trap
    ],
  },
  {
    id: 'zombies',
    rivalName: 'Bonz',
    color: '#a3e635',
    coverCardId: 97,
    bosses: [217, 217], // B. Skull Dragon twice
    cards: [
      ...repeat(99, 3), // Pumpking the King of Ghosts
      ...repeat(97, 3), // Dragon Zombie (or any zombie + a small dragon)
      ...repeat(368, 1), // Shadow Ghoul
      ...repeat(96, 1), // Armored Zombie
      ...repeat(98, 1), // Clown Zombie
      ...repeat(200, 3), // Petit Dragon
      ...repeat(425, 3), // Thunder Dragon (+ Dragon Zombie -> Twin-headed Thunder Dragon)
      ...repeat(16, 2), // Time Wizard (+ Dragon Zombie -> Thousand Dragon)
      ...repeat(322, 1), // Violet Crystal
      ...repeat(303, 1), // Dark Energy
      ...repeat(657, 1), // Megamorph
      ...repeat(331, 2), // Wasteland
      ...repeat(337, 1), // Raigeki
      ...repeat(336, 1), // Dark Hole
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(340, 1), // Goblin's Secret Remedy
      ...repeat(686, 3), // Widespread Ruin
      ...repeat(661, 1), // Crush Card
      ...repeat(699, 1), // Revival of Skeleton Rider
      ...repeat(146, 1), // Temple of Skulls
      ...repeat(479, 1), // Cockroach Knight
      ...repeat(485, 1), // Korogashi
      ...repeat(22, 1), // Summoned Skull
      ...repeat(82, 1), // Red-eyes B. Dragon
      ...repeat(345, 1), // Final Flame
      ...repeat(347, 1), // Tremendous Fire
      ...repeat(688, 1), // Bad Reaction to Simochi
    ],
  },
  {
    id: 'beasts',
    rivalName: 'Tristan Taylor',
    color: '#fb923c',
    coverCardId: 714, // Firewing Pegasus
    bosses: [703, 657], // Sengenjin, Megamorph
    cards: [
      ...repeat(403, 1), // Leogun
      ...repeat(575, 1), // Ancient One of the Deep Forest
      ...repeat(487, 1), // Flower Wolf
      ...repeat(68, 1), // Garoozis
      ...repeat(26, 2), // Battle Ox
      ...repeat(91, 1), // Mystic Horseman
      ...repeat(404, 1), // Tatsunootoshigo
      ...repeat(198, 3), // Happy Lover (+ any beast -> Garvas)
      ...repeat(33, 3), // Judge Man
      ...repeat(453, 3), // Millennium Golem (+ Judge Man -> Sengenjin)
      ...repeat(308, 2), // Beast Fangs
      ...repeat(319, 1), // Mystical Moon
      ...repeat(657, 1), // Megamorph
      ...repeat(330, 2), // Forest
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(341, 1), // Soul of the Pure
      ...repeat(686, 1), // Widespread Ruin
      ...repeat(714, 1), // Firewing Pegasus
      ...repeat(661, 1), // Crush Card
      ...repeat(318, 1), // Elegant Egotist
      ...repeat(571, 1), // B. Dragon Jungle King
      ...repeat(673, 1), // War-lion Ritual
      ...repeat(201, 1), // Frenzied Panda
      ...repeat(483, 1), // Garvas
      ...repeat(82, 1), // Red-eyes B. Dragon
      ...repeat(712, 1), // Meteor Dragon
      ...repeat(345, 1), // Final Flame
      ...repeat(346, 1), // Ookazi
      ...repeat(687, 1), // Goblin Fan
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
      ...repeat(637, 3), // Trent
      ...repeat(511, 2), // Bean Soldier
      ...repeat(489, 1), // Barrel Lily
      ...repeat(180, 1), // Arlownay
      ...repeat(429, 2), // Goddess of Whim (+ any plant -> Queen of Autumn Leaves)
      ...repeat(310, 2), // Vile Germs
      ...repeat(657, 1), // Megamorph
      ...repeat(330, 2), // Forest
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(686, 3), // Widespread Ruin
      ...repeat(571, 2), // B. Dragon Jungle King
      ...repeat(200, 1), // Petit Dragon (+ any plant -> B. Dragon Jungle King)
      ...repeat(266, 1), // Princess of Tsurugi
      ...repeat(318, 2), // Elegant Egotist (+ Queen of Autumn Leaves -> Cosmo Queen)
      ...repeat(698, 1), // Cosmo Queen's Prayer
      ...repeat(635, 1), // Queen's Double
      ...repeat(57, 1), // Great Moth
      ...repeat(72, 1), // Cocoon of Evolution
      ...repeat(343, 1), // Sparks
      ...repeat(347, 1), // Tremendous Fire
      ...repeat(688, 1), // Bad Reaction to Simochi
    ],
  },
  {
    id: 'rocks',
    rivalName: 'Shadi',
    color: '#d6a77a',
    coverCardId: 453,
    bosses: [374, 374, 657], // Gate Guardian twice, Megamorph
    cards: [
      ...repeat(453, 3), // Millennium Golem
      ...repeat(426, 1), // Stone D.
      ...repeat(632, 2), // Stone Ogre Grotto
      ...repeat(454, 2), // Destroyer Golem
      ...repeat(74, 3), // Giant Soldier of Stone
      ...repeat(200, 3), // Petit Dragon (+ a small rock -> Stone D.)
      ...repeat(425, 3), // Thunder Dragon (+ Stone D. -> Twin-headed Thunder Dragon)
      ...repeat(33, 2), // Judge Man (+ Millennium Golem -> Sengenjin)
      ...repeat(517, 1), // Sand Stone
      ...repeat(324, 3), // Invigoration
      ...repeat(668, 1), // Bright Castle
      ...repeat(331, 2), // Wasteland
      ...repeat(337, 1), // Raigeki
      ...repeat(348, 2), // Swords of Revealing Light
      ...repeat(347, 1), // Tremendous Fire
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(684, 1), // Invisible Wire
      ...repeat(667, 1), // Gate Guardian Ritual
      ...repeat(371, 1), // Sanga of the Thunder
      ...repeat(372, 1), // Kazejin
      ...repeat(373, 1), // Suijin
      ...repeat(689, 1), // Reverse Trap
      ...repeat(344, 1), // Hinotama
    ],
  },
  {
    id: 'wings',
    rivalName: 'Mai Valentine',
    color: '#a78bfa',
    coverCardId: 636, // Blue-winged Crown
    bosses: [386, 657, 337], // Harpie's Pet Dragon, Megamorph, Raigeki
    cards: [
      ...repeat(62, 3), // Harpie Lady
      ...repeat(4, 3), // Baby Dragon (+ Harpie Lady -> Harpie's Pet Dragon)
      ...repeat(425, 3), // Thunder Dragon (+ any dragon -> Twin-headed Thunder Dragon)
      ...repeat(291, 1), // Fireyarou (+ any bird -> Crimson Sunbird)
      ...repeat(521, 1), // Skullbird
      ...repeat(317, 1), // Cyber Shield
      ...repeat(522, 2), // Monstrous Bird
      ...repeat(467, 1), // Crimson Sunbird
      ...repeat(63, 1), // Harpie Lady Sisters
      ...repeat(465, 1), // Punished Eagle
      ...repeat(318, 2), // Elegant Egotist
      ...repeat(657, 2), // Megamorph
      ...repeat(332, 2), // Mountain
      ...repeat(337, 1), // Raigeki
      ...repeat(672, 1), // Harpie's Feather Duster
      ...repeat(348, 1), // Swords of Revealing Light
      ...repeat(686, 3), // Widespread Ruin
      ...repeat(16, 1), // Time Wizard
      ...repeat(636, 1), // Blue-winged Crown
      ...repeat(666, 1), // Yamadron Ritual
      ...repeat(29, 1), // Mountain Warrior
      ...repeat(31, 1), // Koumori Dragon
      ...repeat(101, 1), // Wings of Wicked Flame
      ...repeat(82, 1), // Red-eyes B. Dragon
      ...repeat(712, 1), // Meteor Dragon
      ...repeat(343, 1), // Sparks
      ...repeat(347, 1), // Tremendous Fire
      ...repeat(687, 1), // Goblin Fan
    ],
  },
  {
    id: 'spellcasters',
    rivalName: 'Arkana',
    color: '#818cf8',
    coverCardId: 42, // Illusionist Faceless Mage
    bosses: [722, 35, 657, 337], // Magician of Black Chaos, Dark Magician, Megamorph, Raigeki
    cards: [
      // The five pieces of Exodia win the duel when they meet in the hand
      ...repeat(17, 1), // Right Leg of the Forbidden One
      ...repeat(18, 1), // Left Leg of the Forbidden One
      ...repeat(19, 1), // Right Arm of the Forbidden One
      ...repeat(20, 1), // Left Arm of the Forbidden One
      ...repeat(21, 1), // Exodia the Forbidden
      ...repeat(551, 2), // Dark Elf
      ...repeat(532, 2), // Gemini Elf
      ...repeat(707, 1), // Skull Knight
      ...repeat(42, 1), // Illusionist Faceless Mage
      ...repeat(387, 2), // Mystic Lamp (+ any spellcaster -> Lord of the Lamp)
      ...repeat(103, 2), // Job-Change Mirror (+ Lord of the Lamp -> Summoned Skull)
      ...repeat(323, 1), // Book of Secret Arts
      ...repeat(657, 1), // Megamorph
      ...repeat(335, 2), // Yami
      ...repeat(337, 1), // Raigeki
      ...repeat(336, 1), // Dark Hole
      ...repeat(348, 1), // Swords of Revealing Light
      ...repeat(342, 1), // Dian Keto the Cure Master
      ...repeat(669, 1), // Shadow Spell
      ...repeat(686, 2), // Widespread Ruin
      ...repeat(661, 1), // Crush Card
      ...repeat(4, 2), // Baby Dragon
      ...repeat(16, 2), // Time Wizard (+ Baby Dragon -> Thousand Dragon)
      ...repeat(721, 1), // Dark Magic Ritual
      ...repeat(7, 1), // Winged Dragon #1
      ...repeat(35, 1), // Dark Magician
      ...repeat(417, 1), // Blast Juggler
      ...repeat(22, 1), // Summoned Skull
      ...repeat(82, 1), // Red-eyes B. Dragon
      ...repeat(346, 1), // Ookazi
      ...repeat(343, 1), // Sparks
      ...repeat(689, 1), // Reverse Trap
    ],
  },
  {
    id: 'fiends',
    rivalName: 'Yami Bakura',
    color: '#ef4444',
    coverCardId: 360, // Zera The Mant
    bosses: [360, 22, 657, 337], // Zera The Mant, Summoned Skull, Megamorph, Raigeki
    cards: [
      ...repeat(22, 1), // Summoned Skull
      ...repeat(377, 3), // Ryu-kishin Powered
      ...repeat(318, 2), // Elegant Egotist (+ Ryu-kishin Powered -> Zera The Mant)
      ...repeat(103, 2), // Job-Change Mirror (+ any fiend -> Summoned Skull)
      ...repeat(85, 2), // King of Yamimakai
      ...repeat(298, 1), // Wicked Dragon with the Ersatz Head
      ...repeat(379, 1), // La Jinn the Mystical Genie
      ...repeat(523, 1), // The Bistro Butcher
      ...repeat(204, 1), // Mabarrel
      ...repeat(526, 1), // Neck Hunter
      ...repeat(281, 2), // Mystic Clown
      ...repeat(401, 1), // Ushi Oni
      ...repeat(6, 2), // Feral Imp
      ...repeat(25, 2), // Horn Imp
      ...repeat(303, 2), // Dark Energy
      ...repeat(657, 1), // Megamorph
      ...repeat(335, 2), // Yami
      ...repeat(337, 1), // Raigeki
      ...repeat(336, 1), // Dark Hole
      ...repeat(348, 1), // Swords of Revealing Light
      ...repeat(669, 1), // Shadow Spell
      ...repeat(686, 3), // Widespread Ruin
      ...repeat(684, 1), // Invisible Wire
      ...repeat(671, 1), // Zera Ritual
      ...repeat(82, 1), // Red-eyes B. Dragon
      ...repeat(347, 1), // Tremendous Fire
      ...repeat(344, 1), // Hinotama
      ...repeat(688, 1), // Bad Reaction to Simochi
    ],
  },
];

export const DECK_BY_ID = new Map<string, DeckDefinition>(
  STARTER_DECKS.map((d) => [d.id, d])
);

/** Rivals from the easiest to the hardest, measured in thousands of simulated duels. They are met in this order. */
export const RIVAL_LADDER = [
  'fairies',
  'wings',
  'aqua',
  'plants',
  'dinosaurs',
  'beasts',
  'fiends',
  'machines',
  'spellcasters',
  'zombies',
  'yami',
  'insects',
  'rocks',
  'warriors',
  'dragons',
];

export function getDeckSummaries(): DeckSummary[] {
  return STARTER_DECKS.map(({ id, color, coverCardId, rivalName }) => ({ id, color, coverCardId, rivalName }));
}
