import type { CharacterId, SaveDataV1 } from './types';

export const SAVE_KEY = 'ronda_malam_save_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const VALID_CHARACTERS = new Set<CharacterId>(['hansip', 'jamu', 'anakkos']);

export function createDefaultSave(): SaveDataV1 {
  return {
    version: 1,
    bestSurvivalSeconds: 0,
    totalWins: 0,
    bestKills: 0,
    lastCharacter: 'hansip',
    muted: false,
  };
}

function getDefaultStorage(): StorageLike | undefined {
  try {
    const maybe = (globalThis as { localStorage?: StorageLike }).localStorage;
    return maybe;
  } catch {
    return undefined;
  }
}

function sanitizeNonNegInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.floor(value);
}

function sanitizeSave(raw: unknown): SaveDataV1 {
  const fallback = createDefaultSave();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }
  const obj = raw as Record<string, unknown>;
  const lastCharacter =
    typeof obj.lastCharacter === 'string' && VALID_CHARACTERS.has(obj.lastCharacter as CharacterId)
      ? (obj.lastCharacter as CharacterId)
      : fallback.lastCharacter;

  return {
    version: 1,
    bestSurvivalSeconds: sanitizeNonNegInt(obj.bestSurvivalSeconds),
    totalWins: sanitizeNonNegInt(obj.totalWins),
    bestKills: sanitizeNonNegInt(obj.bestKills),
    lastCharacter,
    muted: typeof obj.muted === 'boolean' ? obj.muted : fallback.muted,
  };
}

export function loadSave(storage: StorageLike | undefined = getDefaultStorage()): SaveDataV1 {
  if (!storage) {
    return createDefaultSave();
  }
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) {
      return createDefaultSave();
    }
    const parsed: unknown = JSON.parse(raw);
    return sanitizeSave(parsed);
  } catch {
    return createDefaultSave();
  }
}

export function saveProgress(
  data: SaveDataV1,
  storage: StorageLike | undefined = getDefaultStorage(),
): SaveDataV1 {
  const clean = sanitizeSave(data);
  if (!storage) {
    return clean;
  }
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(clean));
  } catch {
    // Graceful memory fallback when storage is private/blocked/full
  }
  return clean;
}

export function recordRunResult(
  prev: SaveDataV1,
  result: { won: boolean; elapsedSeconds: number; kills: number; characterId: CharacterId },
  storage: StorageLike | undefined = getDefaultStorage(),
): { save: SaveDataV1; isNewRecordSurvival: boolean; isNewRecordKills: boolean } {
  const sec = sanitizeNonNegInt(result.elapsedSeconds);
  const kills = sanitizeNonNegInt(result.kills);
  const isNewRecordSurvival = sec > prev.bestSurvivalSeconds;
  const isNewRecordKills = kills > prev.bestKills;

  const updated: SaveDataV1 = {
    version: 1,
    bestSurvivalSeconds: Math.max(prev.bestSurvivalSeconds, sec),
    totalWins: prev.totalWins + (result.won ? 1 : 0),
    bestKills: Math.max(prev.bestKills, kills),
    lastCharacter: result.characterId,
    muted: prev.muted,
  };

  return {
    save: saveProgress(updated, storage),
    isNewRecordSurvival,
    isNewRecordKills,
  };
}
