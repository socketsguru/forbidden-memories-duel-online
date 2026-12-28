import type { RoomErrorCode } from '@shared/protocol';
import type { Terrain, WinReason } from '@shared/types';

/**
 * Every text the player can read. Sentences with variables are functions, so each
 * language can order its words freely. `es` defines the shape other languages must follow.
 */
export const es = {
  common: {
    cancel: 'Cancelar',
  },

  /** Random usernames. Each language decides its own word order. */
  randomName: {
    nouns: [
      'Dragón', 'Faraón', 'Mago', 'Guerrero', 'Titán', 'Fénix', 'Golem', 'Lobo', 'Escarabajo', 'Espectro',
      'Centauro', 'Grifo', 'Kraken', 'Samurái', 'Hechicero', 'Cuervo', 'Minotauro', 'Coloso', 'Chacal', 'Halcón',
    ],
    adjectives: [
      'Audaz', 'Veloz', 'Feroz', 'Astuto', 'Sombrío', 'Dorado', 'Salvaje', 'Místico', 'Implacable', 'Errante',
      'Eterno', 'Legendario', 'Invencible', 'Ancestral', 'Solitario', 'Carmesí', 'Nocturno', 'Valiente', 'Temible',
      'Sagrado',
    ],
    join: (adjective: string, noun: string) => `${noun} ${adjective}`,
  },

  errors: {
    bad_request: 'Algo salió mal. Inténtalo de nuevo.',
    room_not_found: 'Esa sala no existe o ya terminó.',
    room_full: 'Esa sala ya está llena.',
    server_busy: 'El servidor está ocupado. Inténtalo en un momento.',
  } as Record<RoomErrorCode, string>,

  connection: {
    offline: 'No hay conexión con el servidor. Revisa tu internet.',
    lost: 'Ese duelo ya terminó o se perdió la conexión.',
    entering: 'Entrando al duelo…',
    reconnecting: 'Se cortó la conexión. Volviendo a entrar…',
    rejected: 'Esa jugada no se puede hacer ahora',
  },

  lobby: {
    username: 'Tu nombre de usuario',
    usernameHint: 'Así te verán tus rivales',
    rerollName: 'Otro nombre al azar',
    chooseDeck: 'Elige tu mazo',
    joinDuel: 'Entrar al duelo',
    invitedTo: (room: string) => `Te retaron en la sala ${room}`,
    notNow: 'Ahora no',
    vsAi: 'Contra la máquina',
    vsAiHint: 'Empieza ya',
    vsOnline: 'Rival en línea',
    vsOnlineHint: 'Te buscamos uno',
    vsFriend: 'Con un amigo',
    vsFriendHint: 'Por enlace o QR',
    createRoom: 'Crear sala',
    codePlaceholder: 'o código',
    codeLabel: 'Código de sala',
    enter: 'Entrar',
    searching: 'Buscando rival…',
    searchingTime: (seconds: number) => `${seconds} s · El duelo empieza solo`,
    nobodyOnline: 'No hay nadie: jugar contra la máquina',
  },

  waitingRoom: {
    title: 'Invita a tu rival',
    steps: ['Que escanee el código o abra tu enlace.', 'El duelo empieza solo cuando entre.'],
    shareTitle: 'Duelo de Forbidden Memories',
    share: 'Compartir enlace',
    copy: 'Copiar enlace',
    copied: '¡Copiado!',
    waiting: 'Esperando a tu rival…',
  },

  duel: {
    disconnected: 'Sin conexión',
    cannotAttack: 'No puede atacar',
    deckCount: 'Cartas en el mazo',
    rivalHand: 'Cartas en la mano del rival',
    unmute: 'Activar sonido',
    mute: 'Silenciar',
    leave: 'Salir del duelo',
    closeCard: 'Cerrar carta',
    skip: 'Saltar animación',
    hidden: 'Oculta',
  },

  actions: {
    attack: 'Atacar',
    attackHint: (power: number) => `con ${power} de fuerza`,
    defend: 'Defender',
    defendHint: (power: number) => `aguanta ${power}`,
    fuse: (count: number) => `Fusionar ${count} cartas`,
    fuseHint: (card: string, power: number) => `${card} · fuerza ${power}`,
    activate: 'Activar',
    setTrap: 'Colocar trampa',
    keep: 'Guardar',
    noSpace: 'Sin espacio',
    replace: 'Reemplazar',
    pass: 'Pasar',
    endTurn: 'Terminar turno',
    directAttack: 'ATAQUE DIRECTO',
    switchToDefense: 'Defender',
    switchToAttack: 'Atacar',
    starHint: 'Estrella guardiana: +500 contra la estrella que vence',
  },

  guide: {
    finished: 'Duelo terminado',
    rivalGone: (rival: string) => `${rival} se desconectó`,
    rivalGoneHint: (seconds: number) => `Si no vuelve en ${seconds} s, ganas`,
    rivalTurn: (rival: string) => `Turno de ${rival}`,
    aiThinking: 'Está pensando',
    rivalChoosing: 'Está eligiendo su jugada',
    yourTurn: 'Tu turno',
    openField: '¡Campo libre! Ataca directo',
    chooseTarget: 'Toca al enemigo que quieres atacar',
    attacksWith: (card: string) => `Ataca ${card}`,
    endingTurn: 'Terminando tu turno',
    endingTurnHint: 'Toca una carta tuya si aún quieres usarla',
    firstTurn: 'En el primer turno nadie ataca',
    chooseCard: 'Elige una carta de tu mano',
    chooseCardHint: 'Toca dos o más para fusionarlas',
    fusionReady: 'Las cartas con ⚡ se pueden unir',
    fusionReadyHint: 'O elige una sola carta para jugarla',
    boardFull: 'Campo lleno',
    boardFullHint: 'Toca el monstruo tuyo que quieres reemplazar',
    fusion: (card: string) => `Se unen en ${card}`,
    noMatch: 'No combinan',
    noMatchHint: (card: string) => `Solo quedará ${card}`,
    equipHint: 'Toca el monstruo iluminado para equiparlo',
    equipNobody: 'Ningún monstruo tuyo puede usarla todavía',
    missingTributes: (cards: string) => `Te falta en el campo: ${cards}`,
    ritualReady: (card: string) => `Invoca a ${card}`,
  },

  forecast: {
    tie: 'Empate',
    lose: (damage: number) => `Pierdes ${damage}`,
    destroy: 'Destruir',
    destroyWithDamage: (damage: number) => `Destruir −${damage}`,
  },

  banner: {
    duel: '¡DUELO!',
    youStart: 'Empiezas tú',
    rivalStarts: (rival: string) => `Empieza ${rival}`,
    yourTurn: 'TU TURNO',
    rivalTurn: (rival: string) => `TURNO DE ${rival}`,
    noEffect: 'SIN EFECTO',
    terrain: (name: string) => `TERRENO: ${name}`,
    youAreSealed: 'NO PUEDES ATACAR',
    rivalIsSealed: (rival: string) => `${rival} NO PUEDE ATACAR`,
    sealedFor: (turns: number) => `Durante ${turns} turnos`,
  },

  scene: {
    noMatch: 'No combinan',
    fusion: '¡FUSIÓN!',
    attackPower: 'ATK',
    defensePower: 'DEF',
    you: 'TÚ',
    rival: 'RIVAL',
    directAttack: 'Ataque directo',
    yourTrap: '¡TU TRAMPA!',
    rivalTrap: '¡TRAMPA RIVAL!',
  },

  end: {
    victory: '¡VICTORIA!',
    defeat: 'DERROTA',
    rivalLeft: (rival: string) => `${rival} salió de la sala`,
    rivalWantsRematch: (rival: string) => `${rival} quiere la revancha`,
    waitingRival: (rival: string) => `Esperando a ${rival}…`,
    rematch: 'Revancha',
    backHome: 'Volver al inicio',
    won: {
      lp: (rival) => `Dejaste a ${rival} sin puntos de vida`,
      deckout: (rival) => `${rival} se quedó sin cartas`,
      exodia: () => '¡Reuniste a Exodia!',
      surrender: (rival) => `${rival} se rindió`,
      disconnect: (rival) => `${rival} abandonó el duelo`,
    } as Record<WinReason, (rival: string) => string>,
    lost: {
      lp: () => 'Te quedaste sin puntos de vida',
      deckout: () => 'Te quedaste sin cartas',
      exodia: (rival) => `${rival} reunió a Exodia`,
      surrender: () => 'Te rendiste',
      disconnect: () => 'Perdiste la conexión demasiado tiempo',
    } as Record<WinReason, (rival: string) => string>,
  },

  exit: {
    title: '¿Abandonar el duelo?',
    detail: 'Contará como derrota.',
    stay: 'Seguir jugando',
    leave: 'Abandonar',
  },

  effects: {
    equip: (bonus: number) => `+${bonus} a un monstruo compatible`,
    ritual: (tributes: string) => `Sacrifica ${tributes}`,
    heal: (amount: number) => `Recuperas ${amount} puntos de vida`,
    burn: (amount: number) => `${amount} de daño directo al rival`,
    debuff: (amount: number) => `−${amount} a los monstruos rivales`,
    destroyType: (type: string) => `Destruye monstruos rivales de tipo ${type}`,
    trapAny: 'Destruye al próximo atacante',
    trapUpTo: (power: number) => `Destruye al atacante de ${power} o menos`,
    onlyFusion: 'Úsala para fusionar',
  },

  /** Effects that do not follow a common pattern, by card id. */
  cardEffects: {
    320: 'Pone en ataque a un enemigo que se defiende',
    336: 'Destruye TODOS los monstruos, también los tuyos',
    337: 'Destruye todos los monstruos rivales',
    348: 'El rival no puede atacar por 3 turnos',
    350: 'Voltea las cartas ocultas del rival',
    655: 'Quita las penalizaciones de tus monstruos',
    661: 'Destruye enemigos con 1500 o más de ataque',
    672: 'Destruye las magias y trampas del rival',
    687: 'Le devuelve su daño mágico al rival',
    688: 'Convierte la curación rival en daño',
    689: 'Convierte su debilitación en fuerza',
    690: 'Falsa: solo sirve para engañar',
  } as Record<number, string>,

  categories: { magic: 'Magia', trap: 'Trampa', equip: 'Equipo', ritual: 'Ritual' },

  decks: {
    dragons: 'Dragones',
    insects: 'Insectos',
    dinosaurs: 'Dinosaurios',
    yami: 'Oscuridad',
    aqua: 'Océano',
    warriors: 'Guerreros',
  } as Record<string, string>,

  terrains: {
    normal: 'Normal',
    forest: 'Bosque',
    wasteland: 'Páramo',
    mountain: 'Montaña',
    sogen: 'Pradera',
    umi: 'Mar',
    yami: 'Oscuridad',
  } as Record<Terrain, string>,

  stars: {
    Sun: 'Sol',
    Moon: 'Luna',
    Venus: 'Venus',
    Mercury: 'Mercurio',
    Mars: 'Marte',
    Jupiter: 'Júpiter',
    Saturn: 'Saturno',
    Uranus: 'Urano',
    Pluto: 'Plutón',
    Neptune: 'Neptuno',
  } as Record<string, string>,

  monsterTypes: {
    Dragon: 'Dragón',
    Spellcaster: 'Mago',
    'Beast-Warrior': 'Guerrero-Bestia',
    Fiend: 'Demonio',
    Plant: 'Planta',
    Zombie: 'Zombi',
    Dinosaur: 'Dinosaurio',
    Warrior: 'Guerrero',
    'Winged Beast': 'Bestia Alada',
    Beast: 'Bestia',
    Rock: 'Roca',
    Pyro: 'Piro',
    Thunder: 'Trueno',
    Insect: 'Insecto',
    Reptile: 'Reptil',
    Fish: 'Pez',
    Aqua: 'Aqua',
    'Sea Serpent': 'Serpiente Marina',
    Fairy: 'Hada',
    Machine: 'Máquina',
  } as Record<string, string>,
};

export type Messages = typeof es;
