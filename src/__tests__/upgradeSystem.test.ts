import { describe, expect, it } from 'vitest';
import { CHARACTERS, PASSIVE_ORDER, WEAPON_ORDER, xpRequired } from '../core/config';
import { createMulberry32 } from '../core/rng';
import type { PlayerState } from '../core/types';
import {
  applyUpgradeChoice,
  generateUpgradeChoices,
  getEffectiveStats,
} from '../core/upgradeSystem';

function createMockPlayer(): PlayerState {
  const cfg = CHARACTERS.hansip;
  return {
    characterId: 'hansip',
    x: 800,
    y: 640,
    facingX: 1,
    isMoving: false,
    animTimer: 0,
    hp: cfg.baseHp,
    maxHp: cfg.baseHp,
    baseSpeed: cfg.baseSpeed,
    baseMagnetRadius: cfg.baseMagnetRadius,
    baseCooldownMult: cfg.baseCooldownMult,
    knockbackMult: cfg.knockbackMult,
    damageBonusMult: 1,
    invulnTimer: 0,
    level: 1,
    xp: 0,
    xpToNext: xpRequired(1),
    orbitAngle: 0,
    auraPulseTimer: 0,
    weapons: { pentungan: 1 },
    passives: {},
    weaponTimers: {},
    pentunganHitCooldowns: {},
  };
}

describe('upgradeSystem', () => {
  it('always returns 3 unique cards and never exceeds level 5', () => {
    const player = createMockPlayer();
    const rng = createMulberry32(42);

    for (let step = 0; step < 50; step += 1) {
      const choices = generateUpgradeChoices(player, rng);
      expect(choices).toHaveLength(3);
      const uniqueIds = new Set(choices.map((c) => c.id));
      expect(uniqueIds.size).toBe(3);

      applyUpgradeChoice(player, choices[0]);

      for (const wId of WEAPON_ORDER) {
        expect(player.weapons[wId] ?? 0).toBeLessThanOrEqual(5);
      }
      for (const pId of PASSIVE_ORDER) {
        expect(player.passives[pId] ?? 0).toBeLessThanOrEqual(5);
      }
    }
  });

  it('fills remaining slots with unique consumables when all items are Level 5', () => {
    const player = createMockPlayer();
    for (const wId of WEAPON_ORDER) player.weapons[wId] = 5;
    for (const pId of PASSIVE_ORDER) player.passives[pId] = 5;

    const choices = generateUpgradeChoices(player, createMulberry32(7));
    expect(choices).toHaveLength(3);
    expect(choices.map((c) => c.kind).sort()).toEqual([
      'CONSUMABLE_DAMAGE',
      'CONSUMABLE_HEAL',
      'CONSUMABLE_MAX_HP',
    ]);

    player.hp = 40;
    const healChoice = choices.find((c) => c.kind === 'CONSUMABLE_HEAL')!;
    applyUpgradeChoice(player, healChoice);
    expect(player.hp).toBe(40 + Math.round(player.maxHp * 0.35));

    const dmgChoice = choices.find((c) => c.kind === 'CONSUMABLE_DAMAGE')!;
    applyUpgradeChoice(player, dmgChoice);
    expect(player.damageBonusMult).toBeCloseTo(1.1);

    const maxHpBefore = player.maxHp;
    const hpBefore = player.hp;
    const maxHpChoice = choices.find((c) => c.kind === 'CONSUMABLE_MAX_HP')!;
    applyUpgradeChoice(player, maxHpChoice);
    expect(player.maxHp).toBe(maxHpBefore + 15);
    expect(player.hp).toBe(hpBefore + 15);
  });

  it('fills partial remaining slots with unique consumables when fewer than 3 items remain under Lv5', () => {
    const player = createMockPlayer();
    for (const wId of WEAPON_ORDER) player.weapons[wId] = 5;
    for (const pId of PASSIVE_ORDER) player.passives[pId] = 5;
    player.weapons.ketapel = 4;

    const choices = generateUpgradeChoices(player, createMulberry32(19));
    expect(choices).toHaveLength(3);
    expect(new Set(choices.map((c) => c.id)).size).toBe(3);
    expect(choices.filter((c) => c.kind === 'WEAPON')).toHaveLength(1);
    expect(choices.filter((c) => c.kind.startsWith('CONSUMABLE_'))).toHaveLength(2);
  });

  it('applies passive stat scaling accurately including kopi_hitam heal', () => {
    const player = createMockPlayer();
    player.hp = 60;
    player.passives.sendal_lari = 3;
    player.passives.kantong_magnet = 2;
    player.passives.refleks_ronda = 4;

    const stats = getEffectiveStats(player);
    expect(stats.moveSpeed).toBeCloseTo(68 * 1.3);
    expect(stats.pickupRadius).toBeCloseTo(28 * 1.5);
    expect(stats.cooldownMult).toBeCloseTo(1 - 0.36);

    applyUpgradeChoice(player, {
      kind: 'PASSIVE',
      id: 'kopi_hitam',
      nextLevel: 1,
      title: 'Kopi Hitam',
      description: '+20 Max HP & pulih +25% Max HP',
    });
    expect(player.maxHp).toBe(140);
    expect(player.hp).toBe(60 + Math.round(140 * 0.25));
  });
});
