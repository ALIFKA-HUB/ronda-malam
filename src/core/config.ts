import type {
  AABB,
  CharacterId,
  ConsumableId,
  EnemyKind,
  PassiveId,
  WeaponId,
} from './types';

export const VIRTUAL_WIDTH = 320;
export const VIRTUAL_HEIGHT = 180;
export const ARENA_WIDTH = 1600;
export const ARENA_HEIGHT = 1200;

export const PLAYABLE_BOUNDS: AABB = {
  minX: 16,
  maxX: 1584,
  minY: 16,
  maxY: 1184,
};

export const POS_RONDA_CENTER = { x: 800, y: 600 };
export const POS_RONDA_BOX: AABB = {
  minX: 776,
  maxX: 824,
  minY: 580,
  maxY: 620,
};

export const PLAYER_SPAWN = { x: 800, y: 640 };
export const PLAYER_RADIUS = 6;
export const PLAYER_IFRAMES = 0.5;
export const BASE_MAGNET_RADIUS = 28;
export const MAX_GEMS = 120;
export const GEM_MERGE_BATCH = 20;
export const BASE_KNOCKBACK = 70;
export const PENTUNGAN_HIT_COOLDOWN = 0.35;
export const AURA_BASE_TICK = 0.45;
export const SANDAL_SPEED = 160;
export const SANDAL_RETURN_SPEED = 185;
export const SANDAL_MAX_DIST = 110;
export const KETAPEL_SPEED = 200;
export const CHEST_PICKUP_RADIUS = 14;
export const MAX_ITEM_LEVEL = 5;

export const OBOR_POSITIONS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 690, y: 560 },
  { x: 910, y: 560 },
  { x: 690, y: 650 },
  { x: 910, y: 650 },
];

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  baseHp: number;
  baseSpeed: number;
  starterWeapon: WeaponId;
  starterWeaponLabel: string;
  knockbackMult: number;
  baseCooldownMult: number;
  baseMagnetRadius: number;
  bonusText: string;
}

export const CHARACTER_ORDER: readonly CharacterId[] = ['hansip', 'jamu', 'anakkos'];

export const CHARACTERS: Record<CharacterId, CharacterConfig> = {
  hansip: {
    id: 'hansip',
    name: 'Pak Hansip',
    baseHp: 120,
    baseSpeed: 68,
    starterWeapon: 'pentungan',
    starterWeaponLabel: 'Pentungan Orbit',
    knockbackMult: 1.1,
    baseCooldownMult: 1.0,
    baseMagnetRadius: BASE_MAGNET_RADIUS,
    bonusText: '+10% Knockback & HP tertinggi',
  },
  jamu: {
    id: 'jamu',
    name: 'Mbak Jamu',
    baseHp: 100,
    baseSpeed: 78,
    starterWeapon: 'aura_garam',
    starterWeaponLabel: 'Aura Garam & Jamu',
    knockbackMult: 1.0,
    baseCooldownMult: 1.0,
    baseMagnetRadius: BASE_MAGNET_RADIUS,
    bonusText: 'Gerak paling lincah di kampung',
  },
  anakkos: {
    id: 'anakkos',
    name: 'Anak Kos',
    baseHp: 90,
    baseSpeed: 74,
    starterWeapon: 'sandal',
    starterWeaponLabel: 'Sandal Terbang',
    knockbackMult: 1.0,
    baseCooldownMult: 0.9,
    baseMagnetRadius: BASE_MAGNET_RADIUS * 1.2,
    bonusText: '-10% Cooldown & +20% Magnet XP',
  },
};

export interface WeaponLevelSpec {
  count: number;
  damage: number;
  radius: number;
  angularSpeed: number;
  slowFactor: number;
  cooldown: number;
  pierce: number;
  desc: string;
}

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  levels: readonly WeaponLevelSpec[];
}

export const WEAPON_ORDER: readonly WeaponId[] = ['pentungan', 'aura_garam', 'sandal', 'ketapel'];

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  pentungan: {
    id: 'pentungan',
    name: 'Pentungan Orbit',
    levels: [
      { count: 1, damage: 14, radius: 34, angularSpeed: 2.6, slowFactor: 0, cooldown: 0, pierce: 0, desc: '1 pentungan orbit, 14 Dmg' },
      { count: 2, damage: 16, radius: 34, angularSpeed: 2.6, slowFactor: 0, cooldown: 0, pierce: 0, desc: '2 pentungan orbit, 16 Dmg (+2)' },
      { count: 2, damage: 20, radius: 40, angularSpeed: 2.6, slowFactor: 0, cooldown: 0, pierce: 0, desc: '20 Dmg (+4) & Radius 40px' },
      { count: 3, damage: 24, radius: 40, angularSpeed: 3.2, slowFactor: 0, cooldown: 0, pierce: 0, desc: '3 pentungan, 24 Dmg & Putaran cepat' },
      { count: 4, damage: 30, radius: 40, angularSpeed: 3.8, slowFactor: 0, cooldown: 0, pierce: 0, desc: 'MAX: 4 pentungan, 30 Dmg, Turbo' },
    ],
  },
  aura_garam: {
    id: 'aura_garam',
    name: 'Aura Garam & Jamu',
    levels: [
      { count: 1, damage: 7, radius: 30, angularSpeed: 0, slowFactor: 0.25, cooldown: AURA_BASE_TICK, pierce: 0, desc: 'Lingkaran suci 30px, 7 Dmg & Slow 25%' },
      { count: 1, damage: 10, radius: 36, angularSpeed: 0, slowFactor: 0.25, cooldown: AURA_BASE_TICK, pierce: 0, desc: 'Radius 36px & 10 Dmg/tick (+3)' },
      { count: 1, damage: 13, radius: 42, angularSpeed: 0, slowFactor: 0.25, cooldown: AURA_BASE_TICK, pierce: 0, desc: 'Radius 42px & 13 Dmg/tick (+3)' },
      { count: 1, damage: 17, radius: 48, angularSpeed: 0, slowFactor: 0.30, cooldown: AURA_BASE_TICK, pierce: 0, desc: 'Radius 48px, 17 Dmg & Slow 30%' },
      { count: 1, damage: 22, radius: 56, angularSpeed: 0, slowFactor: 0.35, cooldown: AURA_BASE_TICK, pierce: 0, desc: 'MAX: Radius 56px, 22 Dmg & Slow 35%' },
    ],
  },
  sandal: {
    id: 'sandal',
    name: 'Sandal Terbang',
    levels: [
      { count: 1, damage: 18, radius: 6, angularSpeed: 0, slowFactor: 0, cooldown: 1.6, pierce: 999, desc: '1 sandal boomerang, 18 Dmg, tembus semua' },
      { count: 1, damage: 24, radius: 6, angularSpeed: 0, slowFactor: 0, cooldown: 1.45, pierce: 999, desc: '24 Dmg (+6) & CD 1.45s' },
      { count: 2, damage: 26, radius: 6, angularSpeed: 0, slowFactor: 0, cooldown: 1.45, pierce: 999, desc: '2 sandal menyebar & 26 Dmg' },
      { count: 2, damage: 34, radius: 6, angularSpeed: 0, slowFactor: 0, cooldown: 1.25, pierce: 999, desc: '34 Dmg (+8) & CD 1.25s' },
      { count: 3, damage: 42, radius: 6, angularSpeed: 0, slowFactor: 0, cooldown: 1.1, pierce: 999, desc: 'MAX: 3 sandal, 42 Dmg & CD 1.1s' },
    ],
  },
  ketapel: {
    id: 'ketapel',
    name: 'Senter / Ketapel',
    levels: [
      { count: 1, damage: 16, radius: 4, angularSpeed: 0, slowFactor: 0, cooldown: 0.95, pierce: 1, desc: 'Tembak peluru cahaya 16 Dmg otomatis' },
      { count: 1, damage: 22, radius: 4, angularSpeed: 0, slowFactor: 0, cooldown: 0.85, pierce: 2, desc: '22 Dmg (+6), Tembus 2 & CD 0.85s' },
      { count: 2, damage: 24, radius: 4, angularSpeed: 0, slowFactor: 0, cooldown: 0.85, pierce: 2, desc: '2 peluru menyebar & 24 Dmg' },
      { count: 2, damage: 30, radius: 4, angularSpeed: 0, slowFactor: 0, cooldown: 0.72, pierce: 3, desc: '30 Dmg, Tembus 3 & CD 0.72s' },
      { count: 3, damage: 36, radius: 4, angularSpeed: 0, slowFactor: 0, cooldown: 0.62, pierce: 3, desc: 'MAX: 3 peluru, 36 Dmg & CD 0.62s' },
    ],
  },
};

export interface PassiveConfig {
  id: PassiveId;
  name: string;
  desc: string;
}

export const PASSIVE_ORDER: readonly PassiveId[] = [
  'sendal_lari',
  'kantong_magnet',
  'kopi_hitam',
  'refleks_ronda',
];

export const PASSIVES: Record<PassiveId, PassiveConfig> = {
  sendal_lari: {
    id: 'sendal_lari',
    name: 'Sendal Lari',
    desc: '+10% Kecepatan gerak (maks +50%)',
  },
  kantong_magnet: {
    id: 'kantong_magnet',
    name: 'Kantong Magnet',
    desc: '+25% Radius tarik XP Gem (maks +125%)',
  },
  kopi_hitam: {
    id: 'kopi_hitam',
    name: 'Kopi Hitam',
    desc: '+20 Max HP & pulih +25% Max HP',
  },
  refleks_ronda: {
    id: 'refleks_ronda',
    name: 'Refleks Ronda',
    desc: '-9% Cooldown senjata (maks -45%)',
  },
};

export interface ConsumableConfig {
  id: ConsumableId;
  kind: 'CONSUMABLE_HEAL' | 'CONSUMABLE_DAMAGE' | 'CONSUMABLE_MAX_HP';
  title: string;
  description: string;
}

export const CONSUMABLES: readonly ConsumableConfig[] = [
  {
    id: 'kopi_panas',
    kind: 'CONSUMABLE_HEAL',
    title: 'Kopi Panas Pos Ronda',
    description: 'Pulihkan +35% Max HP sekarang',
  },
  {
    id: 'semangat_ronda',
    kind: 'CONSUMABLE_DAMAGE',
    title: 'Bonus Semangat Ronda',
    description: '+10% Global Damage permanen sesi ini',
  },
  {
    id: 'jamu_kuat',
    kind: 'CONSUMABLE_MAX_HP',
    title: 'Jamu Kuat Malam',
    description: '+15 Max HP & langsung pulih +15 HP',
  },
];

export interface EnemyConfig {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;
  radius: number;
  contactDamage: number;
  xpDrop: number;
  knockbackResist: number;
}

export const ENEMIES: Record<EnemyKind, EnemyConfig> = {
  tuyul: {
    kind: 'tuyul',
    name: 'Tuyul',
    hp: 18,
    speed: 54,
    radius: 6,
    contactDamage: 8,
    xpDrop: 2,
    knockbackResist: 1.0,
  },
  pocong: {
    kind: 'pocong',
    name: 'Pocong',
    hp: 40,
    speed: 115,
    radius: 6,
    contactDamage: 14,
    xpDrop: 5,
    knockbackResist: 0.9,
  },
  kuntilanak: {
    kind: 'kuntilanak',
    name: 'Kuntilanak',
    hp: 55,
    speed: 44,
    radius: 6,
    contactDamage: 12,
    xpDrop: 8,
    knockbackResist: 0.95,
  },
  pocong_merah: {
    kind: 'pocong_merah',
    name: 'Pocong Merah',
    hp: 320,
    speed: 135,
    radius: 8,
    contactDamage: 20,
    xpDrop: 50,
    knockbackResist: 0.35,
  },
  genderuwo: {
    kind: 'genderuwo',
    name: 'Boss Genderuwo',
    hp: 1400,
    speed: 46,
    radius: 13,
    contactDamage: 24,
    xpDrop: 0,
    knockbackResist: 0.2,
  },
};

export interface WavePhaseConfig {
  index: number;
  startSec: number;
  title: string;
  interval: number;
  minBatch: number;
  maxBatch: number;
  cap: number;
  weights: ReadonlyArray<{ kind: EnemyKind; weight: number }>;
}

export const WAVE_PHASES: readonly WavePhaseConfig[] = [
  {
    index: 0,
    startSec: 0,
    title: '00:00 — SEPI MULAI ANEH',
    interval: 1.1,
    minBatch: 1,
    maxBatch: 2,
    cap: 35,
    weights: [{ kind: 'tuyul', weight: 1.0 }],
  },
  {
    index: 1,
    startSec: 60,
    title: '01:00 — PAGAR BERDERIT',
    interval: 0.85,
    minBatch: 2,
    maxBatch: 3,
    cap: 65,
    weights: [
      { kind: 'tuyul', weight: 0.6 },
      { kind: 'pocong', weight: 0.4 },
    ],
  },
  {
    index: 2,
    startSec: 120,
    title: '02:00 — ANGIN MALAM JUMAT',
    interval: 0.65,
    minBatch: 3,
    maxBatch: 4,
    cap: 110,
    weights: [
      { kind: 'tuyul', weight: 0.4 },
      { kind: 'pocong', weight: 0.35 },
      { kind: 'kuntilanak', weight: 0.25 },
    ],
  },
  {
    index: 3,
    startSec: 210,
    title: '03:30 — HORDE & POCONG MERAH!',
    interval: 0.5,
    minBatch: 4,
    maxBatch: 5,
    cap: 160,
    weights: [
      { kind: 'tuyul', weight: 0.35 },
      { kind: 'pocong', weight: 0.35 },
      { kind: 'kuntilanak', weight: 0.3 },
    ],
  },
  {
    index: 4,
    startSec: 270,
    title: '04:30 — AWAS! BOSS GENDERUWO!',
    interval: 1.6,
    minBatch: 1,
    maxBatch: 2,
    cap: 45,
    weights: [
      { kind: 'tuyul', weight: 0.5 },
      { kind: 'pocong', weight: 0.5 },
    ],
  },
];

export function xpRequired(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.floor(10 + (safeLevel - 1) * 8 + Math.pow(safeLevel - 1, 1.35) * 3);
}
