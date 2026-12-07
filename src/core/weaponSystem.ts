import {
  AURA_BASE_TICK,
  BASE_KNOCKBACK,
  KETAPEL_SPEED,
  PENTUNGAN_HIT_COOLDOWN,
  SANDAL_MAX_DIST,
  SANDAL_RETURN_SPEED,
  SANDAL_SPEED,
  WEAPONS,
} from './config';
import type { SpatialHashGrid } from './spatialHash';
import type { EnemyEntity, GameEvent, PlayerState, ProjectileEntity } from './types';
import { getEffectiveStats } from './upgradeSystem';

const DEG_TO_RAD = Math.PI / 180;

export interface WeaponUpdateParams {
  dt: number;
  player: PlayerState;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  spatialHash: SpatialHashGrid<EnemyEntity>;
  scratchNeighbors: EnemyEntity[];
  nextProjectileId: () => number;
  onDamageEnemy: (
    enemy: EnemyEntity,
    damage: number,
    kbFromX: number,
    kbFromY: number,
    knockbackPower: number,
  ) => void;
  events: GameEvent[];
}

export function getPentunganPositions(
  player: PlayerState,
): Array<{ x: number; y: number; angle: number }> {
  const lv = player.weapons.pentungan ?? 0;
  if (lv <= 0) return [];
  const spec = WEAPONS.pentungan.levels[lv - 1];
  const out: Array<{ x: number; y: number; angle: number }> = [];
  for (let i = 0; i < spec.count; i += 1) {
    const angle = player.orbitAngle + (i * Math.PI * 2) / spec.count;
    out.push({
      x: player.x + Math.cos(angle) * spec.radius,
      y: player.y + Math.sin(angle) * spec.radius,
      angle,
    });
  }
  return out;
}

function findNearestEnemy(player: PlayerState, enemies: EnemyEntity[]): EnemyEntity | null {
  let nearest: EnemyEntity | null = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < enemies.length; i += 1) {
    const e = enemies[i];
    if (e.hp <= 0) continue;
    const dx = e.x - player.x;
    const dy = e.y - player.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      nearest = e;
    }
  }
  return nearest;
}

function getSpreadAngles(count: number, pairDeg: number, tripleDeg: number): number[] {
  if (count <= 1) return [0];
  if (count === 2) return [-pairDeg * DEG_TO_RAD, pairDeg * DEG_TO_RAD];
  return [-tripleDeg * DEG_TO_RAD, 0, tripleDeg * DEG_TO_RAD];
}

export function updateWeapons(params: WeaponUpdateParams): void {
  const {
    dt,
    player,
    enemies,
    projectiles,
    spatialHash,
    scratchNeighbors,
    nextProjectileId,
    onDamageEnemy,
    events,
  } = params;

  const stats = getEffectiveStats(player);

  // Decay Pentungan per-enemy hit cooldowns
  for (const key of Object.keys(player.pentunganHitCooldowns)) {
    const id = Number(key);
    const remaining = player.pentunganHitCooldowns[id] - dt;
    if (remaining <= 0) {
      delete player.pentunganHitCooldowns[id];
    } else {
      player.pentunganHitCooldowns[id] = remaining;
    }
  }

  // 1. Pentungan Orbit
  const pentLv = player.weapons.pentungan ?? 0;
  if (pentLv > 0) {
    const spec = WEAPONS.pentungan.levels[pentLv - 1];
    player.orbitAngle =
      (player.orbitAngle + (spec.angularSpeed / stats.cooldownMult) * dt) % (Math.PI * 2);
    const clubPositions = getPentunganPositions(player);
    const dmg = Math.round(spec.damage * player.damageBonusMult);
    const kbPower = BASE_KNOCKBACK * player.knockbackMult;

    for (let c = 0; c < clubPositions.length; c += 1) {
      const club = clubPositions[c];
      const hits = spatialHash.query(club.x, club.y, 7, scratchNeighbors);
      for (let h = 0; h < hits.length; h += 1) {
        const enemy = hits[h];
        if (enemy.hp <= 0 || player.pentunganHitCooldowns[enemy.id] !== undefined) continue;
        player.pentunganHitCooldowns[enemy.id] = PENTUNGAN_HIT_COOLDOWN;
        onDamageEnemy(enemy, dmg, player.x, player.y, kbPower);
      }
    }
  }

  // 2. Aura Garam & Jamu
  const auraLv = player.weapons.aura_garam ?? 0;
  if (auraLv > 0) {
    const spec = WEAPONS.aura_garam.levels[auraLv - 1];
    const inAura = spatialHash.query(player.x, player.y, spec.radius, scratchNeighbors);
    for (let i = 0; i < inAura.length; i += 1) {
      const enemy = inAura[i];
      if (enemy.hp <= 0) continue;
      enemy.slowTimer = Math.max(enemy.slowTimer, 0.2);
      enemy.slowFactor = Math.max(enemy.slowFactor, spec.slowFactor);
    }

    const timer = (player.weaponTimers.aura_garam ?? 0) - dt;
    if (timer <= 0) {
      player.weaponTimers.aura_garam = AURA_BASE_TICK * stats.cooldownMult;
      player.auraPulseTimer = 0.16;
      const dmg = Math.round(spec.damage * player.damageBonusMult);
      for (let i = 0; i < inAura.length; i += 1) {
        const enemy = inAura[i];
        if (enemy.hp <= 0) continue;
        onDamageEnemy(enemy, dmg, player.x, player.y, BASE_KNOCKBACK * 0.25 * player.knockbackMult);
      }
    } else {
      player.weaponTimers.aura_garam = timer;
    }
  }

  // 3. Sandal Terbang Boomerang
  const sandalLv = player.weapons.sandal ?? 0;
  if (sandalLv > 0) {
    const spec = WEAPONS.sandal.levels[sandalLv - 1];
    const timer = (player.weaponTimers.sandal ?? 0) - dt;
    if (timer <= 0) {
      player.weaponTimers.sandal = spec.cooldown * stats.cooldownMult;
      const nearest = findNearestEnemy(player, enemies);
      const baseAngle = nearest
        ? Math.atan2(nearest.y - player.y, nearest.x - player.x)
        : player.facingX === 1
          ? 0
          : Math.PI;
      const offsets = getSpreadAngles(spec.count, 15, 20);
      const dmg = Math.round(spec.damage * player.damageBonusMult);

      for (let i = 0; i < offsets.length; i += 1) {
        const angle = baseAngle + offsets[i];
        projectiles.push({
          id: nextProjectileId(),
          kind: 'sandal',
          owner: 'PLAYER',
          x: player.x,
          y: player.y,
          vx: Math.cos(angle) * SANDAL_SPEED,
          vy: Math.sin(angle) * SANDAL_SPEED,
          angle,
          damage: dmg,
          radius: spec.radius,
          pierceLeft: spec.pierce,
          returning: false,
          travelled: 0,
          lifetime: 3.5,
          hitEnemyIds: new Set<number>(),
        });
      }
      events.push({ type: 'SWING_SANDAL' });
    } else {
      player.weaponTimers.sandal = timer;
    }
  }

  // 4. Senter / Ketapel Proyektil
  const ketapelLv = player.weapons.ketapel ?? 0;
  if (ketapelLv > 0) {
    const spec = WEAPONS.ketapel.levels[ketapelLv - 1];
    const timer = (player.weaponTimers.ketapel ?? 0) - dt;
    if (timer <= 0) {
      player.weaponTimers.ketapel = spec.cooldown * stats.cooldownMult;
      const nearest = findNearestEnemy(player, enemies);
      const baseAngle = nearest
        ? Math.atan2(nearest.y - player.y, nearest.x - player.x)
        : player.facingX === 1
          ? 0
          : Math.PI;
      const offsets = getSpreadAngles(spec.count, 10, 12);
      const dmg = Math.round(spec.damage * player.damageBonusMult);

      for (let i = 0; i < offsets.length; i += 1) {
        const angle = baseAngle + offsets[i];
        projectiles.push({
          id: nextProjectileId(),
          kind: 'ketapel',
          owner: 'PLAYER',
          x: player.x,
          y: player.y,
          vx: Math.cos(angle) * KETAPEL_SPEED,
          vy: Math.sin(angle) * KETAPEL_SPEED,
          angle,
          damage: dmg,
          radius: spec.radius,
          pierceLeft: spec.pierce,
          lifetime: 2.0,
          hitEnemyIds: new Set<number>(),
        });
      }
      events.push({ type: 'SHOOT_KETAPEL' });
    } else {
      player.weaponTimers.ketapel = timer;
    }
  }

  // Update active player projectiles (sandal boomerang & ketapel bolts)
  for (let i = projectiles.length - 1; i >= 0; i -= 1) {
    const p = projectiles[i];
    if (p.owner !== 'PLAYER') continue;

    p.lifetime -= dt;
    if (p.kind === 'sandal') {
      p.angle += 14 * dt;
      if (!p.returning) {
        const stepX = p.vx * dt;
        const stepY = p.vy * dt;
        p.x += stepX;
        p.y += stepY;
        p.travelled = (p.travelled ?? 0) + Math.hypot(stepX, stepY);
        if (p.travelled >= SANDAL_MAX_DIST) {
          p.returning = true;
          p.hitEnemyIds.clear();
        }
      } else {
        const dx = player.x - p.x;
        const dy = player.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 10 || p.lifetime <= 0) {
          projectiles.splice(i, 1);
          continue;
        }
        p.vx = (dx / dist) * SANDAL_RETURN_SPEED;
        p.vy = (dy / dist) * SANDAL_RETURN_SPEED;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    if (p.lifetime <= 0) {
      projectiles.splice(i, 1);
      continue;
    }

    const hits = spatialHash.query(p.x, p.y, p.radius, scratchNeighbors);
    let removed = false;
    for (let h = 0; h < hits.length; h += 1) {
      const enemy = hits[h];
      if (enemy.hp <= 0 || p.hitEnemyIds.has(enemy.id)) continue;
      p.hitEnemyIds.add(enemy.id);
      const kbScale = p.kind === 'sandal' ? 0.6 : 0.45;
      onDamageEnemy(enemy, p.damage, p.x, p.y, BASE_KNOCKBACK * kbScale * player.knockbackMult);

      if (p.kind === 'ketapel') {
        p.pierceLeft -= 1;
        if (p.pierceLeft <= 0) {
          projectiles.splice(i, 1);
          removed = true;
          break;
        }
      }
    }
    if (removed) continue;
  }
}
