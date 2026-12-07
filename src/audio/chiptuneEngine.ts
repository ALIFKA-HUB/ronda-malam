import type { GameEvent } from '../core/types';

interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, startTime: number): void;
  linearRampToValueAtTime?(value: number, endTime: number): void;
  exponentialRampToValueAtTime?(value: number, endTime: number): void;
}

interface GainNodeLike {
  gain: AudioParamLike;
  connect(dest: unknown): void;
}

interface OscillatorNodeLike {
  type: OscillatorType;
  frequency: AudioParamLike;
  connect(dest: unknown): void;
  start(when?: number): void;
  stop(when?: number): void;
}

interface BiquadFilterLike {
  type: BiquadFilterType;
  frequency: AudioParamLike;
  Q: { value: number };
  connect(dest: unknown): void;
}

interface BufferLike {
  getChannelData(channel: number): Float32Array;
}

interface BufferSourceLike {
  buffer: BufferLike | null;
  connect(dest: unknown): void;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface AudioContextLike {
  state: string;
  currentTime: number;
  sampleRate: number;
  destination: unknown;
  resume(): Promise<void>;
  createGain(): GainNodeLike;
  createOscillator(): OscillatorNodeLike;
  createBiquadFilter(): BiquadFilterLike;
  createBuffer(channels: number, length: number, sampleRate: number): BufferLike;
  createBufferSource(): BufferSourceLike;
}

const DEFAULT_MASTER_GAIN = 0.35;
const THROTTLE_MS = 40;
const XP_STREAK_RESET_MS = 500;

function defaultCreateContext(): AudioContextLike | null {
  try {
    const win = globalThis as unknown as {
      AudioContext?: new () => AudioContextLike;
      webkitAudioContext?: new () => AudioContextLike;
    };
    const Ctor = win.AudioContext ?? win.webkitAudioContext;
    return Ctor ? new Ctor() : null;
  } catch {
    return null;
  }
}

export class ChiptuneEngine {
  private readonly createContext: () => AudioContextLike | null;
  private readonly now: () => number;
  private ctx: AudioContextLike | null = null;
  private masterGain: GainNodeLike | null = null;
  private noiseBuffer: BufferLike | null = null;
  private muted: boolean;
  private lastPlayedMs = new Map<string, number>();
  private xpStreakCount = 0;
  private lastXpMs = -Infinity;

  constructor(
    options: {
      muted?: boolean;
      createContext?: () => AudioContextLike | null;
      now?: () => number;
    } = {},
  ) {
    this.muted = options.muted ?? false;
    this.createContext = options.createContext ?? defaultCreateContext;
    this.now = options.now ?? (() => Date.now());
  }

  unlock(): void {
    if (!this.ctx) {
      this.ctx = this.createContext();
      if (!this.ctx) return;
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(
        this.muted ? 0 : DEFAULT_MASTER_GAIN,
        this.ctx.currentTime,
      );
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setValueAtTime(
        muted ? 0 : DEFAULT_MASTER_GAIN,
        this.ctx.currentTime,
      );
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  handleEvents(events: readonly GameEvent[]): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    for (let i = 0; i < events.length; i += 1) {
      this.dispatchEvent(events[i]);
    }
  }

  private canPlay(tag: string, minGapMs = THROTTLE_MS): boolean {
    const t = this.now();
    const prev = this.lastPlayedMs.get(tag) ?? -Infinity;
    if (t - prev < minGapMs) return false;
    this.lastPlayedMs.set(tag, t);
    return true;
  }

  private dispatchEvent(ev: GameEvent): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const t0 = ctx.currentTime;

    switch (ev.type) {
      case 'HIT_ENEMY': {
        if (!this.canPlay('HIT_ENEMY')) return;
        this.playTone('square', 260, 120, t0, 0.045, 0.25);
        this.playNoise(t0, 0.03, 1800, 0.14);
        break;
      }
      case 'ENEMY_KILLED': {
        if (!this.canPlay('ENEMY_KILLED')) return;
        this.playTone('triangle', 340, 140, t0, 0.065, 0.35);
        break;
      }
      case 'SWING_SANDAL': {
        if (!this.canPlay('SWING_SANDAL', 70)) return;
        this.playTone('triangle', 520, 240, t0, 0.085, 0.28);
        break;
      }
      case 'SHOOT_KETAPEL': {
        if (!this.canPlay('SHOOT_KETAPEL', 55)) return;
        this.playTone('square', 880, 440, t0, 0.055, 0.2);
        break;
      }
      case 'PICKUP_XP': {
        if (!this.canPlay('PICKUP_XP')) return;
        const nowMs = this.now();
        if (nowMs - this.lastXpMs > XP_STREAK_RESET_MS) {
          this.xpStreakCount = 0;
        } else {
          this.xpStreakCount = Math.min(13, this.xpStreakCount + 1);
        }
        this.lastXpMs = nowMs;
        const freq = Math.min(1040, 520 + this.xpStreakCount * 40);
        this.playTone('sine', freq, freq * 1.15, t0, 0.06, 0.28);
        break;
      }
      case 'PICKUP_CHEST': {
        this.playNotes('square', [523.25, 659.25, 783.99, 1046.5], t0, 0.075, 0.32);
        break;
      }
      case 'LEVEL_UP': {
        this.playNotes('square', [523.25, 659.25, 783.99, 1046.5], t0, 0.095, 0.32);
        break;
      }
      case 'PLAYER_HURT': {
        if (!this.canPlay('PLAYER_HURT', 120)) return;
        this.playTone('sawtooth', 200, 70, t0, 0.18, 0.42);
        break;
      }
      case 'BOSS_SPAWN': {
        // 3 resonant wooden kentongan knocks (tok-tok-tok)
        for (let k = 0; k < 3; k += 1) {
          const knockAt = t0 + k * 0.28;
          this.playTone('triangle', 420, 310, knockAt, 0.12, 0.55);
          this.playNoise(knockAt, 0.06, 950, 0.28);
        }
        break;
      }
      case 'BOSS_SLAM': {
        this.playTone('sawtooth', 140, 48, t0, 0.22, 0.5);
        this.playNoise(t0, 0.16, 420, 0.35);
        break;
      }
      case 'VICTORY': {
        this.playNotes(
          'square',
          [523.25, 659.25, 783.99, 659.25, 783.99, 1046.5],
          t0,
          0.115,
          0.34,
        );
        break;
      }
      case 'GAME_OVER': {
        this.playNotes('triangle', [329.63, 293.66, 261.63], t0, 0.18, 0.36);
        this.playNotes('square', [164.81, 146.83, 130.81], t0, 0.18, 0.14);
        break;
      }
      case 'WAVE_PHASE':
        break;
    }
  }

  private playTone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    volume: number,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime?.(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime?.(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private playNotes(
    type: OscillatorType,
    freqs: readonly number[],
    startTime: number,
    stepSec: number,
    volume: number,
  ): void {
    for (let i = 0; i < freqs.length; i += 1) {
      const at = startTime + i * stepSec;
      this.playTone(type, freqs[i], freqs[i], at, stepSec * 0.9, volume);
    }
  }

  private playNoise(startTime: number, duration: number, centerHz: number, volume: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerHz, startTime);
    filter.Q.value = 2.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime?.(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }

  private buildNoiseBuffer(ctx: AudioContextLike): BufferLike {
    const length = Math.floor(ctx.sampleRate * 0.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 0x1234567;
    for (let i = 0; i < length; i += 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
    return buffer;
  }
}
