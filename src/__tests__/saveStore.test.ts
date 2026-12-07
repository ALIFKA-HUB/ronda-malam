import { describe, expect, it } from 'vitest';
import {
  createDefaultSave,
  loadSave,
  recordRunResult,
  SAVE_KEY,
  saveProgress,
  type StorageLike,
} from '../core/saveStore';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('saveStore', () => {
  it('returns default save on empty, corrupted, or malformed storage', () => {
    expect(loadSave(createMemoryStorage())).toEqual(createDefaultSave());
    expect(loadSave(createMemoryStorage({ [SAVE_KEY]: '{broken-json' }))).toEqual(
      createDefaultSave(),
    );
    expect(
      loadSave(
        createMemoryStorage({
          [SAVE_KEY]: JSON.stringify({
            version: 99,
            bestSurvivalSeconds: -50,
            totalWins: 'many',
            bestKills: NaN,
            lastCharacter: 'invalid_char',
            muted: 'yes',
          }),
        }),
      ),
    ).toEqual(createDefaultSave());
  });

  it('persists and updates bestSurvivalSeconds, totalWins, bestKills, and lastCharacter', () => {
    const storage = createMemoryStorage();
    const initial = loadSave(storage);
    const first = recordRunResult(
      initial,
      { won: false, elapsedSeconds: 142.8, kills: 75, characterId: 'jamu' },
      storage,
    );
    expect(first.isNewRecordSurvival).toBe(true);
    expect(first.isNewRecordKills).toBe(true);
    expect(first.save.bestSurvivalSeconds).toBe(142);
    expect(first.save.bestKills).toBe(75);
    expect(first.save.totalWins).toBe(0);
    expect(first.save.lastCharacter).toBe('jamu');

    const second = recordRunResult(
      first.save,
      { won: true, elapsedSeconds: 301.2, kills: 210, characterId: 'anakkos' },
      storage,
    );
    expect(second.save.totalWins).toBe(1);
    expect(second.save.bestSurvivalSeconds).toBe(301);
    expect(second.save.bestKills).toBe(210);
    expect(second.save.lastCharacter).toBe('anakkos');

    const reloaded = loadSave(storage);
    expect(reloaded).toEqual(second.save);
  });

  it('never throws when storage throws SecurityError or QuotaExceededError', () => {
    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error('Storage blocked');
      },
      setItem: () => {
        throw new Error('Quota exceeded');
      },
    };
    const loaded = loadSave(throwingStorage);
    expect(loaded).toEqual(createDefaultSave());
    const saved = saveProgress({ ...loaded, muted: true }, throwingStorage);
    expect(saved.muted).toBe(true);
  });
});
