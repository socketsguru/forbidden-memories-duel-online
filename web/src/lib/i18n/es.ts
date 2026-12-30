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
    rejected: 'Tu jugada llegó tarde',
  },

  lobby: {
    username: 'Tu nombre de usuario',
    usernameHint: 'Así te verán tus rivales',
    rerollName: 'Otro nombre al azar',
    chooseDeck: 'Elige tu mazo',
    chooseMode: 'Elige cómo jugar',
    joinDuel: 'Entrar al duelo',
    invited: 'Te retaron a un duelo',
    invitedBy: (rival: string) => `Te retó ${rival}`,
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
    notCounted: 'Listo: este navegador ya no cuenta en las métricas',
  },

  rivals: {
    title: 'Rivales vencidos',
    unknown: 'Aún no lo enfrentas',
    record: (wins: number, duels: number) => `${wins} de ${duels} ganados`,
    progress: (beaten: number, total: number) => `Rivales vencidos: ${beaten} de ${total}`,
    allBeaten: '¡Venciste a todos los rivales!',
  },

  sheet: {
    guardianStar: 'ESTRELLA GUARDIANA',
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
    deckCount: 'Cartas en el mazo',
    rivalHand: 'Cartas en la mano del rival',
    unmute: 'Activar sonido',
    mute: 'Silenciar',
    leave: 'Salir del duelo',
    closeCard: 'Cerrar carta',
    skip: 'Saltar animación',
    turnsLeft: (turns: number) => (turns === 1 ? 'Último turno sin atacar' : `${turns} turnos sin atacar`),
  },

  /** The letter of each action, taken from its own name in each language. */
  keys: {
    table: 'T',
    turnOver: 'V',
    defend: 'D',
    endTurn: 'F',
    viewCard: 'I',
  },

  actions: {
    activate: 'Activar',
    defend: 'Defender',
    turnOver: 'Voltear',
    myCards: 'Mis cartas',
    endTurn: 'Fin de turno',
    placeHere: 'Colocar aquí',
    seeTable: 'Ver el tablero',
    seeHand: 'Ver mis cartas',
    place: 'Colocar',
    directAttack: 'ATAQUE DIRECTO',
    starMatch: (weaker: string, stronger: string) => `Fuerte contra ${weaker}, débil contra ${stronger}`,
  },

  guide: {
    finished: 'Duelo terminado',
    rivalGone: (rival: string) => `${rival} se desconectó`,
    rivalGoneHint: (seconds: number) => `Si no vuelve en ${seconds} s, ganas`,
    rivalTurn: (rival: string) => `Turno de ${rival}`,
    aiThinking: 'Está pensando',
    rivalChoosing: 'Está eligiendo su jugada',
    yourTurn: 'Tu turno',
    chooseAttacker: 'Toca tu monstruo para atacar',
    chooseAttackerHint: 'O termina tu turno',
    chooseTarget: 'Toca a quién atacar',
    chooseDirect: '¡Campo libre! Toca el lado rival',
    chooseTargetHint: 'Toca tu monstruo otra vez para defender',
    chooseReceiver: 'Toca al monstruo que la recibirá',
    cannotUse: 'Ese monstruo no puede usarla',
    alreadyAttacked: 'Ese monstruo ya atacó',
    endingTurn: 'Terminando tu turno',
    endTurn: 'Termina tu turno',
    endTurnHint: 'O toca una carta tuya para usarla',
    sealed: (turns: number) => (turns === 1 ? 'No puedes atacar este turno' : `No puedes atacar por ${turns} turnos`),
    sealedHint: 'Las espadas de luz detienen a tus monstruos',
    timeLeft: 'Segundos para terminar el turno',
    firstTurn: 'En el primer turno nadie ataca',
    chooseCard: 'Elige tus cartas',
    chooseCardHint: 'Tócala dos veces para usarla, o levanta varias',
    chooseCardHurry: 'Si no eliges, se coloca una por ti',
    placeCard: 'Elige dónde colocar',
    joinMore: 'Colócala, o elige otra para unirla',
    placeCards: (count: number) => `${count} cartas para unir`,
    lookAtTable: 'Así va el duelo',
    faceDown: 'Va boca abajo',
    joins: (monster: string) => `Encima de ${monster}`,
    faceUp: 'Va boca arriba',
    noReceiver: 'Ninguno de tus monstruos puede usarla',
    trapWaits: 'Se activa sola cuando la provoquen',
    chooseStar: 'Elige su estrella guardiana',
    missingTributes: (cards: string) => `Te falta en el campo: ${cards}`,
  },

  banner: {
    duel: '¡DUELO!',
    youStart: 'Empiezas tú',
    rivalStarts: (rival: string) => `Empieza ${rival}`,
    yourTurn: 'TU TURNO',
    rivalTurn: (rival: string) => `TURNO DE ${rival}`,
    noEffect: 'SIN EFECTO',
    timeout: 'SE ACABÓ EL TIEMPO',
    timeoutHint: 'Tu turno terminó solo',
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
  },

  end: {
    victory: '¡VICTORIA!',
    defeat: 'DERROTA',
    rivalLeft: (rival: string) => `${rival} salió de la sala`,
    rivalWantsRematch: (rival: string) => `${rival} quiere la revancha`,
    waitingRival: (rival: string) => `Esperando a ${rival}…`,
    rematch: 'Revancha',
    nextRival: 'Siguiente rival',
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
    terrain: (helped: string, hurt: string) => `favorece a ${helped}${hurt && `, castiga a ${hurt}`}`,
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
    336: 'Destruye TODAS las cartas del campo, también las tuyas',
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
    yami: 'Yami',
    aqua: 'Océano',
    warriors: 'Guerreros',
    fairies: 'Hadas',
    machines: 'Máquinas',
    zombies: 'Zombis',
    beasts: 'Bestias',
    plants: 'Plantas',
    rocks: 'Rocas',
    wings: 'Aladas',
    spellcasters: 'Magos',
    fiends: 'Demonios',
  } as Record<string, string>,

  terrains: {
    normal: 'Normal',
    forest: 'Bosque',
    wasteland: 'Páramo',
    mountain: 'Montaña',
    sogen: 'Pradera',
    umi: 'Mar',
    yami: 'Yami',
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
