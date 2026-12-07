import { describe, expect, it } from 'vitest';
import { type AudioContextLike, ChiptuneEngine } from '../audio/chiptuneEngine';
import type { GameEvent } from '../core/types';

interface FakeOscRecord {
  type: OscillatorType;
  startFreqs: number[];
  endFreqs: number[];
  startedAt: number[];
  stoppedAt: number[];
  connectedTo: unknown[];
}

interface FakeGainRecord {
  values: Array<{ value: number; time: number }>;
  connectedTo: unknown[];
}

function createFakeAudioContext(initialState: string = 'running'): {
  ctx: AudioContextLike;
  oscillators: FakeOscRecord[];
  gains: FakeGainRecord[];
  noiseBuffersStarted: number;
  resumeCalls: number;
} {
  const oscillators: FakeOscRecord[] = [];
  const gains: FakeGainRecord[] = [];
  let noiseBuffersStarted = 0;
  let resumeCalls = 0;

  const destination = { isDestination: true };

  const ctx: AudioContextLike = {
    state: initialState,
    currentTime: 10,
    sampleRate: 44100,
    destination,
    resume: () => {
      resumeCalls += 1;
      ctx.state = 'running';
      return Promise.resolve();
    },
    createGain: () => {
      const rec: FakeGainRecord = { values: [], connectedTo: [] };
      gains.push(rec);
      const param = {
        value: 1,
        setValueAtTime(v: number, t: number) {
          this.value = v;
          rec.values.push({ value: v, time: t });
        },
        linearRampToValueAtTime() {},
        exponentialRampToValueAtTime() {},
      };
      return {
        gain: param,
        connect(dest: unknown) {
          rec.connectedTo.push(dest);
        },
      };
    },
    createOscillator: () => {
      const rec: FakeOscRecord = {
        type: 'sine',
        startFreqs: [],
        endFreqs: [],
        startedAt: [],
        stoppedAt: [],
        connectedTo: [],
      };
      oscillators.push(rec);
      return {
        get type() {
          return rec.type;
        },
        set type(v: OscillatorType) {
          rec.type = v;
        },
        frequency: {
          value: 440,
          setValueAtTime(v: number) {
            rec.startFreqs.push(v);
          },
          exponentialRampToValueAtTime(v: number) {
            rec.endFreqs.push(v);
          },
        },
        connect(dest: unknown) {
          rec.connectedTo.push(dest);
        },
        start(t = 0) {
          rec.startedAt.push(t);
        },
        stop(t = 0) {
          rec.stoppedAt.push(t);
        },
      };
    },
    createBiquadFilter: () => ({
      type: 'bandpass',
      frequency: { value: 1000, setValueAtTime() {} },
      Q: { value: 1 },
      connect() {},
    }),
    createBuffer: (_channels, length) => ({
      getChannelData: () => new Float32Array(length),
    }),
    createBufferSource: () => ({
      buffer: null,
      connect() {},
      start() {
        noiseBuffersStarted += 1;
      },
      stop() {},
    }),
  };

  return {
    ctx,
    oscillators,
    gains,
    get noiseBuffersStarted() {
      return noiseBuffersStarted;
    },
    get resumeCalls() {
      return resumeCalls;
    },
  };
}

describe('ChiptuneEngine', () => {
  it('routes audio through a single MasterGainNode at 0.35 and resumes suspended context on unlock', () => {
    const fake = createFakeAudioContext('suspended');
    const audio = new ChiptuneEngine({
      createContext: () => fake.ctx,
      now: () => 1000,
    });

    // Events before unlock are safely ignored
    audio.handleEvents([{ type: 'SWING_SANDAL' }]);
    expect(fake.oscillators).toHaveLength(0);

    audio.unlock();
    expect(fake.resumeCalls).toBe(1);
    expect(fake.gains).toHaveLength(1);
    expect(fake.gains[0].values[0].value).toBeCloseTo(0.35);
    expect(fake.gains[0].connectedTo).toContain(fake.ctx.destination);

    // Unmuting / muting toggles MasterGainNode between 0 and 0.35
    audio.setMuted(true);
    expect(audio.isMuted()).toBe(true);
    expect(fake.gains[0].values.at(-1)?.value).toBe(0);

    audio.setMuted(false);
    expect(audio.isMuted()).toBe(false);
    expect(fake.gains[0].values.at(-1)?.value).toBeCloseTo(0.35);
  });

  it('throttles identical rapid ENEMY_KILLED SFX within 40ms to prevent clipping', () => {
    let clockMs = 1000;
    const fake = createFakeAudioContext();
    const audio = new ChiptuneEngine({
      createContext: () => fake.ctx,
      now: () => clockMs,
    });
    audio.unlock();

    audio.handleEvents([
      { type: 'ENEMY_KILLED', kind: 'tuyul', x: 0, y: 0 },
      { type: 'ENEMY_KILLED', kind: 'tuyul', x: 1, y: 0 },
    ]);
    expect(fake.oscillators).toHaveLength(1);

    clockMs += 45;
    audio.handleEvents([{ type: 'ENEMY_KILLED', kind: 'tuyul', x: 2, y: 0 }]);
    expect(fake.oscillators).toHaveLength(2);
  });

  it('escalates PICKUP_XP streak pitch from 520Hz up to 1040Hz cap and resets after 500ms idle', () => {
    let clockMs = 100;
    const fake = createFakeAudioContext();
    const audio = new ChiptuneEngine({
      createContext: () => fake.ctx,
      now: () => clockMs,
    });
    audio.unlock();

    // First pickup starts at 520Hz even at low clock timestamps
    audio.handleEvents([{ type: 'PICKUP_XP', value: 2 }]);
    expect(fake.oscillators[0].startFreqs[0]).toBe(520);

    // Rapid streak climbs and caps at 1040Hz
    for (let i = 0; i < 16; i += 1) {
      clockMs += 60;
      audio.handleEvents([{ type: 'PICKUP_XP', value: 2 }]);
    }
    expect(fake.oscillators[1].startFreqs[0]).toBeGreaterThan(520);
    expect(fake.oscillators.at(-1)?.startFreqs[0]).toBe(1040);

    // Idle > 500ms resets streak back to 520Hz
    clockMs += 600;
    audio.handleEvents([{ type: 'PICKUP_XP', value: 2 }]);
    expect(fake.oscillators.at(-1)?.startFreqs[0]).toBe(520);
  });

  it('schedules 3 resonant kentongan knocks on BOSS_SPAWN and respects mute state', () => {
    const fake = createFakeAudioContext();
    const audio = new ChiptuneEngine({
      createContext: () => fake.ctx,
      now: () => 5000,
    });
    audio.unlock();

    audio.handleEvents([{ type: 'BOSS_SPAWN', x: 800, y: 600 }]);
    expect(fake.oscillators).toHaveLength(3);
    expect(fake.noiseBuffersStarted).toBe(3);
    expect(fake.oscillators.every((o) => o.type === 'triangle' && o.startFreqs[0] === 420)).toBe(
      true,
    );
    expect(fake.oscillators[1].startedAt[0]).toBeGreaterThan(fake.oscillators[0].startedAt[0]);
    expect(fake.oscillators[2].startedAt[0]).toBeGreaterThan(fake.oscillators[1].startedAt[0]);

    audio.setMuted(true);
    expect(audio.isMuted()).toBe(true);
    audio.handleEvents([{ type: 'LEVEL_UP', newLevel: 2 }]);
    expect(fake.oscillators).toHaveLength(3);
  });

  it('synthesizes all remaining GameEvents and degrades safely when AudioContext is unavailable', () => {
    const noCtxAudio = new ChiptuneEngine({ createContext: () => null });
    expect(() => {
      noCtxAudio.unlock();
      noCtxAudio.handleEvents([{ type: 'VICTORY', elapsedSeconds: 300, kills: 150 }]);
    }).not.toThrow();

    let clockMs = 1000;
    const fake = createFakeAudioContext();
    const audio = new ChiptuneEngine({
      createContext: () => fake.ctx,
      now: () => clockMs,
    });
    audio.unlock();

    const allEvents: GameEvent[] = [
      { type: 'HIT_ENEMY', x: 10, y: 10, damage: 15 },
      { type: 'SWING_SANDAL' },
      { type: 'SHOOT_KETAPEL' },
      { type: 'PICKUP_CHEST', x: 20, y: 20, heal: 25, xp: 50 },
      { type: 'LEVEL_UP', newLevel: 3 },
      { type: 'PLAYER_HURT', damage: 10 },
      { type: 'BOSS_SLAM', x: 800, y: 600, radius: 52 },
      { type: 'VICTORY', elapsedSeconds: 300, kills: 200 },
      { type: 'GAME_OVER', elapsedSeconds: 120, kills: 45 },
      { type: 'WAVE_PHASE', phaseIndex: 1, title: '01:00 — POCONG BERDATANGAN' },
    ];

    audio.handleEvents(allEvents);
    // All events except WAVE_PHASE produce oscillators; HIT_ENEMY and BOSS_SLAM also trigger noise
    expect(fake.oscillators.length).toBeGreaterThanOrEqual(20);
    expect(fake.noiseBuffersStarted).toBe(2);
  });
});
