import {
  CONSUMABLES,
  MAX_ITEM_LEVEL,
  PASSIVES,
  PASSIVE_ORDER,
  WEAPONS,
  WEAPON_ORDER,
} from './config';
import type { PassiveId, PlayerState, UpgradeChoice, WeaponId } from './types';

export interface EffectivePlayerStats {
  moveSpeed: number;
  pickupRadius: number;
  cooldownMult: number;
}

export function getEffectiveStats(player: PlayerState): EffectivePlayerStats {
  const speedLv = player.passives.sendal_lari ?? 0;
  const magnetLv = player.passives.kantong_magnet ?? 0;
  const refleksLv = player.passives.refleks_ronda ?? 0;

  return {
    moveSpeed: player.baseSpeed * (1 + 0.1 * speedLv),
    pickupRadius: player.baseMagnetRadius * (1 + 0.25 * magnetLv),
    cooldownMult: Math.max(0.25, player.baseCooldownMult * (1 - 0.09 * refleksLv)),
  };
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

export function generateUpgradeChoices(
  player: PlayerState,
  rng: () => number,
): UpgradeChoice[] {
  const pool: UpgradeChoice[] = [];

  for (const weaponId of WEAPON_ORDER) {
    const currentLv = player.weapons[weaponId] ?? 0;
    if (currentLv < MAX_ITEM_LEVEL) {
      const nextLv = currentLv + 1;
      const weapon = WEAPONS[weaponId];
      pool.push({
        kind: 'WEAPON',
        id: weaponId,
        nextLevel: nextLv,
        title: weapon.name,
        description: weapon.levels[nextLv - 1].desc,
      });
    }
  }

  for (const passiveId of PASSIVE_ORDER) {
    const currentLv = player.passives[passiveId] ?? 0;
    if (currentLv < MAX_ITEM_LEVEL) {
      const nextLv = currentLv + 1;
      const passive = PASSIVES[passiveId];
      pool.push({
        kind: 'PASSIVE',
        id: passiveId,
        nextLevel: nextLv,
        title: passive.name,
        description: passive.desc,
      });
    }
  }

  shuffleInPlace(pool, rng);
  const selected: UpgradeChoice[] = pool.slice(0, 3);

  if (selected.length < 3) {
    const consumables = CONSUMABLES.map<UpgradeChoice>((c) => ({
      kind: c.kind,
      id: c.id,
      title: c.title,
      description: c.description,
    }));
    shuffleInPlace(consumables, rng);
    for (const fallback of consumables) {
      if (selected.length >= 3) break;
      if (!selected.some((existing) => existing.id === fallback.id)) {
        selected.push(fallback);
      }
    }
  }

  return selected;
}

export function applyUpgradeChoice(player: PlayerState, choice: UpgradeChoice): void {
  if (choice.kind === 'WEAPON') {
    const id = choice.id as WeaponId;
    const current = player.weapons[id] ?? 0;
    player.weapons[id] = Math.min(MAX_ITEM_LEVEL, current + 1);
    return;
  }

  if (choice.kind === 'PASSIVE') {
    const id = choice.id as PassiveId;
    const current = player.passives[id] ?? 0;
    const next = Math.min(MAX_ITEM_LEVEL, current + 1);
    if (next > current) {
      player.passives[id] = next;
      if (id === 'kopi_hitam') {
        player.maxHp += 20;
        const healAmount = Math.round(player.maxHp * 0.25);
        player.hp = Math.min(player.maxHp, player.hp + healAmount);
      }
    }
    return;
  }

  if (choice.kind === 'CONSUMABLE_HEAL') {
    const healAmount = Math.round(player.maxHp * 0.35);
    player.hp = Math.min(player.maxHp, player.hp + healAmount);
    return;
  }

  if (choice.kind === 'CONSUMABLE_DAMAGE') {
    player.damageBonusMult += 0.1;
    return;
  }

  if (choice.kind === 'CONSUMABLE_MAX_HP') {
    player.maxHp += 15;
    player.hp = Math.min(player.maxHp, player.hp + 15);
  }
}
