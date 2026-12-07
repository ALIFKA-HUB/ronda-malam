import {
  CHARACTERS,
  CHEST_PICKUP_RADIUS,
  ENEMIES,
  GEM_MERGE_BATCH,
  MAX_GEMS,
  PLAYABLE_BOUNDS,
  PLAYER_IFRAMES,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  POS_RONDA_BOX,
  xpRequired,
} from './config';
import { loadSave, recordRunResult, saveProgress, type StorageLike } from './saveStore';
import { SpatialHashGrid } from './spatialHash';
import type {
  AABB,
  CharacterId,
  EnemyEntity,
  EnemyKind,
  GameEvent,
  GameStateSnapshot,
  GameStatus,
  InputState,
  PickupEntity,
  PlayerState,
  ProjectileEntity,
  SaveDataV1,
  UpgradeChoice,
  WaveState,
} from './types';
import {
  applyUpgradeChoice,
  generateUpgradeChoices,
  getEffectiveStats,
} from './upgradeSystem';
import { createEnemyEntity, updateWaveDirector } from './waveDirector';
import { updateWeapons } from './weaponSystem';

export function resolveCircleAABB(
  x: number,
  y: number,
  radius: number,
  box: AABB,
): { x: number; y: number } {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestY = Math.max(box.minY, Math.min(y, box.maxY));
  const dx = x - closestX;
  const dy = y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) {
    return { x, y };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      x: x + (dx / dist) * push,
      y: y + (dy / dist) * push,
    };
  }

  // Center is inside or directly on the AABB face — push out along shortest axis
  const penLeft = x - box.minX;
  const penRight = box.maxX - x;
  const penTop = y - box.minY;
  const penBottom = box.maxY - y;
  const minPen = Math.min(penLeft, penRight, penTop, penBottom);

  if (minPen === penLeft) return { x: box.minX - radius, y };
  if (minPen === penRight) return { x: box.maxX + radius, y };
  if (minPen === penTop) return { x, y: box.minY - radius };
  return { x, y: box.maxY + radius };
}

function clampToPlayable(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(PLAYABLE_BOUNDS.minX, Math.min(PLAYABLE_BOUNDS.maxX, x)),
    y: Math.max(PLAYABLE_BOUNDS.minY, Math.min(PLAYABLE_BOUNDS.maxY, y)),
  };
}

function createInitialPlayer(characterId: CharacterId): PlayerState {
  const cfg = CHARACTERS[characterId];
  return {
    characterId,
    x: PLAYER_SPAWN.x,
    y: PLAYER_SPAWN.y,
    facingX: 1,
    isMoving: false,
    animTimer: 0,
    hp: cfg.baseHp,
    maxHp: cfg.baseHp,
    baseSpeed: cfg.baseSpeed,
    baseMagnetRadius: cfg.baseMagnetRadius,
    baseCooldownMult: cfg.baseCooldownMult,
    knockbackMult: cfg.knockbackMult,
    damageBonusMult: 1.0,
    invulnTimer: 0,
    level: 1,
    xp: 0,
    xpToNext: xpRequired(1),
    orbitAngle: 0,
    auraPulseTimer: 0,
    weapons: { [cfg.starterWeapon]: 1 },
    passives: {},
    weaponTimers: {},
    pentunganHitCooldowns: {},
  };
}

export class GameEngine {
  private readonly rng: () => number;
  private readonly storage?: StorageLike;
  private readonly spatialHash = new SpatialHashGrid<EnemyEntity>(48, 16);
  private readonly scratchNeighbors: EnemyEntity[] = [];

  private status: GameStatus = 'CHAR_SELECT';
  private selectedCharacter: CharacterId;
  private elapsedSeconds = 0;
  private kills = 0;
  private nextId = 1;
  private player: PlayerState;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private pickups: PickupEntity[] = [];
  private pendingChoices: UpgradeChoice[] = [];
  private wave: WaveState = {
    spawnTimer: 0.4,
    miniBossSpawned: false,
    bossSpawned: false,
    currentPhaseIndex: 0,
  };
  private save: SaveDataV1;
  private isNewRecordSurvival = false;
  private isNewRecordKills = false;

  constructor(options: { rng?: () => number; storage?: StorageLike } = {}) {
    this.rng = options.rng ?? Math.random;
    this.storage = options.storage;
    this.save = loadSave(this.storage);
    this.selectedCharacter = this.save.lastCharacter;
    this.player = createInitialPlayer(this.selectedCharacter);
  }

  getSnapshot(): GameStateSnapshot {
    return {
      status: this.status,
      selectedCharacter: this.selectedCharacter,
      elapsedSeconds: this.elapsedSeconds,
      kills: this.kills,
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      pickups: this.pickups,
      pendingChoices: this.pendingChoices,
      wave: this.wave,
      save: this.save,
      isNewRecordSurvival: this.isNewRecordSurvival,
      isNewRecordKills: this.isNewRecordKills,
    };
  }

  selectCharacter(characterId: CharacterId): void {
    this.selectedCharacter = characterId;
    if (this.status === 'CHAR_SELECT') {
      this.player = createInitialPlayer(characterId);
    }
  }

  startRun(characterId: CharacterId = this.selectedCharacter): GameEvent[] {
    this.selectedCharacter = characterId;
    this.status = 'PLAYING';
    this.elapsedSeconds = 0;
    this.kills = 0;
    this.nextId = 1;
    this.player = createInitialPlayer(characterId);
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.pendingChoices = [];
    this.wave = {
      spawnTimer: 0.35,
      miniBossSpawned: false,
      bossSpawned: false,
      currentPhaseIndex: 0,
    };
    this.isNewRecordSurvival = false;
    this.isNewRecordKills = false;
    this.save = saveProgress({ ...this.save, lastCharacter: characterId }, this.storage);
    return [{ type: 'WAVE_PHASE', phaseIndex: 0, title: '00:00 — SEPI MULAI ANEH' }];
  }

  pause(): void {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
    }
  }

  resume(): void {
    if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
    }
  }

  quitToMenu(): void {
    this.status = 'CHAR_SELECT';
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.pendingChoices = [];
    this.player = createInitialPlayer(this.selectedCharacter);
  }

  toggleMute(): boolean {
    const muted = !this.save.muted;
    this.save = saveProgress({ ...this.save, muted }, this.storage);
    return muted;
  }

  selectUpgrade(choiceIndex: number): GameEvent[] {
    if (this.status !== 'LEVEL_UP') return [];
    const choice = this.pendingChoices[choiceIndex];
    if (!choice) return [];
    applyUpgradeChoice(this.player, choice);
    this.pendingChoices = [];
    this.status = 'PLAYING';
    return [];
  }

  debugSpawnEnemy(kind: EnemyKind, x: number, y: number): EnemyEntity {
    const enemy = createEnemyEntity(this.nextId++, kind, x, y);
    this.enemies.push(enemy);
    return enemy;
  }

  debugSpawnPickup(pickup: Omit<PickupEntity, 'id'>): PickupEntity {
    const entity: PickupEntity = { id: this.nextId++, ...pickup };
    this.pickups.push(entity);
    return entity;
  }

  debugSetElapsedSeconds(seconds: number): void {
    this.elapsedSeconds = Math.max(0, seconds);
  }

  update(rawDt: number, input: InputState): GameEvent[] {
    if (this.status !== 'PLAYING') {
      return [];
    }

    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    const events: GameEvent[] = [];

    // Check XP carry-over immediately before advancing simulation
    if (this.tryTriggerLevelUp(events)) {
      return events;
    }

    this.elapsedSeconds += dt;
    this.updatePlayer(dt, input);

    // Wave spawning
    let activeRegularCount = 0;
    for (let i = 0; i < this.enemies.length; i += 1) {
      const k = this.enemies[i].kind;
      if (k !== 'genderuwo' && k !== 'pocong_merah') activeRegularCount += 1;
    }

    const waveRes = updateWaveDirector({
      dt,
      elapsedSeconds: this.elapsedSeconds,
      wave: this.wave,
      playerX: this.player.x,
      playerY: this.player.y,
      activeRegularCount,
      nextEntityId: () => this.nextId++,
      rng: this.rng,
    });
    for (let i = 0; i < waveRes.spawned.length; i += 1) {
      this.enemies.push(waveRes.spawned[i]);
    }
    for (let i = 0; i < waveRes.events.length; i += 1) {
      events.push(waveRes.events[i]);
    }

    // Build spatial hash for fast O(1) neighbor queries
    this.spatialHash.clear();
    for (let i = 0; i < this.enemies.length; i += 1) {
      this.spatialHash.insert(this.enemies[i]);
    }

    // Weapons & Player Projectiles
    updateWeapons({
      dt,
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      spatialHash: this.spatialHash,
      scratchNeighbors: this.scratchNeighbors,
      nextProjectileId: () => this.nextId++,
      onDamageEnemy: (enemy, damage, kbFromX, kbFromY, knockbackPower) => {
        this.damageEnemy(enemy, damage, kbFromX, kbFromY, knockbackPower, events);
      },
      events,
    });

    // Enemy AI, movement, soft separation & player contact damage
    this.updateEnemies(dt, events);

    // Enemy projectiles (Kuntilanak spirit orbs)
    this.updateEnemyProjectiles(dt, events);

    // Cleanup dead enemies, spawn XP gems / Peti Ronda, check Boss victory
    const bossKilled = this.processDeadEnemies(events);
    if (bossKilled) {
      this.finishRun(true, events);
      return events;
    }

    if (this.player.hp <= 0) {
      this.finishRun(false, events);
      return events;
    }

    // Pickups, XP magnet, gem merging, and level-up trigger
    this.updatePickups(dt, events);
    this.mergeExcessGems();
    this.tryTriggerLevelUp(events);

    return events;
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.auraPulseTimer > 0) p.auraPulseTimer = Math.max(0, p.auraPulseTimer - dt);

    let mx = input.moveX;
    let my = input.moveY;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    p.isMoving = len > 0.05;
    p.animTimer += dt;

    if (Math.abs(mx) > 0.05) {
      p.facingX = mx >= 0 ? 1 : -1;
    }

    if (p.isMoving) {
      const { moveSpeed } = getEffectiveStats(p);
      const nextX = p.x + mx * moveSpeed * dt;
      const nextY = p.y + my * moveSpeed * dt;
      const resolved = resolveCircleAABB(nextX, nextY, PLAYER_RADIUS, POS_RONDA_BOX);
      const clamped = clampToPlayable(resolved.x, resolved.y);
      p.x = clamped.x;
      p.y = clamped.y;
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    damage: number,
    kbFromX: number,
    kbFromY: number,
    knockbackPower: number,
    events: GameEvent[],
  ): void {
    if (enemy.hp <= 0) return;
    enemy.hp -= damage;
    enemy.hitFlashTimer = 0.06;
    events.push({ type: 'HIT_ENEMY', x: enemy.x, y: enemy.y, damage });

    let resist = ENEMIES[enemy.kind].knockbackResist;
    if (
      enemy.bossState &&
      (enemy.bossState.phase === 'CHARGING' ||
        enemy.bossState.phase === 'CHARGE_TELEGRAPH' ||
        enemy.bossState.phase === 'SLAM_TELEGRAPH' ||
        enemy.bossState.phase === 'SLAM_SHOCKWAVE')
    ) {
      resist = 0;
    }

    if (resist > 0 && knockbackPower > 0) {
      const dx = enemy.x - kbFromX;
      const dy = enemy.y - kbFromY;
      const dist = Math.hypot(dx, dy) || 1;
      enemy.knockbackVx = (dx / dist) * knockbackPower * resist;
      enemy.knockbackVy = (dy / dist) * knockbackPower * resist;
    }
  }

  private damagePlayer(damage: number, events: GameEvent[]): void {
    if (this.player.invulnTimer > 0 || this.player.hp <= 0) return;
    this.player.hp = Math.max(0, this.player.hp - damage);
    this.player.invulnTimer = PLAYER_IFRAMES;
    events.push({ type: 'PLAYER_HURT', damage });
  }

  private updateEnemies(dt: number, events: GameEvent[]): void {
    const p = this.player;
    const kbDecay = Math.max(0, 1 - 10 * dt);

    for (let i = 0; i < this.enemies.length; i += 1) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;

      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
        if (e.slowTimer === 0) e.slowFactor = 0;
      }

      const slowMult = 1 - e.slowFactor;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 1) e.facingX = dx >= 0 ? 1 : -1;

      if (e.kind === 'tuyul') {
        const spd = ENEMIES.tuyul.speed * slowMult;
        e.vx = (dx / dist) * spd;
        e.vy = (dy / dist) * spd;
      } else if (e.kind === 'pocong' || e.kind === 'pocong_merah') {
        const pauseDur = e.kind === 'pocong_merah' ? 0.45 : 0.6;
        const dashDur = 0.35;
        const dashSpd = ENEMIES[e.kind].speed * slowMult;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.isDashing = !e.isDashing;
          if (e.isDashing) {
            e.aiTimer = dashDur;
            e.dashVx = (dx / dist) * dashSpd;
            e.dashVy = (dy / dist) * dashSpd;
          } else {
            e.aiTimer = pauseDur;
            e.dashVx = 0;
            e.dashVy = 0;
          }
        }
        e.vx = e.isDashing ? e.dashVx : 0;
        e.vy = e.isDashing ? e.dashVy : 0;
      } else if (e.kind === 'kuntilanak') {
        const spd = ENEMIES.kuntilanak.speed * slowMult;
        e.vx = (dx / dist) * spd;
        e.vy = (dy / dist) * spd;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0 && dist < 140) {
          e.aiTimer = 3.2;
          const orbSpd = 65;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'spirit_orb',
            owner: 'ENEMY',
            x: e.x,
            y: e.y,
            vx: (dx / dist) * orbSpd,
            vy: (dy / dist) * orbSpd,
            angle: Math.atan2(dy, dx),
            damage: 12,
            radius: 4,
            pierceLeft: 1,
            lifetime: 3.5,
            hitEnemyIds: new Set<number>(),
          });
        }
      } else if (e.kind === 'genderuwo' && e.bossState) {
        this.updateBossAi(e, dt, dx, dy, dist, slowMult, events);
      }

      // Soft separation push via spatial hash to prevent sprite stacking
      let sepX = 0;
      let sepY = 0;
      if (e.kind !== 'genderuwo') {
        const neighbors = this.spatialHash.query(e.x, e.y, e.radius * 2.1, this.scratchNeighbors);
        for (let n = 0; n < neighbors.length; n += 1) {
          const other = neighbors[n];
          if (other.id === e.id || other.hp <= 0) continue;
          const odx = e.x - other.x;
          const ody = e.y - other.y;
          const oDistSq = odx * odx + ody * ody;
          const minSep = e.radius + other.radius;
          if (oDistSq > 0.001 && oDistSq < minSep * minSep) {
            const oDist = Math.sqrt(oDistSq);
            const factor = (minSep - oDist) / minSep;
            sepX += (odx / oDist) * factor * 48;
            sepY += (ody / oDist) * factor * 48;
          }
        }
      }

      const nextX = e.x + (e.vx + e.knockbackVx + sepX) * dt;
      const nextY = e.y + (e.vy + e.knockbackVy + sepY) * dt;
      e.knockbackVx *= kbDecay;
      e.knockbackVy *= kbDecay;

      const resolved = resolveCircleAABB(nextX, nextY, e.radius, POS_RONDA_BOX);
      const clamped = clampToPlayable(resolved.x, resolved.y);
      e.x = clamped.x;
      e.y = clamped.y;

      // Contact collision with player
      const cdx = p.x - e.x;
      const cdy = p.y - e.y;
      const hitDist = PLAYER_RADIUS + e.radius;
      if (cdx * cdx + cdy * cdy <= hitDist * hitDist) {
        this.damagePlayer(e.contactDamage, events);
      }
    }
  }

  private updateBossAi(
    boss: EnemyEntity,
    dt: number,
    dx: number,
    dy: number,
    dist: number,
    slowMult: number,
    events: GameEvent[],
  ): void {
    const bs = boss.bossState!;
    boss.aiTimer -= dt;

    if (bs.phase === 'CHASE') {
      const spd = ENEMIES.genderuwo.speed * slowMult;
      boss.vx = (dx / dist) * spd;
      boss.vy = (dy / dist) * spd;
      if (boss.aiTimer <= 0) {
        if (bs.nextAttack === 'CHARGE') {
          bs.phase = 'CHARGE_TELEGRAPH';
          bs.phaseDuration = 0.7;
          boss.aiTimer = 0.7;
          const chargeLen = 175 * 0.6;
          bs.targetX = boss.x + (dx / dist) * chargeLen;
          bs.targetY = boss.y + (dy / dist) * chargeLen;
          boss.dashVx = (dx / dist) * 175;
          boss.dashVy = (dy / dist) * 175;
          boss.vx = 0;
          boss.vy = 0;
        } else {
          bs.phase = 'SLAM_TELEGRAPH';
          bs.phaseDuration = 0.8;
          boss.aiTimer = 0.8;
          bs.slamApplied = false;
          boss.vx = 0;
          boss.vy = 0;
        }
      }
    } else if (bs.phase === 'CHARGE_TELEGRAPH') {
      boss.vx = 0;
      boss.vy = 0;
      if (boss.aiTimer <= 0) {
        bs.phase = 'CHARGING';
        bs.phaseDuration = 0.6;
        boss.aiTimer = 0.6;
        boss.isDashing = true;
      }
    } else if (bs.phase === 'CHARGING') {
      boss.vx = boss.dashVx;
      boss.vy = boss.dashVy;
      if (boss.aiTimer <= 0) {
        boss.isDashing = false;
        bs.phase = 'CHASE';
        bs.nextAttack = 'SLAM';
        bs.phaseDuration = 3.0;
        boss.aiTimer = 3.0;
      }
    } else if (bs.phase === 'SLAM_TELEGRAPH') {
      boss.vx = 0;
      boss.vy = 0;
      if (boss.aiTimer <= 0) {
        bs.phase = 'SLAM_SHOCKWAVE';
        bs.phaseDuration = 0.2;
        boss.aiTimer = 0.2;
        if (!bs.slamApplied) {
          bs.slamApplied = true;
          const slamRadius = 52;
          events.push({ type: 'BOSS_SLAM', x: boss.x, y: boss.y, radius: slamRadius });
          if (Math.hypot(this.player.x - boss.x, this.player.y - boss.y) <= slamRadius + PLAYER_RADIUS) {
            this.damagePlayer(26, events);
          }
        }
      }
    } else if (bs.phase === 'SLAM_SHOCKWAVE') {
      boss.vx = 0;
      boss.vy = 0;
      if (boss.aiTimer <= 0) {
        bs.phase = 'CHASE';
        bs.nextAttack = 'CHARGE';
        bs.phaseDuration = 3.0;
        boss.aiTimer = 3.0;
      }
    }
  }

  private updateEnemyProjectiles(dt: number, events: GameEvent[]): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const proj = this.projectiles[i];
      if (proj.owner !== 'ENEMY') continue;

      proj.lifetime -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.lifetime <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const dx = p.x - proj.x;
      const dy = p.y - proj.y;
      const hitDist = PLAYER_RADIUS + proj.radius;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        this.damagePlayer(proj.damage, events);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private processDeadEnemies(events: GameEvent[]): boolean {
    let bossKilled = false;
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      if (e.hp > 0) continue;

      this.kills += 1;
      events.push({ type: 'ENEMY_KILLED', kind: e.kind, x: e.x, y: e.y });

      if (e.kind === 'genderuwo') {
        bossKilled = true;
      } else if (e.kind === 'pocong_merah') {
        this.pickups.push({
          id: this.nextId++,
          kind: 'PETI_RONDA',
          x: e.x,
          y: e.y,
          xpValue: 50,
          healValue: 40,
          magnetized: false,
          spawnAge: 0,
        });
      } else {
        this.pickups.push({
          id: this.nextId++,
          kind: 'XP_GEM',
          x: e.x,
          y: e.y,
          xpValue: ENEMIES[e.kind].xpDrop,
          healValue: 0,
          magnetized: false,
          spawnAge: 0,
        });
      }

      this.enemies.splice(i, 1);
    }
    return bossKilled;
  }

  private updatePickups(dt: number, events: GameEvent[]): void {
    const p = this.player;
    const { pickupRadius } = getEffectiveStats(p);

    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const item = this.pickups[i];
      item.spawnAge += dt;

      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const dist = Math.hypot(dx, dy);

      if (item.kind === 'PETI_RONDA') {
        if (dist <= CHEST_PICKUP_RADIUS + PLAYER_RADIUS) {
          p.hp = Math.min(p.maxHp, p.hp + item.healValue);
          p.xp += item.xpValue;
          events.push({
            type: 'PICKUP_CHEST',
            x: item.x,
            y: item.y,
            heal: item.healValue,
            xp: item.xpValue,
          });
          this.pickups.splice(i, 1);
        }
        continue;
      }

      if (dist <= pickupRadius) {
        item.magnetized = true;
      }

      if (item.magnetized) {
        const pullSpeed = 220;
        if (dist <= 9) {
          p.xp += item.xpValue;
          events.push({ type: 'PICKUP_XP', value: item.xpValue });
          this.pickups.splice(i, 1);
          continue;
        }
        item.x += (dx / dist) * pullSpeed * dt;
        item.y += (dy / dist) * pullSpeed * dt;
      }
    }
  }

  private mergeExcessGems(): void {
    const { pickupRadius } = getEffectiveStats(this.player);
    let gemCount = 0;
    for (let i = 0; i < this.pickups.length; i += 1) {
      if (this.pickups[i].kind === 'XP_GEM') gemCount += 1;
    }

    while (gemCount > MAX_GEMS) {
      const candidates: Array<{ index: number; age: number; outside: boolean }> = [];
      for (let i = 0; i < this.pickups.length; i += 1) {
        const item = this.pickups[i];
        if (item.kind !== 'XP_GEM') continue;
        const dist = Math.hypot(item.x - this.player.x, item.y - this.player.y);
        candidates.push({
          index: i,
          age: item.spawnAge,
          outside: !item.magnetized && dist > pickupRadius,
        });
      }

      // Prefer oldest gems outside magnet radius
      candidates.sort((a, b) => {
        if (a.outside !== b.outside) return a.outside ? -1 : 1;
        return b.age - a.age;
      });

      const batchCount = Math.min(GEM_MERGE_BATCH, candidates.length);
      if (batchCount < 2) break;

      const pickedIndices = candidates
        .slice(0, batchCount)
        .map((c) => c.index)
        .sort((a, b) => b - a);

      let sumXp = 0;
      let sumX = 0;
      let sumY = 0;
      for (let i = 0; i < pickedIndices.length; i += 1) {
        const [removed] = this.pickups.splice(pickedIndices[i], 1);
        sumXp += removed.xpValue;
        sumX += removed.x;
        sumY += removed.y;
      }

      this.pickups.push({
        id: this.nextId++,
        kind: 'XP_GEM',
        x: sumX / batchCount,
        y: sumY / batchCount,
        xpValue: sumXp,
        healValue: 0,
        magnetized: false,
        spawnAge: 0,
      });

      gemCount = gemCount - batchCount + 1;
    }
  }

  private tryTriggerLevelUp(events: GameEvent[]): boolean {
    if (this.player.xp < this.player.xpToNext) return false;
    this.player.xp -= this.player.xpToNext;
    this.player.level += 1;
    this.player.xpToNext = xpRequired(this.player.level);
    this.pendingChoices = generateUpgradeChoices(this.player, this.rng);
    this.status = 'LEVEL_UP';
    events.push({ type: 'LEVEL_UP', newLevel: this.player.level });
    return true;
  }

  private finishRun(won: boolean, events: GameEvent[]): void {
    this.status = won ? 'VICTORY' : 'GAME_OVER';
    const recorded = recordRunResult(
      this.save,
      {
        won,
        elapsedSeconds: this.elapsedSeconds,
        kills: this.kills,
        characterId: this.selectedCharacter,
      },
      this.storage,
    );
    this.save = recorded.save;
    this.isNewRecordSurvival = recorded.isNewRecordSurvival;
    this.isNewRecordKills = recorded.isNewRecordKills;

    events.push({
      type: won ? 'VICTORY' : 'GAME_OVER',
      elapsedSeconds: this.elapsedSeconds,
      kills: this.kills,
    });
  }
}
