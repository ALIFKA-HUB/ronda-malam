import {
  CHARACTERS,
  CHARACTER_ORDER,
  PASSIVES,
  PASSIVE_ORDER,
  WEAPONS,
  WEAPON_ORDER,
} from '../core/config';
import type {
  CharacterId,
  GameEvent,
  GameStateSnapshot,
  GameStatus,
  UpgradeChoice,
} from '../core/types';
import type { SpriteAtlas } from '../render/spriteCompiler';

export interface HudActions {
  onSelectCharacter: (id: CharacterId) => void;
  onStartRun: () => void;
  onSelectUpgrade: (index: number) => void;
  onPause: () => void;
  onResume: () => void;
  onQuitToMenu: () => void;
  onToggleMute: () => void;
  onUserGesture: () => void;
}

function formatClock(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const SPEAKER_ON_SVG =
  '<svg width="24" height="24" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">' +
  '<rect x="1" y="4" width="2" height="4" fill="#ffffff"/>' +
  '<rect x="3" y="3" width="1" height="6" fill="#ffffff"/>' +
  '<rect x="4" y="2" width="1" height="8" fill="#ffffff"/>' +
  '<rect x="6" y="4" width="1" height="4" fill="#ffd166"/>' +
  '<rect x="9" y="2" width="1" height="2" fill="#ffd166"/>' +
  '<rect x="10" y="4" width="1" height="4" fill="#ffd166"/>' +
  '<rect x="9" y="8" width="1" height="2" fill="#ffd166"/>' +
  '</svg>';

const SPEAKER_MUTED_SVG =
  '<svg width="24" height="24" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">' +
  '<rect x="1" y="4" width="2" height="4" fill="#c8d3f5"/>' +
  '<rect x="3" y="3" width="1" height="6" fill="#c8d3f5"/>' +
  '<rect x="4" y="2" width="1" height="8" fill="#c8d3f5"/>' +
  '<rect x="6" y="4" width="1" height="1" fill="#e63946"/>' +
  '<rect x="10" y="4" width="1" height="1" fill="#e63946"/>' +
  '<rect x="7" y="5" width="1" height="1" fill="#e63946"/>' +
  '<rect x="9" y="5" width="1" height="1" fill="#e63946"/>' +
  '<rect x="8" y="6" width="1" height="1" fill="#e63946"/>' +
  '<rect x="7" y="7" width="1" height="1" fill="#e63946"/>' +
  '<rect x="9" y="7" width="1" height="1" fill="#e63946"/>' +
  '<rect x="6" y="8" width="1" height="1" fill="#e63946"/>' +
  '<rect x="10" y="8" width="1" height="1" fill="#e63946"/>' +
  '</svg>';

function applyMuteIcon(btn: HTMLButtonElement, muted: boolean): void {
  btn.innerHTML = muted ? SPEAKER_MUTED_SVG : SPEAKER_ON_SVG;
  btn.setAttribute('aria-pressed', String(muted));
  btn.dataset.muted = String(muted);
}

export class HudController {
  private readonly root: HTMLElement;
  private readonly atlas: SpriteAtlas;
  private readonly actions: HudActions;

  private renderedStatus: GameStatus | null = null;
  private renderedCharSelection: CharacterId | null = null;
  private renderedMute: boolean | null = null;
  private renderedLevel = -1;
  private renderedChoicesRef: readonly UpgradeChoice[] | null = null;
  private renderedInventorySig = '';
  private previewAnimClock = 0;
  private lastPreviewFrameIdx = -1;
  private previewCanvases = new Map<CharacterId, HTMLCanvasElement>();
  private charCards = new Map<CharacterId, HTMLButtonElement>();
  private charMuteBtnEl: HTMLButtonElement | null = null;
  private pauseMuteBtnEl: HTMLButtonElement | null = null;
  private waveToastText = '';
  private waveToastTimer = 0;

  // Live HUD node refs (diff-patched without innerHTML rebuild during PLAYING)
  private xpFillEl: HTMLElement | null = null;
  private xpLabelEl: HTMLElement | null = null;
  private hpWrapEl: HTMLElement | null = null;
  private hpLagEl: HTMLElement | null = null;
  private hpFillEl: HTMLElement | null = null;
  private hpTextEl: HTMLElement | null = null;
  private clockEl: HTMLElement | null = null;
  private toastEl: HTMLElement | null = null;
  private killEl: HTMLElement | null = null;
  private invRowEl: HTMLElement | null = null;
  private bossWrapEl: HTMLElement | null = null;
  private bossFillEl: HTMLElement | null = null;
  private bossHpTextEl: HTMLElement | null = null;
  private muteBtnEl: HTMLButtonElement | null = null;

  // Diff cache for zero redundant DOM mutations per frame during PLAYING
  private lastXpPct = -1;
  private lastHudLevel = -1;
  private lastHpPct = -1;
  private lastHpText = '';
  private lastHpCritical: boolean | null = null;
  private lastClockText = '';
  private lastOvertime: boolean | null = null;
  private lastToastVisible: boolean | null = null;
  private lastToastText = '';
  private lastKills = -1;
  private lastHudMute: boolean | null = null;
  private lastBossVisible: boolean | null = null;
  private lastBossPct = -1;
  private lastBossHpText = '';

  constructor(root: HTMLElement, atlas: SpriteAtlas, actions: HudActions) {
    this.root = root;
    this.atlas = atlas;
    this.actions = actions;
  }

  ingestEvents(events: readonly GameEvent[]): void {
    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      if (ev.type === 'WAVE_PHASE') {
        this.waveToastText = ev.title;
        this.waveToastTimer = 2.8;
      } else if (ev.type === 'BOSS_SPAWN') {
        this.waveToastText = 'KENTONGAN DARURAT! BOSS GENDERUWO!';
        this.waveToastTimer = 3.2;
      }
    }
  }

  update(snapshot: GameStateSnapshot, dt: number): void {
    this.previewAnimClock += dt;
    if (snapshot.status === 'PLAYING' && this.waveToastTimer > 0) {
      this.waveToastTimer = Math.max(0, this.waveToastTimer - dt);
    } else if (snapshot.status === 'CHAR_SELECT') {
      this.waveToastTimer = 0;
    }

    const needsScreenRebuild =
      snapshot.status !== this.renderedStatus ||
      (snapshot.status === 'LEVEL_UP' &&
        (snapshot.player.level !== this.renderedLevel ||
          snapshot.pendingChoices !== this.renderedChoicesRef));

    if (needsScreenRebuild) {
      this.renderedStatus = snapshot.status;
      this.renderedCharSelection = snapshot.selectedCharacter;
      this.renderedMute = snapshot.save.muted;
      this.renderedLevel = snapshot.player.level;
      this.renderedChoicesRef = snapshot.pendingChoices;
      this.renderedInventorySig = '';
      this.buildScreen(snapshot);
    }

    if (snapshot.status === 'CHAR_SELECT') {
      this.patchCharacterSelect(snapshot);
      this.animateCharacterPreviews();
    } else if (snapshot.status === 'PLAYING') {
      this.patchPlayingHud(snapshot);
    } else if (snapshot.status === 'PAUSED' && snapshot.save.muted !== this.renderedMute) {
      this.renderedMute = snapshot.save.muted;
      if (this.pauseMuteBtnEl) {
        this.pauseMuteBtnEl.textContent = snapshot.save.muted ? 'SUARA: MATI' : 'SUARA: NYALA';
      }
      if (this.muteBtnEl) {
        applyMuteIcon(this.muteBtnEl, snapshot.save.muted);
      }
    }
  }

  private resetPlayingHudCache(): void {
    this.renderedInventorySig = '';
    this.lastXpPct = -1;
    this.lastHudLevel = -1;
    this.lastHpPct = -1;
    this.lastHpText = '';
    this.lastHpCritical = null;
    this.lastClockText = '';
    this.lastOvertime = null;
    this.lastToastVisible = null;
    this.lastToastText = '';
    this.lastKills = -1;
    this.lastHudMute = null;
    this.lastBossVisible = null;
    this.lastBossPct = -1;
    this.lastBossHpText = '';
  }

  private buildScreen(snapshot: GameStateSnapshot): void {
    this.previewCanvases.clear();
    this.charCards.clear();
    this.charMuteBtnEl = null;
    this.pauseMuteBtnEl = null;
    this.lastPreviewFrameIdx = -1;
    this.xpFillEl = null;
    this.xpLabelEl = null;
    this.hpWrapEl = null;
    this.hpLagEl = null;
    this.hpFillEl = null;
    this.hpTextEl = null;
    this.clockEl = null;
    this.toastEl = null;
    this.killEl = null;
    this.invRowEl = null;
    this.bossWrapEl = null;
    this.bossFillEl = null;
    this.bossHpTextEl = null;
    this.muteBtnEl = null;
    this.root.innerHTML = '';

    switch (snapshot.status) {
      case 'CHAR_SELECT':
        this.renderCharacterSelect(snapshot);
        break;
      case 'PLAYING':
        this.renderPlayingHud(snapshot);
        break;
      case 'LEVEL_UP':
        this.renderPlayingHud(snapshot);
        this.renderLevelUpModal(snapshot);
        break;
      case 'PAUSED':
        this.renderPlayingHud(snapshot);
        this.renderPauseModal(snapshot);
        break;
      case 'VICTORY':
        this.renderEndModal(snapshot, true);
        break;
      case 'GAME_OVER':
        this.renderEndModal(snapshot, false);
        break;
    }
  }

  private renderCharacterSelect(snapshot: GameStateSnapshot): void {
    const overlay = document.createElement('div');
    overlay.className = 'screen-overlay';

    const panel = document.createElement('section');
    panel.className = 'rpg-panel char-select-panel';

    const header = document.createElement('div');
    header.className = 'title-header';
    header.innerHTML = `
      <h1 class="game-title">RONDA MALAM!</h1>
      <p class="game-subtitle">Jaga Pos Ronda 5 Menit &amp; Usir Boss Genderuwo</p>
    `;
    panel.appendChild(header);

    const grid = document.createElement('div');
    grid.className = 'char-grid';

    for (const charId of CHARACTER_ORDER) {
      const cfg = CHARACTERS[charId];
      const isSelected = snapshot.selectedCharacter === charId;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `char-card${isSelected ? ' selected' : ''}`;
      card.dataset.char = charId;
      card.setAttribute('aria-pressed', String(isSelected));
      this.charCards.set(charId, card);

      const preview = document.createElement('canvas');
      preview.className = 'char-preview';
      preview.width = 64;
      preview.height = 64;
      this.previewCanvases.set(charId, preview);

      const info = document.createElement('div');
      info.style.width = '100%';
      const hpPct = Math.round((cfg.baseHp / 120) * 100);
      const spdPct = Math.round((cfg.baseSpeed / 78) * 100);
      info.innerHTML = `
        <div class="char-name">${cfg.name.toUpperCase()}</div>
        <div class="char-weapon">${cfg.starterWeaponLabel}</div>
        <div class="char-bonus">${cfg.bonusText}</div>
        <div class="stat-bars">
          <div class="stat-line"><span>HP</span><div class="stat-track"><div class="stat-fill-hp" style="width:${hpPct}%"></div></div><span>${cfg.baseHp}</span></div>
          <div class="stat-line"><span>LAJU</span><div class="stat-track"><div class="stat-fill-spd" style="width:${spdPct}%"></div></div><span>${cfg.baseSpeed}</span></div>
        </div>
      `;

      card.appendChild(preview);
      card.appendChild(info);
      card.addEventListener('click', () => {
        this.actions.onUserGesture();
        this.actions.onSelectCharacter(charId);
      });
      grid.appendChild(card);
    }
    panel.appendChild(grid);

    const records = document.createElement('div');
    records.className = 'records-bar';
    records.innerHTML = `
      <span>REKOR: ${formatClock(snapshot.save.bestSurvivalSeconds)}</span>
      <span>MENANG: ${snapshot.save.totalWins}</span>
      <span>BEST KILL: ${snapshot.save.bestKills}</span>
    `;
    panel.appendChild(records);

    const actionsRow = document.createElement('div');
    actionsRow.className = 'menu-actions';

    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'pixel-btn primary';
    startBtn.textContent = 'MULAI RONDA (SPACE)';
    startBtn.addEventListener('click', () => {
      this.actions.onUserGesture();
      this.actions.onStartRun();
    });

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'pixel-btn';
    muteBtn.textContent = snapshot.save.muted ? 'SUARA: MATI (M)' : 'SUARA: NYALA (M)';
    muteBtn.addEventListener('click', () => {
      this.actions.onUserGesture();
      this.actions.onToggleMute();
    });
    this.charMuteBtnEl = muteBtn;

    actionsRow.appendChild(startBtn);
    actionsRow.appendChild(muteBtn);
    panel.appendChild(actionsRow);

    overlay.appendChild(panel);
    this.root.appendChild(overlay);
    this.animateCharacterPreviews();
    startBtn.focus({ preventScroll: true });
  }

  private patchCharacterSelect(snapshot: GameStateSnapshot): void {
    if (snapshot.selectedCharacter !== this.renderedCharSelection) {
      this.renderedCharSelection = snapshot.selectedCharacter;
      for (const [charId, card] of this.charCards.entries()) {
        const selected = charId === snapshot.selectedCharacter;
        card.classList.toggle('selected', selected);
        card.setAttribute('aria-pressed', String(selected));
      }
    }

    if (snapshot.save.muted !== this.renderedMute) {
      this.renderedMute = snapshot.save.muted;
      if (this.charMuteBtnEl) {
        this.charMuteBtnEl.textContent = snapshot.save.muted
          ? 'SUARA: MATI (M)'
          : 'SUARA: NYALA (M)';
      }
    }
  }

  private animateCharacterPreviews(): void {
    const frameIdx = Math.floor(this.previewAnimClock * 3.5) % 2;
    if (frameIdx === this.lastPreviewFrameIdx) return;
    this.lastPreviewFrameIdx = frameIdx;

    for (const [charId, canvas] of this.previewCanvases.entries()) {
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 64, 64);
      const sprite = this.atlas.sprites[charId].frames[frameIdx];
      ctx.drawImage(sprite as unknown as CanvasImageSource, 0, 0, 16, 16, 0, 0, 64, 64);
    }
  }

  private renderPlayingHud(snapshot: GameStateSnapshot): void {
    this.resetPlayingHudCache();

    const hud = document.createElement('div');
    hud.className = 'hud-root';

    const topGroup = document.createElement('div');

    // Top XP Bar
    const xpStrip = document.createElement('div');
    xpStrip.className = 'xp-strip';
    const xpFill = document.createElement('div');
    xpFill.className = 'xp-fill';
    const xpLabel = document.createElement('span');
    xpLabel.className = 'xp-label';
    xpStrip.appendChild(xpFill);
    xpStrip.appendChild(xpLabel);
    topGroup.appendChild(xpStrip);

    // Top 3-column bar
    const topRow = document.createElement('div');
    topRow.className = 'hud-top-row';

    // Left: HP + Inventory Slots
    const left = document.createElement('div');
    left.className = 'hud-left';
    const hpWrap = document.createElement('div');
    hpWrap.className = 'hp-wrap';
    const hpLag = document.createElement('div');
    hpLag.className = 'hp-lag';
    const hpFill = document.createElement('div');
    hpFill.className = 'hp-fill';
    const hpText = document.createElement('div');
    hpText.className = 'hp-text';
    hpWrap.appendChild(hpLag);
    hpWrap.appendChild(hpFill);
    hpWrap.appendChild(hpText);

    const invRow = document.createElement('div');
    invRow.className = 'inv-row';
    left.appendChild(hpWrap);
    left.appendChild(invRow);

    // Center: Clock + Wave Toast
    const center = document.createElement('div');
    center.className = 'hud-center';
    const clockEl = document.createElement('div');
    clockEl.className = 'clock-box';
    const toastEl = document.createElement('div');
    toastEl.className = 'wave-toast hidden';
    center.appendChild(clockEl);
    center.appendChild(toastEl);

    // Right: Kills + Mute + Pause (>= 48x48px)
    const right = document.createElement('div');
    right.className = 'hud-right';
    const killEl = document.createElement('div');
    killEl.className = 'kill-box';

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'pixel-btn icon-btn';
    muteBtn.title = 'Mute / Unmute (M)';
    muteBtn.setAttribute('aria-label', 'Toggle Audio');
    muteBtn.addEventListener('click', () => {
      this.actions.onUserGesture();
      this.actions.onToggleMute();
    });

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'pixel-btn icon-btn';
    pauseBtn.textContent = '||';
    pauseBtn.title = 'Pause (P / Esc)';
    pauseBtn.setAttribute('aria-label', 'Pause Game');
    pauseBtn.addEventListener('click', () => {
      this.actions.onUserGesture();
      this.actions.onPause();
    });

    right.appendChild(killEl);
    right.appendChild(muteBtn);
    right.appendChild(pauseBtn);

    topRow.appendChild(left);
    topRow.appendChild(center);
    topRow.appendChild(right);
    topGroup.appendChild(topRow);

    // Boss HP Bar
    const bossWrap = document.createElement('div');
    bossWrap.className = 'boss-bar-wrap hidden';
    const bossTitle = document.createElement('div');
    bossTitle.className = 'boss-title';
    const bossName = document.createElement('span');
    bossName.textContent = 'BOSS GENDERUWO';
    const bossHpText = document.createElement('span');
    bossTitle.appendChild(bossName);
    bossTitle.appendChild(bossHpText);
    const bossTrack = document.createElement('div');
    bossTrack.className = 'boss-track';
    const bossFill = document.createElement('div');
    bossFill.className = 'boss-fill';
    bossTrack.appendChild(bossFill);
    bossWrap.appendChild(bossTitle);
    bossWrap.appendChild(bossTrack);
    topGroup.appendChild(bossWrap);

    hud.appendChild(topGroup);
    this.root.appendChild(hud);

    this.xpFillEl = xpFill;
    this.xpLabelEl = xpLabel;
    this.hpWrapEl = hpWrap;
    this.hpLagEl = hpLag;
    this.hpFillEl = hpFill;
    this.hpTextEl = hpText;
    this.clockEl = clockEl;
    this.toastEl = toastEl;
    this.killEl = killEl;
    this.invRowEl = invRow;
    this.bossWrapEl = bossWrap;
    this.bossFillEl = bossFill;
    this.bossHpTextEl = bossHpText;
    this.muteBtnEl = muteBtn;

    this.patchPlayingHud(snapshot);
  }

  private patchPlayingHud(snapshot: GameStateSnapshot): void {
    const p = snapshot.player;
    const xpPct = Math.min(100, Math.round((p.xp / Math.max(1, p.xpToNext)) * 100));
    if (this.xpFillEl && xpPct !== this.lastXpPct) {
      this.lastXpPct = xpPct;
      this.xpFillEl.style.width = `${xpPct}%`;
      this.xpFillEl.classList.toggle('near-full', xpPct >= 85);
    }
    if (this.xpLabelEl && p.level !== this.lastHudLevel) {
      this.lastHudLevel = p.level;
      this.xpLabelEl.textContent = `LV ${p.level}`;
    }

    const hpPct = Math.max(0, Math.min(100, Math.round((p.hp / Math.max(1, p.maxHp)) * 100)));
    if (hpPct !== this.lastHpPct) {
      this.lastHpPct = hpPct;
      if (this.hpFillEl) this.hpFillEl.style.width = `${hpPct}%`;
      if (this.hpLagEl) this.hpLagEl.style.width = `${hpPct}%`;
    }
    const hpText = `HP ${Math.max(0, Math.ceil(p.hp))}/${p.maxHp}`;
    if (this.hpTextEl && hpText !== this.lastHpText) {
      this.lastHpText = hpText;
      this.hpTextEl.textContent = hpText;
    }
    const isCritical = p.hp > 0 && p.hp / Math.max(1, p.maxHp) <= 0.25;
    if (this.hpWrapEl && isCritical !== this.lastHpCritical) {
      this.lastHpCritical = isCritical;
      this.hpWrapEl.classList.toggle('hp-critical', isCritical);
    }

    if (this.clockEl) {
      const overtime = snapshot.elapsedSeconds >= 300;
      const clockText = overtime
        ? `OT ${formatClock(snapshot.elapsedSeconds)}`
        : formatClock(snapshot.elapsedSeconds);
      if (clockText !== this.lastClockText) {
        this.lastClockText = clockText;
        this.clockEl.textContent = clockText;
      }
      if (overtime !== this.lastOvertime) {
        this.lastOvertime = overtime;
        this.clockEl.classList.toggle('overtime', overtime);
      }
    }

    if (this.toastEl) {
      const toastVisible = this.waveToastTimer > 0 && this.waveToastText.length > 0;
      if (toastVisible) {
        if (this.waveToastText !== this.lastToastText) {
          this.lastToastText = this.waveToastText;
          this.toastEl.textContent = this.waveToastText;
        }
        if (this.lastToastVisible !== true) {
          this.lastToastVisible = true;
          this.toastEl.classList.remove('hidden');
        }
      } else if (this.lastToastVisible !== false) {
        this.lastToastVisible = false;
        this.toastEl.classList.add('hidden');
      }
    }

    if (this.killEl && snapshot.kills !== this.lastKills) {
      this.lastKills = snapshot.kills;
      this.killEl.textContent = `KILL: ${snapshot.kills}`;
    }

    if (this.muteBtnEl && snapshot.save.muted !== this.lastHudMute) {
      this.lastHudMute = snapshot.save.muted;
      this.renderedMute = snapshot.save.muted;
      applyMuteIcon(this.muteBtnEl, snapshot.save.muted);
    }

    // Inventory icons (rebuild only when weapons/passives levels change)
    const invSig =
      WEAPON_ORDER.map((id) => p.weapons[id] ?? 0).join(',') +
      '|' +
      PASSIVE_ORDER.map((id) => p.passives[id] ?? 0).join(',');

    if (invSig !== this.renderedInventorySig && this.invRowEl) {
      this.renderedInventorySig = invSig;
      this.invRowEl.innerHTML = '';

      for (const wId of WEAPON_ORDER) {
        const lv = p.weapons[wId] ?? 0;
        if (lv <= 0) continue;
        const slot = document.createElement('div');
        slot.className = 'inv-slot';
        slot.title = `${WEAPONS[wId].name} Lv ${lv}`;
        slot.innerHTML = `<img src="${this.atlas.iconDataUrls[wId]}" alt="${WEAPONS[wId].name}" /><span class="inv-lv">${lv}</span>`;
        this.invRowEl.appendChild(slot);
      }

      for (const pId of PASSIVE_ORDER) {
        const lv = p.passives[pId] ?? 0;
        if (lv <= 0) continue;
        const slot = document.createElement('div');
        slot.className = 'inv-slot passive';
        slot.title = `${PASSIVES[pId].name} Lv ${lv}`;
        slot.innerHTML = `<img src="${this.atlas.iconDataUrls[pId]}" alt="${PASSIVES[pId].name}" /><span class="inv-lv">${lv}</span>`;
        this.invRowEl.appendChild(slot);
      }
    }

    // Boss HP Bar
    const boss = snapshot.enemies.find((e) => e.kind === 'genderuwo');
    if (this.bossWrapEl && this.bossFillEl && this.bossHpTextEl) {
      if (boss) {
        if (this.lastBossVisible !== true) {
          this.lastBossVisible = true;
          this.bossWrapEl.classList.remove('hidden');
        }
        const pct = Math.max(0, Math.min(100, Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100)));
        if (pct !== this.lastBossPct) {
          this.lastBossPct = pct;
          this.bossFillEl.style.width = `${pct}%`;
        }
        const bossHpText = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
        if (bossHpText !== this.lastBossHpText) {
          this.lastBossHpText = bossHpText;
          this.bossHpTextEl.textContent = bossHpText;
        }
      } else if (this.lastBossVisible !== false) {
        this.lastBossVisible = false;
        this.bossWrapEl.classList.add('hidden');
      }
    }
  }

  private renderLevelUpModal(snapshot: GameStateSnapshot): void {
    const overlay = document.createElement('div');
    overlay.className = 'screen-overlay';

    const panel = document.createElement('section');
    panel.className = 'rpg-panel levelup-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.innerHTML = `
      <h2 class="modal-title">NAIK LEVEL! (LV ${snapshot.player.level})</h2>
      <p class="modal-sub">Pilih 1 Upgrade — Klik Kartu atau Tekan [1] / [2] / [3]</p>
    `;

    const grid = document.createElement('div');
    grid.className = 'upgrade-grid';

    let firstCard: HTMLButtonElement | null = null;
    for (let idx = 0; idx < snapshot.pendingChoices.length; idx += 1) {
      const choice = snapshot.pendingChoices[idx];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'upgrade-card';
      if (idx === 0) firstCard = card;

      let badgeText = 'KONSUMSI';
      let badgeClass = 'lv-badge consumable';
      if (choice.kind === 'WEAPON' || choice.kind === 'PASSIVE') {
        const next = choice.nextLevel ?? 1;
        if (next === 1) {
          badgeText = 'BARU!';
          badgeClass = 'lv-badge new-item';
        } else if (next >= 5) {
          badgeText = `LV ${next - 1}->MAX`;
          badgeClass = 'lv-badge new-item';
        } else {
          badgeText = `LV ${next - 1}->${next}`;
          badgeClass = 'lv-badge';
        }
      }

      card.innerHTML = `
        <div class="card-badges">
          <span class="key-badge">[${idx + 1}]</span>
          <span class="${badgeClass}">${badgeText}</span>
        </div>
        <img class="upgrade-icon" src="${this.atlas.iconDataUrls[choice.id]}" alt="${choice.title}" />
        <div class="upgrade-name">${choice.title}</div>
        <div class="upgrade-desc">${choice.description}</div>
      `;

      const choiceIdx = idx;
      card.addEventListener('click', () => {
        this.actions.onUserGesture();
        this.actions.onSelectUpgrade(choiceIdx);
      });
      grid.appendChild(card);
    }

    panel.appendChild(grid);
    overlay.appendChild(panel);
    this.root.appendChild(overlay);
    if (firstCard !== null) {
      firstCard.focus({ preventScroll: true });
    }
  }

  private renderPauseModal(snapshot: GameStateSnapshot): void {
    const overlay = document.createElement('div');
    overlay.className = 'screen-overlay';

    const panel = document.createElement('section');
    panel.className = 'rpg-panel summary-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.innerHTML = `
      <h2 class="modal-title">JEDA RONDA</h2>
      <p class="modal-sub">${CHARACTERS[snapshot.player.characterId].name} | LV ${snapshot.player.level} | ${formatClock(snapshot.elapsedSeconds)}</p>
    `;

    panel.appendChild(this.buildSummaryChips(snapshot));

    const buttons = document.createElement('div');
    buttons.className = 'modal-buttons';

    const resumeBtn = document.createElement('button');
    resumeBtn.type = 'button';
    resumeBtn.className = 'pixel-btn primary';
    resumeBtn.textContent = 'LANJUTKAN (P)';
    resumeBtn.addEventListener('click', () => {
      this.actions.onUserGesture();
      this.actions.onResume();
    });

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'pixel-btn';
    muteBtn.textContent = snapshot.save.muted ? 'SUARA: MATI' : 'SUARA: NYALA';
    muteBtn.addEventListener('click', () => {
      this.actions.onUserGesture();
      this.actions.onToggleMute();
    });
    this.pauseMuteBtnEl = muteBtn;

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'pixel-btn danger';
    menuBtn.textContent = 'PILIH WARGA';
    menuBtn.addEventListener('click', () => {
      this.actions.onUserGesture();
      this.actions.onQuitToMenu();
    });

    buttons.appendChild(resumeBtn);
    buttons.appendChild(muteBtn);
    buttons.appendChild(menuBtn);
    panel.appendChild(buttons);

    overlay.appendChild(panel);
    this.root.appendChild(overlay);
    resumeBtn.focus({ preventScroll: true });
  }

  private renderEndModal(snapshot: GameStateSnapshot, won: boolean): void {
    const overlay = document.createElement('div');
    overlay.className = 'screen-overlay';

    const panel = document.createElement('section');
    panel.className = 'rpg-panel summary-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');

    const title = won ? 'KAMPUNG AMAN! GENDERUWO KABUR!' : 'POS RONDA JEBOL!';
    const sub = won
      ? `${CHARACTERS[snapshot.player.characterId].name} sukses menjaga kampung sampai fajar!`
      : 'Hantu terlalu ramai — perkuat build & coba jaga pos lagi!';

    const survBadge = snapshot.isNewRecordSurvival
      ? '<span class="new-record-pill">REKOR!</span>'
      : '';
    const killBadge = snapshot.isNewRecordKills
      ? '<span class="new-record-pill">REKOR!</span>'
      : '';

    panel.innerHTML = `
      <h2 class="modal-title ${won ? 'victory' : 'gameover'}">${title}</h2>
      <p class="modal-sub">${sub}</p>
      <div class="stats-grid">
        <div class="stat-tile">
          <span class="stat-tile-label">WAKTU BERTAHAN</span>
          <span class="stat-tile-value">${formatClock(snapshot.elapsedSeconds)}${survBadge}</span>
        </div>
        <div class="stat-tile">
          <span class="stat-tile-label">REKOR TERBAIK</span>
          <span class="stat-tile-value">${formatClock(snapshot.save.bestSurvivalSeconds)}</span>
        </div>
        <div class="stat-tile">
          <span class="stat-tile-label">HANTU TERBASMI</span>
          <span class="stat-tile-value">${snapshot.kills}${killBadge}</span>
        </div>
        <div class="stat-tile">
          <span class="stat-tile-label">LEVEL &amp; MENANG</span>
          <span class="stat-tile-value">LV ${snapshot.player.level} | WIN ${snapshot.save.totalWins}</span>
        </div>
      </div>
    `;

    panel.appendChild(this.buildSummaryChips(snapshot));

    const buttons = document.createElement('div');
    buttons.className = 'modal-buttons';

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'pixel-btn primary';
    retryBtn.textContent = won ? 'MAIN LAGI (SPACE)' : 'COBA LAGI (SPACE)';
    retryBtn.addEventListener('click', () => {
      this.actions.onUserGesture();
      this.actions.onStartRun();
    });

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'pixel-btn';
    menuBtn.textContent = 'GANTI KARAKTER';
    menuBtn.addEventListener('click', () => {
      this.actions.onUserGesture();
      this.actions.onQuitToMenu();
    });

    buttons.appendChild(retryBtn);
    buttons.appendChild(menuBtn);
    panel.appendChild(buttons);

    overlay.appendChild(panel);
    this.root.appendChild(overlay);
    retryBtn.focus({ preventScroll: true });
  }

  private buildSummaryChips(snapshot: GameStateSnapshot): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'build-chips';

    for (const wId of WEAPON_ORDER) {
      const lv = snapshot.player.weapons[wId] ?? 0;
      if (lv <= 0) continue;
      const chip = document.createElement('span');
      chip.className = 'build-chip';
      chip.innerHTML = `<img src="${this.atlas.iconDataUrls[wId]}" alt="" />${WEAPONS[wId].name} Lv${lv}`;
      wrap.appendChild(chip);
    }

    for (const pId of PASSIVE_ORDER) {
      const lv = snapshot.player.passives[pId] ?? 0;
      if (lv <= 0) continue;
      const chip = document.createElement('span');
      chip.className = 'build-chip';
      chip.innerHTML = `<img src="${this.atlas.iconDataUrls[pId]}" alt="" />${PASSIVES[pId].name} Lv${lv}`;
      wrap.appendChild(chip);
    }

    return wrap;
  }
}
