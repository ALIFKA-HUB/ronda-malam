import './style.css';
import { ChiptuneEngine } from './audio/chiptuneEngine';
import { CHARACTER_ORDER } from './core/config';
import { GameEngine } from './core/gameEngine';
import type { GameEvent } from './core/types';
import { CanvasRenderer } from './render/canvasRenderer';
import { compileAllSprites } from './render/spriteCompiler';
import { HudController } from './ui/hudController';
import { InputController } from './ui/inputController';

function bootstrap(): void {
  const stageEl = document.getElementById('game-stage');
  const canvasEl = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const uiLayerEl = document.getElementById('ui-layer');
  const joyBaseEl = document.getElementById('joystick-base');
  const joyThumbEl = document.getElementById('joystick-thumb');

  if (!stageEl || !canvasEl || !uiLayerEl || !joyBaseEl || !joyThumbEl) {
    throw new Error('Ronda Malam mount elements missing in index.html');
  }

  const atlas = compileAllSprites();
  const engine = new GameEngine();
  const renderer = new CanvasRenderer(canvasEl, atlas);
  const audio = new ChiptuneEngine({ muted: engine.getSnapshot().save.muted });
  let hitStopTimer = 0;

  const dispatchEvents = (events: readonly GameEvent[]): void => {
    if (events.length === 0) return;
    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      if (ev.type === 'PLAYER_HURT') {
        hitStopTimer = Math.max(hitStopTimer, 0.035);
      } else if (
        ev.type === 'BOSS_SLAM' ||
        (ev.type === 'ENEMY_KILLED' && ev.kind === 'pocong_merah')
      ) {
        hitStopTimer = Math.max(hitStopTimer, 0.045);
      } else if (ev.type === 'ENEMY_KILLED' && ev.kind === 'genderuwo') {
        hitStopTimer = Math.max(hitStopTimer, 0.065);
      }
    }
    renderer.ingestEvents(events);
    audio.handleEvents(events);
    hud.ingestEvents(events);
  };

  const startCurrentRun = (): void => {
    hitStopTimer = 0;
    audio.unlock();
    renderer.resetEffects();
    const events = engine.startRun();
    dispatchEvents(events);
  };

  const hud = new HudController(uiLayerEl, atlas, {
    onSelectCharacter: (id) => engine.selectCharacter(id),
    onStartRun: startCurrentRun,
    onSelectUpgrade: (index) => {
      const events = engine.selectUpgrade(index);
      dispatchEvents(events);
    },
    onPause: () => engine.pause(),
    onResume: () => engine.resume(),
    onQuitToMenu: () => {
      hitStopTimer = 0;
      renderer.resetEffects();
      engine.quitToMenu();
    },
    onToggleMute: () => {
      const muted = engine.toggleMute();
      audio.setMuted(muted);
    },
    onUserGesture: () => audio.unlock(),
  });

  const input = new InputController(stageEl, joyBaseEl, joyThumbEl, {
    onSelectUpgrade: (index) => {
      const events = engine.selectUpgrade(index);
      dispatchEvents(events);
    },
    onStartOrRestart: startCurrentRun,
    onTogglePause: () => {
      const st = engine.getSnapshot().status;
      if (st === 'PLAYING') engine.pause();
      else if (st === 'PAUSED') engine.resume();
    },
    onToggleMute: () => {
      const muted = engine.toggleMute();
      audio.setMuted(muted);
    },
    onCycleCharacter: (delta) => {
      const cur = engine.getSnapshot().selectedCharacter;
      const idx = CHARACTER_ORDER.indexOf(cur);
      const nextIdx = (idx + delta + CHARACTER_ORDER.length) % CHARACTER_ORDER.length;
      engine.selectCharacter(CHARACTER_ORDER[nextIdx]);
    },
    onUserGesture: () => audio.unlock(),
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && engine.getSnapshot().status === 'PLAYING') {
      hitStopTimer = 0;
      engine.pause();
      input.setGameStatus('PAUSED');
    }
  });

  let lastTime = performance.now();

  const frame = (now: number): void => {
    const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
    lastTime = now;

    const beforeStatus = engine.getSnapshot().status;
    input.setGameStatus(beforeStatus);

    if (beforeStatus === 'PLAYING' && hitStopTimer > 0) {
      hitStopTimer = Math.max(0, hitStopTimer - dt);
    } else {
      const events = engine.update(dt, input.getMoveInput());
      dispatchEvents(events);
    }

    const snapshot = engine.getSnapshot();
    input.setGameStatus(snapshot.status);
    renderer.render(snapshot, dt);
    hud.update(snapshot, dt);

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrap();
