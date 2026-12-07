import type { GameStatus, InputState } from '../core/types';

export interface InputCallbacks {
  onSelectUpgrade: (index: number) => void;
  onStartOrRestart: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onCycleCharacter: (delta: -1 | 1) => void;
  onUserGesture: () => void;
}

const JOYSTICK_RADIUS = 36;
const JOYSTICK_DEADZONE = 6;

export class InputController {
  private readonly stageEl: HTMLElement;
  private readonly baseEl: HTMLElement;
  private readonly thumbEl: HTMLElement;
  private readonly callbacks: InputCallbacks;

  private status: GameStatus = 'CHAR_SELECT';
  private keys = new Set<string>();
  private activePointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyVecX = 0;
  private joyVecY = 0;

  constructor(
    stageEl: HTMLElement,
    baseEl: HTMLElement,
    thumbEl: HTMLElement,
    callbacks: InputCallbacks,
  ) {
    this.stageEl = stageEl;
    this.baseEl = baseEl;
    this.thumbEl = thumbEl;
    this.callbacks = callbacks;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.stageEl.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  setGameStatus(status: GameStatus): void {
    if (this.status !== status) {
      this.status = status;
      if (status !== 'PLAYING') {
        this.resetTouch();
      }
    }
  }

  getMoveInput(): InputState {
    if (this.status !== 'PLAYING') {
      return { moveX: 0, moveY: 0 };
    }

    if (this.activePointerId !== null && (this.joyVecX !== 0 || this.joyVecY !== 0)) {
      return { moveX: this.joyVecX, moveY: this.joyVecY };
    }

    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { moveX: x, moveY: y };
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.stageEl.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
  }

  private resetTouch(): void {
    this.activePointerId = null;
    this.joyVecX = 0;
    this.joyVecY = 0;
    this.baseEl.classList.add('hidden');
    this.thumbEl.style.transform = 'translate(0px, 0px)';
  }

  private handleBlur = (): void => {
    this.keys.clear();
    this.resetTouch();
  };

  private handleKeyDown = (ev: KeyboardEvent): void => {
    this.callbacks.onUserGesture();
    const code = ev.code;
    this.keys.add(code);

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      ev.preventDefault();
    }

    if (ev.repeat) {
      return;
    }

    if (code === 'KeyM') {
      this.callbacks.onToggleMute();
      return;
    }

    if (this.status === 'CHAR_SELECT') {
      if (code === 'ArrowLeft' || code === 'KeyA') {
        this.callbacks.onCycleCharacter(-1);
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        this.callbacks.onCycleCharacter(1);
      } else if (code === 'Space' || code === 'Enter') {
        ev.preventDefault();
        this.callbacks.onStartOrRestart();
      }
      return;
    }

    if (this.status === 'LEVEL_UP') {
      if (code === 'Digit1' || code === 'Numpad1') this.callbacks.onSelectUpgrade(0);
      else if (code === 'Digit2' || code === 'Numpad2') this.callbacks.onSelectUpgrade(1);
      else if (code === 'Digit3' || code === 'Numpad3') this.callbacks.onSelectUpgrade(2);
      return;
    }

    if (this.status === 'PLAYING' || this.status === 'PAUSED') {
      if (code === 'KeyP' || code === 'Escape') {
        this.callbacks.onTogglePause();
      }
      return;
    }

    if (this.status === 'VICTORY' || this.status === 'GAME_OVER') {
      if (code === 'Space' || code === 'Enter') {
        ev.preventDefault();
        this.callbacks.onStartOrRestart();
      }
    }
  };

  private handleKeyUp = (ev: KeyboardEvent): void => {
    this.keys.delete(ev.code);
  };

  private handlePointerDown = (ev: PointerEvent): void => {
    this.callbacks.onUserGesture();
    if (this.status !== 'PLAYING') return;
    if (this.activePointerId !== null) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if ((ev.target as HTMLElement | null)?.closest('button')) return;

    const rect = this.stageEl.getBoundingClientRect();
    this.activePointerId = ev.pointerId;
    this.joyOriginX = ev.clientX - rect.left;
    this.joyOriginY = ev.clientY - rect.top;
    this.joyVecX = 0;
    this.joyVecY = 0;

    this.baseEl.style.left = `${this.joyOriginX}px`;
    this.baseEl.style.top = `${this.joyOriginY}px`;
    this.thumbEl.style.transform = 'translate(0px, 0px)';
    this.baseEl.classList.remove('hidden');
  };

  private handlePointerMove = (ev: PointerEvent): void => {
    if (this.status !== 'PLAYING' || ev.pointerId !== this.activePointerId) return;
    const rect = this.stageEl.getBoundingClientRect();
    const dx = ev.clientX - rect.left - this.joyOriginX;
    const dy = ev.clientY - rect.top - this.joyOriginY;
    const dist = Math.hypot(dx, dy);

    if (dist < JOYSTICK_DEADZONE) {
      this.joyVecX = 0;
      this.joyVecY = 0;
      this.thumbEl.style.transform = 'translate(0px, 0px)';
      return;
    }

    const clamped = Math.min(dist, JOYSTICK_RADIUS);
    const nx = dx / dist;
    const ny = dy / dist;
    this.joyVecX = nx * (clamped / JOYSTICK_RADIUS);
    this.joyVecY = ny * (clamped / JOYSTICK_RADIUS);
    this.thumbEl.style.transform = `translate(${Math.round(nx * clamped)}px, ${Math.round(ny * clamped)}px)`;
  };

  private handlePointerUp = (ev: PointerEvent): void => {
    if (ev.pointerId !== this.activePointerId) return;
    this.resetTouch();
  };
}
