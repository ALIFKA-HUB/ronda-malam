export type GameStatus =
  | 'CHAR_SELECT'
  | 'PLAYING'
  | 'LEVEL_UP'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export type CharacterId = 'hansip' | 'jamu' | 'anakkos';
export type WeaponId = 'pentungan' | 'aura_garam' | 'sandal' | 'ketapel';
export type PassiveId = 'sendal_lari' | 'kantong_magnet' | 'kopi_hitam' | 'refleks_ronda';
export type ConsumableId = 'kopi_panas' | 'semangat_ronda' | 'jamu_kuat';
export type UpgradeIconId = WeaponId | PassiveId | ConsumableId;
export type EnemyKind = 'tuyul' | 'pocong' | 'kuntilanak' | 'pocong_merah' | 'genderuwo';

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface InputState {
  moveX: number;
  moveY: number;
}

export interface PlayerState {
  characterId: CharacterId;
  x: number;
  y: number;
  facingX: 1 | -1;
  isMoving: boolean;
  animTimer: number;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  baseMagnetRadius: number;
  baseCooldownMult: number;
  knockbackMult: number;
  damageBonusMult: number;
  invulnTimer: number;
  level: number;
  xp: number;
  xpToNext: number;
  orbitAngle: number;
  auraPulseTimer: number;
  weapons: Partial<Record<WeaponId, number>>;
  passives: Partial<Record<PassiveId, number>>;
  weaponTimers: Partial<Record<WeaponId, number>>;
  pentunganHitCooldowns: Record<number, number>;
}

export interface BossState {
  phase: 'CHASE' | 'CHARGE_TELEGRAPH' | 'CHARGING' | 'SLAM_TELEGRAPH' | 'SLAM_SHOCKWAVE';
  nextAttack: 'CHARGE' | 'SLAM';
  targetX: number;
  targetY: number;
  phaseDuration: number;
  slamApplied: boolean;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  knockbackVx: number;
  knockbackVy: number;
  dashVx: number;
  dashVy: number;
  isDashing: boolean;
  facingX: 1 | -1;
  hp: number;
  maxHp: number;
  radius: number;
  contactDamage: number;
  hitFlashTimer: number;
  slowTimer: number;
  slowFactor: number;
  aiTimer: number;
  bossState?: BossState;
}

export interface ProjectileEntity {
  id: number;
  kind: 'sandal' | 'ketapel' | 'spirit_orb';
  owner: 'PLAYER' | 'ENEMY';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  damage: number;
  radius: number;
  pierceLeft: number;
  returning?: boolean;
  travelled?: number;
  lifetime: number;
  hitEnemyIds: Set<number>;
}

export interface PickupEntity {
  id: number;
  kind: 'XP_GEM' | 'PETI_RONDA';
  x: number;
  y: number;
  xpValue: number;
  healValue: number;
  magnetized: boolean;
  spawnAge: number;
}

export interface WaveState {
  spawnTimer: number;
  miniBossSpawned: boolean;
  bossSpawned: boolean;
  currentPhaseIndex: number;
}

export type GameEvent =
  | { type: 'HIT_ENEMY'; x: number; y: number; damage: number }
  | { type: 'ENEMY_KILLED'; kind: EnemyKind; x: number; y: number }
  | { type: 'SWING_SANDAL' }
  | { type: 'SHOOT_KETAPEL' }
  | { type: 'PICKUP_XP'; value: number }
  | { type: 'PICKUP_CHEST'; x: number; y: number; heal: number; xp: number }
  | { type: 'LEVEL_UP'; newLevel: number }
  | { type: 'PLAYER_HURT'; damage: number }
  | { type: 'WAVE_PHASE'; phaseIndex: number; title: string }
  | { type: 'BOSS_SPAWN'; x: number; y: number }
  | { type: 'BOSS_SLAM'; x: number; y: number; radius: number }
  | { type: 'VICTORY'; elapsedSeconds: number; kills: number }
  | { type: 'GAME_OVER'; elapsedSeconds: number; kills: number };

export interface UpgradeChoice {
  kind: 'WEAPON' | 'PASSIVE' | 'CONSUMABLE_HEAL' | 'CONSUMABLE_DAMAGE' | 'CONSUMABLE_MAX_HP';
  id: UpgradeIconId;
  nextLevel?: number;
  title: string;
  description: string;
}

export interface SaveDataV1 {
  version: 1;
  bestSurvivalSeconds: number;
  totalWins: number;
  bestKills: number;
  lastCharacter: CharacterId;
  muted: boolean;
}

export interface GameStateSnapshot {
  status: GameStatus;
  selectedCharacter: CharacterId;
  elapsedSeconds: number;
  kills: number;
  player: PlayerState;
  enemies: readonly EnemyEntity[];
  projectiles: readonly ProjectileEntity[];
  pickups: readonly PickupEntity[];
  pendingChoices: readonly UpgradeChoice[];
  wave: WaveState;
  save: SaveDataV1;
  isNewRecordSurvival: boolean;
  isNewRecordKills: boolean;
}
