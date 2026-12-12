// EMBERCREST — Game Constants, Balance Data & Definitions
window.EC = window.EC || {};

EC.TILE_SIZE = 32;
EC.MAP_W = 96;
EC.MAP_H = 96;
EC.WORLD_W = EC.MAP_W * EC.TILE_SIZE;
EC.WORLD_H = EC.MAP_H * EC.TILE_SIZE;

EC.CAMP_CENTER = { tx: 48, ty: 48 };

// Tile IDs
EC.TILES = {
  GRASS: 0,
  PATH: 1,
  CAMP_FLOOR: 2,
  RUINS_FLOOR: 3,
  QUARRY_FLOOR: 4,
  CINDER_FLOOR: 5,
  BASTION_FLOOR: 6,
  WATER: 7,
  WALL_STONE: 8,
  WALL_CLIFF: 9,
  WALL_BASTION: 10,
  ARENA_FLOOR: 11,
  FLOWERS: 12,
  LAVA_CRACK: 13
};

EC.SOLID_TILES = new Set([
  EC.TILES.WATER,
  EC.TILES.WALL_STONE,
  EC.TILES.WALL_CLIFF,
  EC.TILES.WALL_BASTION
]);

// 5 Contested Sectors + Central Hearth Camp
EC.SECTORS = [
  {
    id: 'meadow',
    name: 'Sunlit Meadow',
    subtitle: 'Tier I • Frontier Outskirts',
    tier: 1,
    color: '#52b788',
    accent: '#95d5b2',
    center: { tx: 22, ty: 46 },
    beacon: { tx: 28, ty: 46 },
    arena: { tx: 16, ty: 46 },
    championId: 'vex',
    captureReward: { wood: 45, iron: 25, shards: 15, xp: 140 },
    passiveYield: { wood: 14, iron: 6, shards: 3 }
  },
  {
    id: 'ruins',
    name: 'Sunken Ruins',
    subtitle: 'Tier II • Ancient Flooded Court',
    tier: 2,
    color: '#48cae4',
    accent: '#90e0ef',
    center: { tx: 74, ty: 44 },
    beacon: { tx: 68, ty: 44 },
    arena: { tx: 80, ty: 44 },
    championId: 'lyra',
    captureReward: { wood: 40, iron: 45, shards: 25, xp: 200 },
    passiveYield: { wood: 10, iron: 12, shards: 6 }
  },
  {
    id: 'quarry',
    name: 'Crystal Quarry',
    subtitle: 'Tier III • Shattered Ridge',
    tier: 3,
    color: '#9d4edd',
    accent: '#c77dff',
    center: { tx: 25, ty: 76 },
    beacon: { tx: 31, ty: 72 },
    arena: { tx: 18, ty: 80 },
    championId: 'bram',
    captureReward: { wood: 45, iron: 70, shards: 35, xp: 260 },
    passiveYield: { wood: 8, iron: 18, shards: 9 }
  },
  {
    id: 'wastes',
    name: 'Cinder Wastes',
    subtitle: 'Tier IV • Scorched Proving Grounds',
    tier: 4,
    color: '#f77f00',
    accent: '#fcbf49',
    center: { tx: 72, ty: 76 },
    beacon: { tx: 66, ty: 72 },
    arena: { tx: 79, ty: 80 },
    championId: 'kael',
    captureReward: { wood: 50, iron: 80, shards: 55, xp: 340 },
    passiveYield: { wood: 10, iron: 16, shards: 14 }
  },
  {
    id: 'bastion',
    name: 'The Iron Bastion',
    subtitle: 'Tier V • Sovereign Citadel',
    tier: 5,
    color: '#e63946',
    accent: '#ff758f',
    center: { tx: 48, ty: 18 },
    beacon: { tx: 48, ty: 26 },
    arena: { tx: 48, ty: 13 },
    championId: 'malrik',
    captureReward: { wood: 80, iron: 110, shards: 80, xp: 500 },
    passiveYield: { wood: 15, iron: 22, shards: 20 }
  }
];

// Active Swappable Skills (Slot Q = Offense, Slot E = Tactical)
// Note: 'lance' routes to each element's bespoke Q skill; 'barrier' routes to each element's bespoke E skill.
EC.SKILLS = {
  // Slot 1 (Q)
  lance: {
    id: 'lance',
    slot: 'q',
    name: 'Elemental Signature Q',
    icon: '⚡',
    color: '#4cc9f0',
    cooldown: 3.4,
    unlockForgeLv: 1,
    desc: 'Unleashes your element\'s signature Q technique.'
  },
  slam: {
    id: 'slam',
    slot: 'q',
    name: 'Shockwave Slam',
    icon: '💥',
    color: '#ff9f1c',
    cooldown: 4.5,
    unlockForgeLv: 1,
    desc: 'Vault forward and smash the earth for heavy AoE burst, knockback, and armor break.'
  },
  chakram: {
    id: 'chakram',
    slot: 'q',
    name: 'Ricochet Chakram',
    icon: '🌀',
    color: '#c77dff',
    cooldown: 4.0,
    unlockForgeLv: 1,
    desc: 'Hurls a spinning prism blade that chains between up to 4 targets and slices back.'
  },
  // Slot 2 (E)
  barrier: {
    id: 'barrier',
    slot: 'e',
    name: 'Elemental Signature E',
    icon: '🛡️',
    color: '#ffd166',
    cooldown: 6.0,
    unlockForgeLv: 1,
    desc: 'Activates your element\'s signature E technique.'
  },
  turret: {
    id: 'turret',
    slot: 'e',
    name: 'Auto-Turret',
    icon: '🎯',
    color: '#06d6a0',
    cooldown: 7.5,
    unlockForgeLv: 1,
    desc: 'Deploy a tactical laser turret for 14s that locks onto enemies and fires rapid bolts.'
  },
  snare: {
    id: 'snare',
    slot: 'e',
    name: 'Gravity Snare',
    icon: '🌌',
    color: '#b5179e',
    cooldown: 7.0,
    unlockForgeLv: 1,
    desc: 'Toss a vortex orb that pulls enemies inward, slows them, and amplifies damage taken by +30%.'
  }
};

// Discoverable Relics scattered across the world
EC.RELICS = [
  {
    id: 'valkyrie_feather',
    name: 'Valkyrie Feather',
    icon: '🪶',
    color: '#90e0ef',
    sector: 'meadow',
    pos: { tx: 14, ty: 34 },
    desc: '+18% Move Speed & -20% Dash Cooldown.',
    bonus: { speedMult: 0.18, dashCdMult: -0.20 }
  },
  {
    id: 'vampiric_fang',
    name: 'Crimson Fang',
    icon: '🦷',
    color: '#ef476f',
    sector: 'meadow',
    pos: { tx: 22, ty: 58 },
    desc: 'Restore 5 HP on 3rd Combo Finisher & 12 HP on kills.',
    bonus: { comboHeal: 5, killHeal: 12 }
  },
  {
    id: 'tempo_gear',
    name: 'Chrono Gear',
    icon: '⚙️',
    color: '#ffd166',
    sector: 'ruins',
    pos: { tx: 76, ty: 31 },
    desc: '-18% Skill Cooldowns & +20% Attack Speed.',
    bonus: { cdr: 0.18, atkSpeed: 0.20 }
  },
  {
    id: 'storm_prism',
    name: 'Storm Prism',
    icon: '💎',
    color: '#4cc9f0',
    sector: 'ruins',
    pos: { tx: 82, ty: 56 },
    desc: '+24% Skill Damage & Perfect Dodges unleash a lightning zap.',
    bonus: { skillDmg: 0.24, dodgeZap: true }
  },
  {
    id: 'aegis_core',
    name: 'Aegis Core',
    icon: '🔷',
    color: '#72efdd',
    sector: 'quarry',
    pos: { tx: 14, ty: 68 },
    desc: '+45 Max HP & 12% Damage Reduction.',
    bonus: { maxHp: 45, dmgReduce: 0.12 }
  },
  {
    id: 'iron_magnet',
    name: 'Prospector Seal',
    icon: '🧲',
    color: '#f4a261',
    sector: 'quarry',
    pos: { tx: 37, ty: 84 },
    desc: '+45% Resource Yields & double pickup pull radius.',
    bonus: { resourceMult: 0.45, pickupRadius: 1.0 }
  },
  {
    id: 'ember_heart',
    name: 'Ember Heart',
    icon: '🔥',
    color: '#ff6b35',
    sector: 'wastes',
    pos: { tx: 84, ty: 68 },
    desc: '+35% Ember Surge charge & +25% Overdrive duration.',
    bonus: { surgeGain: 0.35, overdriveDur: 0.25 }
  },
  {
    id: 'wardens_crown',
    name: "Sovereign's Crest",
    icon: '👑',
    color: '#ffd700',
    sector: 'bastion',
    pos: { tx: 35, ty: 16 },
    desc: '+22% All Damage, +15% Crit Chance & +25 Max HP.',
    bonus: { allDmg: 0.22, critChance: 0.15, maxHp: 25 }
  }
];

// Hearth Camp Buildable Structures (placed directly around Camp Center 48, 48)
EC.BUILDINGS = {
  forge: {
    id: 'forge',
    name: 'Ember Forge',
    icon: '⚒️',
    offset: { dx: -4, dy: -3 },
    maxLevel: 4,
    startLevel: 1,
    desc: 'Upgrades weapon power & unlocks alternate Q/E combat kits.',
    costs: [
      null, // Lv 1 built
      { wood: 35, iron: 25, shards: 10 }, // Lv 2 -> unlocks Slam & Turret
      { wood: 65, iron: 60, shards: 30 }, // Lv 3 -> unlocks Chakram & Snare
      { wood: 110, iron: 120, shards: 75 } // Lv 4 -> Masterwork +30% Weapon Power
    ],
    levelNotes: [
      'Lv 1: Base Forge (+0% Atk)',
      'Lv 2: +18% Attack & unlocks Shockwave Slam + Auto-Turret',
      'Lv 3: +36% Attack & unlocks Ricochet Chakram + Gravity Snare',
      'Lv 4: +58% Attack & +12% Crit Chance'
    ]
  },
  extractor: {
    id: 'extractor',
    name: 'Supply Extractor',
    icon: '⛏️',
    offset: { dx: 4, dy: -3 },
    maxLevel: 4,
    startLevel: 0,
    desc: 'Passively harvests Wood & Iron over time and after every clash or capture.',
    costs: [
      { wood: 25, iron: 10, shards: 0 },
      { wood: 45, iron: 30, shards: 10 },
      { wood: 75, iron: 65, shards: 25 },
      { wood: 110, iron: 100, shards: 50 }
    ],
    levelNotes: [
      'Lv 1: +12 Wood & +8 Iron per harvest cycle',
      'Lv 2: +24 Wood & +16 Iron per harvest cycle',
      'Lv 3: +38 Wood & +28 Iron per harvest cycle',
      'Lv 4: +55 Wood & +42 Iron per harvest cycle'
    ]
  },
  condenser: {
    id: 'condenser',
    name: 'Aether Condenser',
    icon: '🔮',
    offset: { dx: 5, dy: 2 },
    maxLevel: 4,
    startLevel: 0,
    desc: 'Generates Aether Shards passively and boosts Ember Surge charge rate.',
    costs: [
      { wood: 20, iron: 25, shards: 10 },
      { wood: 45, iron: 45, shards: 25 },
      { wood: 75, iron: 75, shards: 45 },
      { wood: 110, iron: 110, shards: 75 }
    ],
    levelNotes: [
      'Lv 1: +6 Shards/cycle & +12% Surge charge',
      'Lv 2: +13 Shards/cycle & +24% Surge charge',
      'Lv 3: +22 Shards/cycle & +36% Surge charge',
      'Lv 4: +34 Shards/cycle & +50% Surge charge'
    ]
  },
  tactics: {
    id: 'tactics',
    name: 'Tactics Hall',
    icon: '🏛️',
    offset: { dx: -5, dy: 2 },
    maxLevel: 4,
    startLevel: 0,
    desc: 'Trains Max HP, movement agility, and Perfect Dodge counter power.',
    costs: [
      { wood: 30, iron: 15, shards: 5 },
      { wood: 55, iron: 40, shards: 18 },
      { wood: 85, iron: 75, shards: 40 },
      { wood: 120, iron: 115, shards: 70 }
    ],
    levelNotes: [
      'Lv 1: +25 Max HP, +5% Move Speed',
      'Lv 2: +55 Max HP, +10% Move Speed, +20% Counter Dmg',
      'Lv 3: +90 Max HP, +15% Move Speed, +40% Counter Dmg',
      'Lv 4: +135 Max HP, +20% Move Speed, +65% Counter Dmg'
    ]
  },
  shrine: {
    id: 'shrine',
    name: 'Relic Shrine',
    icon: '✨',
    offset: { dx: 0, dy: -5 },
    maxLevel: 3,
    startLevel: 1,
    desc: 'Attune discovered Relics to unlock up to 3 active passive slots.',
    costs: [
      null, // Lv 1 = 1 slot
      { wood: 40, iron: 35, shards: 20 }, // Lv 2 = 2 slots
      { wood: 80, iron: 80, shards: 55 }  // Lv 3 = 3 slots
    ],
    levelNotes: [
      'Lv 1: 1 Active Relic Slot',
      'Lv 2: 2 Active Relic Slots',
      'Lv 3: 3 Active Relic Slots + 10% Relic Synergy Bonus'
    ]
  },
  watchtower_n: {
    id: 'watchtower_n',
    name: 'North Watchtower',
    icon: '🗼',
    offset: { dx: -3, dy: 4 },
    maxLevel: 3,
    startLevel: 0,
    desc: 'Guards your Camp perimeter with long-range plasma bolts and lights the plaza.',
    costs: [
      { wood: 25, iron: 20, shards: 5 },
      { wood: 50, iron: 45, shards: 20 },
      { wood: 85, iron: 80, shards: 45 }
    ],
    levelNotes: [
      'Lv 1: Fires plasma bolts (18 dmg, 260 range)',
      'Lv 2: Faster fire rate & 28 dmg',
      'Lv 3: Twin-bolt salvo & 38 dmg'
    ]
  },
  watchtower_s: {
    id: 'watchtower_s',
    name: 'South Watchtower',
    icon: '🗼',
    offset: { dx: 3, dy: 4 },
    maxLevel: 3,
    startLevel: 0,
    desc: 'Second perimeter defense turret protecting Hearth Camp approaches.',
    costs: [
      { wood: 25, iron: 20, shards: 5 },
      { wood: 50, iron: 45, shards: 20 },
      { wood: 85, iron: 80, shards: 45 }
    ],
    levelNotes: [
      'Lv 1: Fires plasma bolts (18 dmg, 260 range)',
      'Lv 2: Faster fire rate & 28 dmg',
      'Lv 3: Twin-bolt salvo & 38 dmg'
    ]
  }
};

// Rival Champions (1 per Sector — tuned for intense skill-based boss duels)
EC.CHAMPIONS = {
  vex: {
    id: 'vex',
    name: 'Vex the Swiftblade',
    title: 'Meadow Duelist',
    sector: 'meadow',
    hp: 540,
    speed: 162,
    damage: 23,
    color: '#52b788',
    accent: '#d8f3dc',
    style: 'dasher',
    reward: { wood: 55, iron: 45, shards: 30, xp: 260 }
  },
  lyra: {
    id: 'lyra',
    name: 'Lyra the Arcanist',
    title: 'Ruins Spellweaver',
    sector: 'ruins',
    hp: 720,
    speed: 142,
    damage: 28,
    color: '#48cae4',
    accent: '#caf0f8',
    style: 'arcanist',
    reward: { wood: 50, iron: 65, shards: 50, xp: 350 }
  },
  bram: {
    id: 'bram',
    name: 'Bram the Ironclad',
    title: 'Quarry Juggernaut',
    sector: 'quarry',
    hp: 1020,
    speed: 122,
    damage: 35,
    color: '#9d4edd',
    accent: '#e0aaff',
    style: 'juggernaut',
    reward: { wood: 60, iron: 105, shards: 60, xp: 440 }
  },
  kael: {
    id: 'kael',
    name: 'Kael the Pyro-Gunner',
    title: 'Wastes Tactician',
    sector: 'wastes',
    hp: 1180,
    speed: 140,
    damage: 38,
    color: '#f77f00',
    accent: '#ffe5a5',
    style: 'gunner',
    reward: { wood: 70, iron: 100, shards: 90, xp: 580 }
  },
  malrik: {
    id: 'malrik',
    name: 'Lord Malrik',
    title: 'Sovereign of Embercrest',
    sector: 'bastion',
    hp: 1750,
    speed: 156,
    damage: 45,
    color: '#e63946',
    accent: '#ffd166',
    style: 'sovereign',
    reward: { wood: 140, iron: 175, shards: 150, xp: 1000 }
  }
};

// Achievements
EC.ACHIEVEMENTS = [
  { id: 'first_beacon', name: 'Flag Bearer', icon: '🚩', desc: 'Claim your first Sector Beacon.', reward: { wood: 25, iron: 20, shards: 10 } },
  { id: 'all_beacons', name: 'Valley Reclaimed', icon: '🗺️', desc: 'Claim all 5 Sector Beacons.', reward: { wood: 80, iron: 80, shards: 60 } },
  { id: 'dodge_master', name: 'Untouchable', icon: '⚡', desc: 'Land 10 Perfect Dodges.', reward: { wood: 30, iron: 30, shards: 25 } },
  { id: 'first_champ', name: 'Rival Breaker', icon: '⚔️', desc: 'Defeat your first Rival Champion.', reward: { wood: 40, iron: 40, shards: 25 } },
  { id: 'all_champs', name: 'True Sovereign', icon: '👑', desc: 'Defeat all 5 Rival Champions.', reward: { wood: 150, iron: 150, shards: 120 } },
  { id: 'architect', name: 'Hearth Architect', icon: '🏗️', desc: 'Upgrade Camp structures 6 times.', reward: { wood: 50, iron: 50, shards: 30 } },
  { id: 'relic_hunter', name: 'Relic Seeker', icon: '💎', desc: 'Discover 4 Ancient Relics.', reward: { wood: 40, iron: 40, shards: 40 } },
  { id: 'quick_winner', name: 'Clash Contender', icon: '🏆', desc: 'Win 3 Quick Clash skirmishes.', reward: { wood: 50, iron: 50, shards: 45 } },
  { id: 'survivor', name: 'Last Stand', icon: '🔥', desc: 'Reach Wave 5 in Endless Survival.', reward: { wood: 60, iron: 60, shards: 50 } },
  { id: 'duel_champion', name: 'Elemental Slasher', icon: '⚔️', desc: 'Win 3 Elemental Slash matches (1v1, 3v3, or 5v5).', reward: { wood: 60, iron: 60, shards: 55 } }
];

// Five Wu Xing Elemental Classes
EC.CLASSES = {
  fire: {
    id: 'fire',
    name: 'Ember Warden',
    element: 'Fire',
    role: 'BURST DIVER',
    icon: '🔥',
    color: '#ff6b35',
    accent: '#ffd166',
    primaryName: 'Ember Cleave (Standard 3-Hit)',
    ultName: 'Living Inferno',
    ultIcon: '🔥',
    summary: 'Relentless fire diver. Long-range Blaze Leap, wide Cinder Wave (Scorch), and Inferno Rush damaging dash.',
    passiveText: '+10% Attack • +11% Atk Speed • +10% Crit • Melts Shields & Armor',
    ultText: 'Become Living Inferno (6s): +22% Atk, +20% Crit, +25% Speed, +35% Atk Spd, flame trails & wide wave finishers.',
    defaultSkills: { q: 'lance', e: 'barrier' },
    bonus: { atkMult: 0.10, atkSpeed: 0.11, critChance: 0.10, surgeGain: 0.15 }
  },
  water: {
    id: 'water',
    name: 'Tide Weaver',
    element: 'Water',
    role: 'EVASIVE FLOW',
    icon: '💧',
    color: '#48cae4',
    accent: '#caf0f8',
    primaryName: 'Aqua Bolts (Ranged 3-Shot)',
    ultName: 'Living Tide',
    ultIcon: '🌊',
    summary: 'Untouchable flow skirmisher. Rapid micro-dashes, low-CD Tidal Riposte dodge-counter, and transparent Mist Veil.',
    passiveText: '-18% Skill CDs • Ultra-Low Dash CD • +10% Move Speed',
    ultText: 'Dissolve into Living Tide (6s): +35% Speed, +30% Atk Spd, -40% CDs, 3-bolt hydro fan & splash phasing.',
    defaultSkills: { q: 'lance', e: 'barrier' },
    bonus: { cdr: 0.18, dashCdMult: -0.45, speedMult: 0.10 }
  },
  earth: {
    id: 'earth',
    name: 'Terra Guard',
    element: 'Earth',
    role: 'JUGGERNAUT',
    icon: '🪨',
    color: '#c77dff',
    accent: '#e0aaff',
    primaryName: 'Seismic Maul (Slow, Huge Dmg)',
    ultName: 'Tectonic Colossus',
    ultIcon: '⛰️',
    summary: 'Unbreakable terrain master. Slow crushing blows, Earth Burrow (underground glide + stun erupt), Erupting Peak mountain, and Stone Rampart wall.',
    passiveText: '+46 Max HP • 15% Damage Reduction • Wall-Slam Combo (E + Q)',
    ultText: 'Become Tectonic Colossus (6.5s): 37% Stone Shield, +21% DR, +21% Atk, +20% Spd, +25% Atk Spd, quake footsteps & 145px tremor slams.',
    defaultSkills: { q: 'lance', e: 'barrier' },
    bonus: { maxHp: 46, dmgReduce: 0.15 }
  },
  wood: {
    id: 'wood',
    name: 'Grove Strider',
    element: 'Wood',
    role: 'ZONE CONTROL',
    icon: '🌿',
    color: '#52b788',
    accent: '#b7e4c7',
    primaryName: 'Briar Lash (Long Reach, Lower Dmg)',
    ultName: 'Briar Treant',
    ultIcon: '🌳',
    summary: 'Elusive nature zoner. Long-range lashes (+35% vs rooted), huge speed-surge sprint, Entangling Roots, and Sanctuary Canopy DR zone.',
    passiveText: '+42 Max HP • 14% DR • +16% Spd • +58% Dmg vs Rooted & +12 Heal on 3rd Hit',
    ultText: 'Become Briar Treant (6.5s): +35% Speed, +34% Atk Spd, +25% Reach, strong regen & trailing snare-roots.',
    defaultSkills: { q: 'lance', e: 'barrier' },
    bonus: { maxHp: 42, dmgReduce: 0.14, resourceMult: 0.40, pickupRadius: 0.40, speedMult: 0.16, atkSpeed: 0.22, comboHeal: 12, killHeal: 6 }
  },
  iron: {
    id: 'iron',
    name: 'Iron Architect',
    element: 'Iron',
    role: 'FORTRESS ENGINEER',
    icon: '⚙️',
    color: '#adb5bd',
    accent: '#f8f9fa',
    primaryName: 'Rivet Strike (Nerfed Dmg, Shove 3rd)',
    ultName: 'Siege Automaton',
    ultIcon: '⚙️',
    summary: 'Armored trap & turret specialist. Temp Ironclad Plating (replaces Dash), Steel Spikes field, and Auto-Turret crossfire.',
    passiveText: '+25 Max HP • 8% DR • -20% Build Costs • Shove Enemies Into Spikes',
    ultText: 'Become Siege Automaton (6.5s): 35% Iron Shield, +22% DR, Overclocked Turrets, twin flechettes & spike steps.',
    defaultSkills: { q: 'lance', e: 'turret' },
    bonus: { maxHp: 25, dmgReduce: 0.08, critChance: 0.11, buildCostMult: 0.80, passiveOutputMult: 1.20, unlockTurretEarly: true }
  }
};

EC.CLASS_ORDER = ['fire', 'water', 'earth', 'wood', 'iron'];

// Bespoke Elemental Skill Kits (Q, Shift/Dash, E, and R Beast Transform)
EC.ELEMENT_KIT = {
  fire: {
    ballName: 'Cinder Wave', ballShort: 'Wave', ballIcon: '🌊', ballColor: '#ff6b35', ballCore: '#fff3b0', ballCd: 3.65,
    ballDesc: 'Unleashes a huge expanding Fire Wave leaving a burning ground trail, melting turrets & inflicting Scorch.',
    dashName: 'Blaze Leap', dashShort: 'Leap', dashIcon: '☄️', dashColor: '#ff6b35', dashCd: 1.80,
    dashDesc: 'Long-distance fire dash that leaves scorching fire trails behind you.',
    shieldName: 'Inferno Rush', shieldShort: 'Rush', shieldIcon: '🔥', shieldColor: '#ff9f1c', shieldCd: 5.15,
    shieldDesc: 'Dash through foes with i-frames! Hitting Scorched foes triggers a 135px AoE blast & 40% CD refund.',
    parryLabel: '🔥 BLAZE COUNTER!',
    beastName: 'LIVING INFERNO', beastIcon: '🔥', beastColor: '#ff6b35', beastAccent: '#ffd166', beastDur: 6.0
  },
  water: {
    ballName: 'Tidal Riposte', ballShort: 'Riposte', ballIcon: '💧', ballColor: '#48cae4', ballCore: '#e0fbfc', ballCd: 3.4,
    ballDesc: 'Low-CD Dodge & Counter stance (0.5s). Negates incoming hits to fire a wide piercing counter-wave & halve CD!',
    dashName: 'Ripple Step', dashShort: 'Step', dashIcon: '💨', dashColor: '#48cae4', dashCd: 0.82,
    dashDesc: 'Ultra-low cooldown, short-distance fluid dash for rapid repositioning.',
    shieldName: 'Mist Veil', shieldShort: 'Mist', shieldIcon: '🌫️', shieldColor: '#90e0ef', shieldCd: 7.4,
    shieldDesc: 'Turn transparent & untouchable for 2.0s with +50% Move Speed (attacking breaks stealth early).',
    parryLabel: '💧 TIDAL RIPOSTE!',
    beastName: 'LIVING TIDE', beastIcon: '🌊', beastColor: '#48cae4', beastAccent: '#caf0f8', beastDur: 6.0
  },
  earth: {
    ballName: 'Erupting Peak', ballShort: 'Peak', ballIcon: '⛰️', ballColor: '#c77dff', ballCore: '#f3d9fa', ballCd: 3.8,
    ballDesc: 'Summons a jagged rock mountain that blasts & knocks opponents away. Knocking foes into your Wall triggers WALL SLAM!',
    dashName: 'Earth Burrow', dashShort: 'Burrow', dashIcon: '🕳️', dashColor: '#c77dff', dashCd: 2.38,
    dashDesc: 'Dive underground (0.36s) to glide freely under swarms & shots, then erupt in a 115px knockback shockwave! (Cannot burrow while Rooted)',
    shieldName: 'Stone Rampart', shieldShort: 'Wall', shieldIcon: '🧱', shieldColor: '#9d4edd', shieldCd: 5.2,
    shieldDesc: 'Raises a solid stone wall for 6s that physically blocks enemies and destroys enemy projectiles.',
    parryLabel: '🕳️ PERFECT BURROW!',
    beastName: 'TECTONIC COLOSSUS', beastIcon: '⛰️', beastColor: '#c77dff', beastAccent: '#e0aaff', beastDur: 6.5
  },
  wood: {
    ballName: 'Entangling Roots', ballShort: 'Roots', ballIcon: '🌿', ballColor: '#52b788', ballCore: '#d8f3dc', ballCd: 3.9,
    ballDesc: 'Erupts thorns (1.90x burst) & traps enemies in a 3.2s root zone (+58% LMB dmg vs rooted).',
    dashName: 'Sylvan Sprint', dashShort: 'Sprint', dashIcon: '🍃', dashColor: '#52b788', dashCd: 2.0,
    dashDesc: 'Replaces Dash with a +65% Move Speed surge for 1.55s (with a brief Perfect Dodge window on startup).',
    shieldName: 'Sanctuary Canopy', shieldShort: 'Canopy', shieldIcon: '🌳', shieldColor: '#74c69d', shieldCd: 5.6,
    shieldDesc: 'Blooms a protective nature zone (5.6s) granting 33% Damage Reduction and steady healing while inside.',
    parryLabel: '🌿 SYLVAN DODGE!',
    beastName: 'BRIAR TREANT', beastIcon: '🌳', beastColor: '#52b788', beastAccent: '#b7e4c7', beastDur: 6.5
  },
  iron: {
    ballName: 'Steel Spikes', ballShort: 'Spikes', ballIcon: '✴️', ballColor: '#adb5bd', ballCore: '#ffffff', ballCd: 3.55,
    ballDesc: 'Builds a persistent iron spike field (9s, up to 2 active) that pierces & slows enemies walking or shoved onto them.',
    dashName: 'Ironclad Plating', dashShort: 'Armor', dashIcon: '⚙️', dashColor: '#ced4da', dashCd: 3.05,
    dashDesc: 'Replaces Dash with temporary Armor (2.15s: 26% Shield, 22% DR & thorns). First 0.35s triggers Perfect Deflect!',
    shieldName: 'Auto-Turret', shieldShort: 'Turret', shieldIcon: '🎯', shieldColor: '#06d6a0', shieldCd: 6.8,
    shieldDesc: 'Deploy a tactical laser turret for 13s that locks onto enemies and fires steady bolts.',
    parryLabel: '⚙️ IRON DEFLECT!',
    beastName: 'SIEGE AUTOMATON', beastIcon: '⚙️', beastColor: '#e9ecef', beastAccent: '#4cc9f0', beastDur: 6.5
  }
};

EC.getElementKit = function (classId) {
  return EC.ELEMENT_KIT[classId] || EC.ELEMENT_KIT.fire;
};

EC.getClassDef = function (classId) {
  return EC.CLASSES[classId] || EC.CLASSES.fire;
};

EC.getBuildingCost = function (buildingId, currentLv, save) {
  const b = EC.BUILDINGS[buildingId];
  if (!b || currentLv >= b.maxLevel) return null;
  const raw = b.costs[currentLv];
  if (!raw) return null;
  const cls = EC.getClassDef(save && save.classId);
  const mult = (cls.bonus && cls.bonus.buildCostMult) ? cls.bonus.buildCostMult : 1.0;
  return {
    wood: Math.round(raw.wood * mult),
    iron: Math.round(raw.iron * mult),
    shards: Math.round(raw.shards * mult)
  };
};

// Warden Level XP curve (fast, punchy early levels — zero grind)
EC.xpForLevel = function (lv) {
  return Math.floor(100 + (lv - 1) * 75 + Math.pow(lv - 1, 1.55) * 35);
};
