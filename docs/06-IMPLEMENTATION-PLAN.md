# Ronda Malam! Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **Ronda Malam!**, a crisp `320×180` 16-bit pixel-art top-down roguelite arena survivor web game (5-minute Nusantara night village run ending with Boss Genderuwo) with 100% pure TypeScript core simulation, procedural Web Audio 8-bit chiptune SFX, and maximal 16-bit retro RPG visual polish.

**Architecture:** Strict one-way 4-layer separation (`src/core/` pure TS simulation & zero-allocation spatial hash grid with zero DOM/Canvas imports -> `src/render/` pre-baked `1600×1200` Nusantara kampung world + code-compiled 18-color sprite matrices + Y-sorted `320×180` integer Canvas 2D renderer -> `src/audio/` procedural Web Audio API synth -> `src/ui/` 90-degree double-bevel retro RPG DOM HUD & mobile floating virtual joystick). `src/core/` emits per-tick `GameEvent[]` and read-only state snapshots consumed by render, audio, and UI adapters.

**Tech Stack:** Vite 6+, TypeScript 5.7+ (`strict: true`), HTML5 Canvas 2D (`320×180` nearest-neighbor), Web Audio API, Vanilla DOM/CSS (90° double-bevel 16-bit UI), Vitest 3+ (Node environment).

## Global Constraints

- `src/core/` MUST NOT import `window`, `document`, `HTMLCanvasElement`, `OffscreenCanvas`, `AudioContext`, or any rendering/DOM library.
- Internal virtual canvas resolution MUST remain fixed at `320 × 180` px (`16:9`) with `ctx.imageSmoothingEnabled = false`, CSS `image-rendering: pixelated; image-rendering: crisp-edges;`, and integer-rounded (`Math.round`) camera & sprite coordinates.
- Frame delta `dt` MUST be clamped to `Math.min((now - last) / 1000, 0.05)` (`<= 50ms`), and `document.visibilitychange` MUST auto-pause `PLAYING -> PAUSED` when hidden.
- All randomness in `src/core/` MUST flow through an injected `rng: () => number` function (defaulting to `Math.random`, seeded via Mulberry32 in tests).
- Official palette is strictly limited to the 18 hex colors of the **16-Bit Night Kampung Palette** (`docs/03-ART-AND-UI.md`), plus controlled alpha tiers for banded lantern rings, night vignette, spectral mist, and grounded entity drop shadows.
- Zero external PNG/JPG/MP3/WAV network asset dependencies; all sprites, props, and icons compile at boot (`< 10ms`) from character-grid pixel matrices using universal `document.createElement('canvas')` (Safari-safe), and all SFX synthesize via Web Audio API routed through one `MasterGainNode` (default gain `0.35`, identical SFX throttled `>= 40ms`).
- Local save MUST use single versioned key `ronda_malam_save_v1` wrapped in `try/catch` with per-field validation and memory fallback when `localStorage` throws or JSON is corrupt.
- Horde performance target: `200` active enemies + `50` projectiles + `120` XP gems + `4` active weapons MUST simulate in `< 4ms/tick` in Node Vitest (`< 6ms/frame` total with Canvas 2D render, steady 60 FPS).
- Touch hygiene: `touch-action: none` and `user-select: none` on game stage; interactive buttons `>= 48×48px` CSS; floating virtual joystick resets to `(0, 0)` immediately upon entering `LEVEL_UP`, `PAUSED`, `VICTORY`, or `GAME_OVER`.

---

## Expanded Visual, Atmosphere & Game-Feel Specification ("Maximum 16-Bit Polish")

All visual upgrades below stay 100% faithful to the ACC'd constraints in `docs/00`–`05` while elevating visual richness from basic pixel prototypes to console-grade 16-bit Nusantara indie quality:

1. **Pre-Baked `1600 × 1200` Nusantara Night Kampung World Buffer (`< 8ms` boot, `< 0.15ms/frame` blit):**
   - Built once at startup onto an offscreen canvas using deterministic `createMulberry32(0x524f4e44)`:
     - Crossroads dirt path (`Dirt Path #3b2d26` with `#0d1021` pebble speckles and dithered `#172a24` grass borders) radiating N/S/E/W from a beaten-earth circular Pos Ronda plaza (`radius 84px` around `(800, 600)`).
     - 4 procedural `16×16` grass tile variants (`Deep Grass #172a24` + `Grass Accent #1f3b31` grass blades, clover tufts, fallen dry leaves `#6e4c30`, and subtle `#f6e7cb` stone chips near paths) preventing repetitive tile wallpaper.
     - Perimeter woven *pagar bambu silang* along `[12, 1588] × [12, 1188]` (`Wood Bamboo #6e4c30`, `#0d1021` outlines, `#f6e7cb` bamboo knots) framed by layered dark tropical banyan/banana foliage silhouettes (`#0d1021` + `#172a24`) around the arena border.
2. **2.5D Y-Sorted Central Pos Ronda, Village Obor Torches & Grounded Shadows:**
   - **Pos Ronda (`48 × 40` px at `800, 600`)**: pitched *atap joglo* shingle roof (`#6e4c30` / `#3b2d26` / `#0d1021`), 4 corner bamboo pillars, wooden *balai/dipan* floor, hanging **Kentongan Bambu** on the right pillar (vibrates horizontally for `0.9s` when `BOSS_SPAWN` fires), and hanging **Obor/Petromaks Lantern** emitting warm golden glow.
   - **4 Village Obor Bamboo Torches** at `(690, 560)`, `(910, 560)`, `(690, 650)`, `(910, 650)` with 2-frame flickering `#ffd166`/`#f4a261` pixel flames.
   - **Y-Sorting & Grounded Shadows:** Drawables (Pos Ronda, 4 Obor Torches, Pickups, Enemies, Player) sort by feet `y` coordinate each frame so characters naturally walk behind or in front of the Pos Ronda roof, and every standing/floating entity casts a crisp `1–2px` dark pixel oval shadow (`rgba(13, 16, 33, 0.55)`).
3. **High-Contrast Outlined 18-Color Pixel Sprites & Micro-Animation:**
   - Every character (`hansip`, `jamu`, `anakkos`), ghost (`tuyul`, `pocong`, `kuntilanak`, `pocong_merah`, `genderuwo`), projectile, pickup, and HUD icon features crisp `#0d1021` silhouette outlines, 3-tone shading without pillow-shading, 2-frame animation, pre-baked horizontal flip cache, and pre-baked solid `#ffffff` hit-flash cache.
   - **Squash & Stretch:** `pocong` and `pocong_merah` compress (`+1px` vertical crouch, Frame A) during pause and launch upward (`-3px` hop arc, Frame B) when `isDashing === true`; `XP_GEM` bobs `1px` vertically with a periodic `#ffffff` glint sparkle.
   - **11 Compiled `12×12` Pixel Icons:** Every weapon (`4`), passive (`4`), and max-level fallback consumable (`3`) compiles via `SpriteCompiler.toDataURL(3)` into crisp pixel icons for both the HUD inventory slots and Level-Up Draft Cards.
4. **Layered Weapon VFX, Custom 5×7 Bitmap Damage Digits & Boss Telegraphs:**
   - `pentungan`: rotating wooden club (`10×10`) with a 3-dot golden motion afterimage trail.
   - `aura_garam`: double pixel-stepped `#5ce1e6` sacred circle + `8` orbiting `#eef2f7` salt/herb pixel grains + bright ring pulse whenever a damage tick fires.
   - `sandal`: 4-angle (`0°/90°/180°/270°` pixel-snapped) spinning flip-flop leaving cyan/cream pixel dust puffs on return.
   - `ketapel`: `#ffd166` + `#ffffff` light pellet with a 4px pixel velocity streak tail.
   - **5×7 Pixel Bitmap Digits (`PIXEL_FONT_5X7`):** Crisp hand-authored canvas bitmap glyphs (`0–9`, `+`, `-`, `!`) — zero blurry browser anti-aliased `fillText`! Normal hits render in `#ffffff`, heavy hits (`>= 28 dmg`) render in `Lantern Glow #ffd166`, and player damage renders in `Danger Red #e63946`.
   - **Ring-Buffer Particle Pool (`MAX_PARTICLES = 150`) & Trauma Shake:** Palette-matched `2×2`/`1×1` pixel bursts on ghost death, golden confetti on `LEVEL_UP`/`PICKUP_CHEST`, radial dust burst on `BOSS_SLAM`, integer-snapped trauma shake (`2px`/`120ms` on `PLAYER_HURT`, `3px`/`200ms` on `BOSS_SLAM`), and crisp red screen-edge flash on player damage.
   - **Boss Genderuwo Telegraphs:** Blinking dashed `#e63946` + `#ffd166` charge corridor (`26px` wide) + overhead `[!]` pixel marker during `CHARGE_TELEGRAPH`; `52px` outer pixel danger circle + expanding inner fill circle during `SLAM_TELEGRAPH` + white/red shockwave ring on `BOSS_SLAM`.
5. **Quantized 3-Band Pixel Lantern Lighting & Tropical Night Atmosphere:**
   - Stepped concentric pixel circles (`rgba(255, 209, 102, 0.14 / 0.08 / 0.04)`) around Pos Ronda (radius `78px` with `2px` warm flicker), 4 village torches (`34px`), and the Player (`48px`).
   - `18` drifting **Kunang-Kunang** (fireflies), subtle `#5ce1e6` pixel mist bands starting at Wave 3 (*Angin Malam Jumat*), crimson edge pulse when Boss Genderuwo spawns, and subtle `#0d1021` corner vignette (`0.35` alpha).
6. **90° Double-Bevel 16-Bit Retro RPG UI (`src/style.css` + `src/ui/hudController.ts`):**
   - Zero `border-radius`; sharp `2px solid #c8d3f5` outer border + `inset 0 0 0 2px #0d1021` + `4px 4px 0 #0d1021` hard shadow.
   - Live animated `320×180` night Pos Ronda canvas running behind `CHAR_SELECT`, `4×` animated pixel sprite `<canvas>` previews inside the 3 character cards, stat comparison bars, wave phase toast notifications, segmented Boss HP bar, and damage-lag ghost fill on the Player HP bar.

---

## File Structure & Responsibility Map

```text
ronda-malam/
├── package.json                       # Vite + TS + Vitest dependencies & scripts
├── tsconfig.json                      # Strict TypeScript config (ES2022, bundler)
├── vite.config.ts                     # Vite + Vitest node config
├── index.html                         # 16:9 letterbox stage, 320x180 canvas, UI & joystick containers
├── src/
│   ├── style.css                      # Pixel-crisp scaling, 90° double-bevel 16-bit RPG UI & responsive layout
│   ├── main.ts                        # Bootstrap, RAF clamped loop, visibilitychange auto-pause, wiring
│   ├── core/                          # 100% Pure TypeScript (ZERO DOM/Canvas/Audio imports)
│   │   ├── types.ts                   # GameStatus, entities, events, snapshot, save schema
│   │   ├── config.ts                  # Arena, Pos Ronda AABB, 3 chars, 4 weapons Lv1-5, 4 passives, waves, xpRequired
│   │   ├── rng.ts                     # Mulberry32 deterministic PRNG
│   │   ├── spatialHash.ts             # Zero-allocation 48x48 spatial hash grid
│   │   ├── saveStore.ts               # Validated localStorage codec (`ronda_malam_save_v1`)
│   │   ├── upgradeSystem.ts           # Effective stats, 3-card unique draft & max-level fallbacks
│   │   ├── waveDirector.ts            # 5-minute timeline, safe ring spawn resampling, Mini-Boss & Boss
│   │   ├── weaponSystem.ts            # 4 auto-attack weapons, hit cooldowns, knockback & projectiles
│   │   └── gameEngine.ts              # State machine, combat, i-frames, AABB collision, Boss AI, gem merging
│   ├── render/                        # Canvas 2D 16-bit Pixel Art Layer
│   │   ├── palette.ts                 # Official 18-color palette & character code map
│   │   ├── sprites.ts                 # All 16x16/20x20/32x32 sprites, 11 icons & 5x7 pixel bitmap font
│   │   ├── spriteCompiler.ts          # Universal canvas sprite compiler (normal, flip, hit-flash, dataURL)
│   │   └── canvasRenderer.ts          # Pre-baked kampung world, Y-sort, VFX pools, lighting & trauma shake
│   ├── audio/
│   │   └── chiptuneEngine.ts          # Procedural 8-bit Web Audio synth, streak pitch, kentongan & throttle
│   ├── ui/
│   │   ├── inputController.ts         # Keyboard WASD/Arrow/1-2-3/P/M + single-pointer Floating Joystick
│   │   └── hudController.ts           # Diff-driven DOM HUD, Character Select, Level-Up & End Modals
│   └── __tests__/                     # Vitest pure Node suites
│       ├── config.test.ts
│       ├── spatialHash.test.ts
│       ├── saveStore.test.ts
│       ├── upgradeSystem.test.ts
│       ├── waveDirector.test.ts
│       ├── gameEngine.test.ts
│       ├── spriteCompiler.test.ts
│       └── chiptuneEngine.test.ts
```

---

### Task 1: Project Scaffold, Retro 16-Bit HTML/CSS Shell, Core Types, Config Tables & Seeded RNG

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `index.html`
- Create: `src/style.css`
- Create: `src/core/types.ts`
- Create: `src/core/config.ts`
- Create: `src/core/rng.ts`
- Test: `src/__tests__/config.test.ts`

**Interfaces:**
- Consumes: none (foundation task)
- Produces:
  - `src/core/types.ts`: `GameStatus`, `CharacterId`, `WeaponId`, `PassiveId`, `ConsumableId`, `UpgradeIconId`, `EnemyKind`, `AABB`, `InputState`, `PlayerState`, `EnemyEntity`, `BossState`, `ProjectileEntity`, `PickupEntity`, `WaveState`, `GameEvent`, `UpgradeChoice`, `SaveDataV1`, `GameStateSnapshot`
  - `src/core/config.ts`: `ARENA_WIDTH`, `ARENA_HEIGHT`, `VIRTUAL_WIDTH`, `VIRTUAL_HEIGHT`, `PLAYABLE_BOUNDS`, `POS_RONDA_BOX`, `PLAYER_SPAWN`, `PLAYER_RADIUS`, `PLAYER_IFRAMES`, `BASE_MAGNET_RADIUS`, `MAX_GEMS`, `GEM_MERGE_BATCH`, `BASE_KNOCKBACK`, `PENTUNGAN_HIT_COOLDOWN`, `AURA_BASE_TICK`, `SANDAL_SPEED`, `SANDAL_RETURN_SPEED`, `SANDAL_MAX_DIST`, `KETAPEL_SPEED`, `OBOR_POSITIONS`, `CHARACTERS`, `CHARACTER_ORDER`, `WEAPONS`, `WEAPON_ORDER`, `PASSIVES`, `PASSIVE_ORDER`, `CONSUMABLES`, `ENEMIES`, `WAVE_PHASES`, `xpRequired(level: number): number`
  - `src/core/rng.ts`: `createMulberry32(seed: number): () => number`

- [ ] **Step 1: Create `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, and `src/style.css` and install dependencies**

Create `package.json`:
```json
{
  "name": "ronda-malam",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  },
  "devDependencies": {
    "typescript": "^5.7.3",
    "vite": "^6.2.0",
    "vitest": "^3.0.8"
  }
}
```

Create `tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "module": "ESNext",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"]
}
```

Create `vite.config.ts`:
```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    host: true,
    port: 5173,
  },
  test: {
    environment: 'node',
    include: ['src/__tests__/**/*.test.ts'],
  },
});
```

Create `index.html`:
```html
<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>Ronda Malam! — 16-Bit Pixel Arena Survivor</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap"
      rel="stylesheet"
    />
  </head>
  <body>
    <main id="app">
      <div id="game-stage" aria-label="Arena Ronda Malam">
        <canvas id="game-canvas" width="320" height="180"></canvas>
        <div id="joystick-layer" aria-hidden="true">
          <div id="joystick-base" class="joystick-base hidden">
            <div id="joystick-thumb" class="joystick-thumb"></div>
          </div>
        </div>
        <div id="ui-layer"></div>
      </div>
    </main>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

Create `src/style.css`:
```css
:root {
  --midnight-ink: #0d1021;
  --deep-grass: #172a24;
  --wood-bamboo: #6e4c30;
  --lantern-glow: #ffd166;
  --hansip-green: #3fa34d;
  --jamu-gold: #f4a261;
  --kos-blue: #4ea8de;
  --warm-cream: #f6e7cb;
  --ghost-white: #eef2f7;
  --danger-red: #e63946;
  --spirit-cyan: #5ce1e6;
  --panel-dark: #161a30;
  --panel-border: #c8d3f5;
  --text-crisp: #ffffff;
  --font-pixel: 'Press Start 2P', 'Courier New', ui-monospace, monospace;
  --font-body: 'VT323', 'Courier New', ui-monospace, monospace;
}

*,
*::before,
*::after {
  box-sizing: border-box;
  border-radius: 0;
}

html,
body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--midnight-ink);
  color: var(--text-crisp);
  font-family: var(--font-pixel);
  -webkit-font-smoothing: none;
  -moz-osx-font-smoothing: grayscale;
  user-select: none;
  -webkit-user-select: none;
}

#app {
  width: 100vw;
  height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--midnight-ink);
  padding: 0;
}

#game-stage {
  position: relative;
  width: min(100vw, calc(100dvh * 16 / 9));
  height: min(100dvh, calc(100vw * 9 / 16));
  max-width: 100vw;
  max-height: 100dvh;
  background: var(--midnight-ink);
  border: 2px solid #242b4a;
  box-shadow: 0 0 0 2px var(--midnight-ink);
  overflow: hidden;
  touch-action: none;
}

#game-canvas {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: -moz-crisp-edges;
  image-rendering: crisp-edges;
  image-rendering: pixelated;
  touch-action: none;
}

#joystick-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 12;
}

.joystick-base {
  position: absolute;
  width: 72px;
  height: 72px;
  margin-left: -36px;
  margin-top: -36px;
  border: 2px dashed var(--panel-border);
  background: rgba(22, 26, 48, 0.35);
  box-shadow: inset 0 0 0 2px rgba(13, 16, 33, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
}

.joystick-thumb {
  width: 28px;
  height: 28px;
  background: var(--lantern-glow);
  border: 2px solid var(--midnight-ink);
  box-shadow: inset -2px -2px 0 var(--jamu-gold), inset 2px 2px 0 var(--warm-cream);
  transform: translate(0px, 0px);
}

.hidden {
  display: none !important;
}

#ui-layer {
  position: absolute;
  inset: 0;
  z-index: 20;
  pointer-events: none;
  display: flex;
  flex-direction: column;
}

/* 90-degree double-bevel 16-bit RPG Panel */
.rpg-panel {
  background: rgba(22, 26, 48, 0.94);
  border: 2px solid var(--panel-border);
  box-shadow:
    inset 0 0 0 2px var(--midnight-ink),
    4px 4px 0 var(--midnight-ink);
  color: var(--text-crisp);
  pointer-events: auto;
}

.pixel-btn {
  appearance: none;
  background: var(--panel-dark);
  color: var(--text-crisp);
  font-family: var(--font-pixel);
  font-size: clamp(9px, 1.3vw, 12px);
  line-height: 1.4;
  border: 2px solid var(--panel-border);
  box-shadow:
    inset 0 0 0 2px var(--midnight-ink),
    3px 3px 0 var(--midnight-ink);
  padding: 10px 14px;
  min-width: 48px;
  min-height: 48px;
  cursor: pointer;
  pointer-events: auto;
  text-shadow: 2px 2px 0 var(--midnight-ink);
  transition: transform 60ms steps(2);
}

.pixel-btn:hover,
.pixel-btn:focus-visible {
  outline: none;
  border-color: var(--lantern-glow);
  background: #23294a;
}

.pixel-btn:active {
  transform: translate(2px, 2px);
  box-shadow:
    inset 0 0 0 2px var(--midnight-ink),
    1px 1px 0 var(--midnight-ink);
}

.pixel-btn.primary {
  background: var(--hansip-green);
  border-color: var(--warm-cream);
  color: var(--text-crisp);
}

.pixel-btn.primary:hover {
  background: #4bb95b;
}

.pixel-btn.danger {
  background: var(--danger-red);
  border-color: var(--warm-cream);
}

.pixel-btn.icon-btn {
  padding: 0;
  width: 48px;
  height: 48px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}

/* ================= HUD (PLAYING) ================= */
.hud-root {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  pointer-events: none;
}

.xp-strip {
  width: 100%;
  height: 16px;
  background: var(--midnight-ink);
  border-bottom: 2px solid var(--panel-border);
  position: relative;
}

.xp-fill {
  height: 100%;
  background: var(--kos-blue);
  box-shadow: inset 0 -2px 0 #2d6f9e, inset 0 2px 0 var(--spirit-cyan);
  transition: width 80ms linear;
}

.xp-fill.near-full {
  background: var(--lantern-glow);
}

.xp-label {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 9px;
  color: var(--text-crisp);
  text-shadow: 1px 1px 0 var(--midnight-ink), -1px 1px 0 var(--midnight-ink);
}

.hud-top-row {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: start;
  gap: 8px;
  padding: 6px 8px 0;
}

.hud-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 240px;
}

.hp-wrap {
  background: var(--midnight-ink);
  border: 2px solid var(--panel-border);
  height: 18px;
  position: relative;
  overflow: hidden;
}

.hp-lag {
  position: absolute;
  inset: 0;
  background: var(--warm-cream);
  transition: width 260ms ease-out;
}

.hp-fill {
  position: absolute;
  inset: 0;
  background: var(--danger-red);
  box-shadow: inset 0 2px 0 #ff6b77, inset 0 -2px 0 #991f28;
}

.hp-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  text-shadow: 1px 1px 0 var(--midnight-ink);
}

.inv-row {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}

.inv-slot {
  width: 26px;
  height: 26px;
  background: rgba(22, 26, 48, 0.88);
  border: 1px solid var(--panel-border);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.inv-slot.passive {
  border-color: var(--spirit-cyan);
}

.inv-slot img {
  width: 20px;
  height: 20px;
  image-rendering: pixelated;
}

.inv-lv {
  position: absolute;
  right: 1px;
  bottom: 0;
  font-size: 7px;
  background: var(--midnight-ink);
  color: var(--lantern-glow);
  padding: 0 2px;
}

.hud-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.clock-box {
  background: rgba(22, 26, 48, 0.88);
  border: 2px solid var(--panel-border);
  padding: 4px 10px;
  font-size: clamp(11px, 1.8vw, 16px);
  color: var(--lantern-glow);
  text-shadow: 2px 2px 0 var(--midnight-ink);
}

.clock-box.overtime {
  border-color: var(--danger-red);
  color: var(--danger-red);
}

.wave-toast {
  background: rgba(13, 16, 33, 0.86);
  border: 1px solid var(--lantern-glow);
  color: var(--warm-cream);
  padding: 3px 8px;
  font-size: clamp(7px, 1vw, 9px);
  letter-spacing: 0.04em;
  text-align: center;
}

.hud-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.kill-box {
  background: rgba(22, 26, 48, 0.88);
  border: 2px solid var(--panel-border);
  padding: 6px 8px;
  font-size: clamp(8px, 1.2vw, 11px);
  color: var(--ghost-white);
  white-space: nowrap;
}

.boss-bar-wrap {
  margin: 4px auto 0;
  width: min(86%, 460px);
  background: rgba(22, 26, 48, 0.94);
  border: 2px solid var(--danger-red);
  box-shadow: 3px 3px 0 var(--midnight-ink);
  padding: 4px 6px;
}

.boss-title {
  display: flex;
  justify-content: space-between;
  font-size: clamp(8px, 1.1vw, 10px);
  color: var(--lantern-glow);
  margin-bottom: 3px;
  text-shadow: 1px 1px 0 var(--midnight-ink);
}

.boss-track {
  height: 12px;
  background: var(--midnight-ink);
  border: 1px solid var(--warm-cream);
  position: relative;
}

.boss-fill {
  height: 100%;
  background: repeating-linear-gradient(
    90deg,
    var(--danger-red) 0px,
    var(--danger-red) 14px,
    #b82532 14px,
    #b82532 16px
  );
  transition: width 60ms linear;
}

/* ================= OVERLAYS & MODALS ================= */
.screen-overlay {
  position: absolute;
  inset: 0;
  background: rgba(13, 16, 33, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(8px, 2vw, 18px);
  pointer-events: auto;
  overflow-y: auto;
}

.char-select-panel {
  width: min(96%, 760px);
  padding: clamp(10px, 2vw, 20px);
  display: flex;
  flex-direction: column;
  gap: clamp(8px, 1.5vw, 14px);
  background: rgba(22, 26, 48, 0.88);
}

.title-header {
  text-align: center;
}

.game-title {
  margin: 0;
  font-size: clamp(16px, 3.2vw, 30px);
  color: var(--lantern-glow);
  letter-spacing: 0.08em;
  text-shadow:
    3px 3px 0 var(--midnight-ink),
    -2px 0 0 var(--midnight-ink),
    0 -2px 0 var(--midnight-ink);
}

.game-subtitle {
  margin: 6px 0 0;
  font-family: var(--font-body);
  font-size: clamp(15px, 2.2vw, 22px);
  color: var(--warm-cream);
}

.char-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: clamp(6px, 1.2vw, 12px);
}

.char-card {
  background: rgba(13, 16, 33, 0.82);
  border: 2px solid var(--panel-border);
  box-shadow: 3px 3px 0 var(--midnight-ink);
  padding: clamp(6px, 1.1vw, 12px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  text-align: center;
  color: var(--text-crisp);
  font-family: var(--font-pixel);
}

.char-card.selected {
  border-color: var(--lantern-glow);
  background: rgba(35, 43, 78, 0.96);
  box-shadow:
    inset 0 0 0 2px var(--lantern-glow),
    4px 4px 0 var(--midnight-ink);
}

.char-preview {
  width: 64px;
  height: 64px;
  image-rendering: pixelated;
  background: rgba(23, 42, 36, 0.85);
  border: 2px solid var(--midnight-ink);
}

.char-name {
  font-size: clamp(9px, 1.2vw, 11px);
  color: var(--lantern-glow);
}

.char-weapon {
  font-family: var(--font-body);
  font-size: clamp(13px, 1.7vw, 18px);
  color: var(--spirit-cyan);
}

.char-bonus {
  font-family: var(--font-body);
  font-size: clamp(12px, 1.5vw, 16px);
  color: var(--warm-cream);
  line-height: 1.15;
}

.stat-bars {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: 2px;
}

.stat-line {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 7px;
  color: var(--panel-border);
}

.stat-track {
  flex: 1;
  height: 6px;
  background: var(--midnight-ink);
  border: 1px solid #39446e;
}

.stat-fill-hp {
  height: 100%;
  background: var(--danger-red);
}

.stat-fill-spd {
  height: 100%;
  background: var(--hansip-green);
}

.records-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border-top: 2px solid #2b345c;
  padding-top: 8px;
  font-size: clamp(8px, 1.1vw, 10px);
  color: var(--warm-cream);
}

.menu-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

/* ================= LEVEL-UP DRAFT MODAL ================= */
.levelup-panel {
  width: min(96%, 760px);
  padding: clamp(10px, 2vw, 18px);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.modal-title {
  margin: 0;
  text-align: center;
  font-size: clamp(13px, 2.3vw, 20px);
  color: var(--lantern-glow);
  text-shadow: 2px 2px 0 var(--midnight-ink);
}

.modal-title.victory {
  color: var(--lantern-glow);
}

.modal-title.gameover {
  color: var(--danger-red);
}

.modal-sub {
  margin: 0;
  text-align: center;
  font-family: var(--font-body);
  font-size: clamp(15px, 2vw, 20px);
  color: var(--warm-cream);
}

.upgrade-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: clamp(6px, 1.2vw, 12px);
}

.upgrade-card {
  background: rgba(13, 16, 33, 0.92);
  border: 2px solid var(--panel-border);
  box-shadow: 3px 3px 0 var(--midnight-ink);
  padding: clamp(8px, 1.2vw, 12px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  text-align: center;
  color: var(--text-crisp);
  font-family: var(--font-pixel);
  min-height: 120px;
}

.upgrade-card:hover,
.upgrade-card:focus-visible {
  outline: none;
  border-color: var(--lantern-glow);
  background: #23294a;
  transform: translateY(-2px);
}

.card-badges {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 8px;
}

.key-badge {
  background: var(--panel-border);
  color: var(--midnight-ink);
  padding: 2px 5px;
}

.lv-badge {
  padding: 2px 5px;
  background: var(--kos-blue);
  color: var(--midnight-ink);
}

.lv-badge.new-item {
  background: var(--lantern-glow);
}

.lv-badge.consumable {
  background: var(--hansip-green);
  color: var(--text-crisp);
}

.upgrade-icon {
  width: 36px;
  height: 36px;
  image-rendering: pixelated;
  background: rgba(22, 26, 48, 0.9);
  border: 2px solid #2b345c;
  padding: 2px;
}

.upgrade-name {
  font-size: clamp(8px, 1.15vw, 11px);
  color: var(--warm-cream);
  line-height: 1.3;
}

.upgrade-desc {
  font-family: var(--font-body);
  font-size: clamp(14px, 1.8vw, 18px);
  color: var(--ghost-white);
  line-height: 1.15;
}

/* ================= PAUSE & END MODALS ================= */
.summary-panel {
  width: min(94%, 520px);
  padding: clamp(12px, 2vw, 20px);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
}

.stat-tile {
  background: rgba(13, 16, 33, 0.86);
  border: 1px solid #35416b;
  padding: 6px 8px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.stat-tile-label {
  font-size: 7px;
  color: var(--panel-border);
}

.stat-tile-value {
  font-size: clamp(10px, 1.5vw, 13px);
  color: var(--lantern-glow);
}

.new-record-pill {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 4px;
  background: var(--lantern-glow);
  color: var(--midnight-ink);
  font-size: 7px;
}

.build-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  justify-content: center;
}

.build-chip {
  background: rgba(13, 16, 33, 0.9);
  border: 1px solid var(--panel-border);
  padding: 4px 6px;
  font-size: 8px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.build-chip img {
  width: 16px;
  height: 16px;
  image-rendering: pixelated;
}

.modal-buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 4px;
}

/* ================= MOBILE PORTRAIT ADAPTATION ================= */
@media (max-width: 640px) {
  .char-grid,
  .upgrade-grid {
    grid-template-columns: 1fr;
  }

  .char-card {
    flex-direction: row;
    text-align: left;
    gap: 10px;
  }

  .char-preview {
    width: 48px;
    height: 48px;
    flex-shrink: 0;
  }

  .upgrade-card {
    min-height: 76px;
    flex-direction: row;
    text-align: left;
    flex-wrap: wrap;
  }

  .pixel-btn.icon-btn {
    width: 48px;
    height: 48px;
  }
}
```

Run: `npm install`
Expected: `node_modules/` installed cleanly with Vite, TypeScript, and Vitest.

- [ ] **Step 2: Write the failing test `src/__tests__/config.test.ts`**

Create `src/__tests__/config.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  CHARACTERS,
  POS_RONDA_BOX,
  WEAPONS,
  xpRequired,
} from '../core/config';
import { createMulberry32 } from '../core/rng';

describe('core config & seeded RNG', () => {
  it('computes exact GDD XP thresholds for levels 1, 2, and 5', () => {
    expect(xpRequired(1)).toBe(10);
    expect(xpRequired(2)).toBe(21);
    expect(xpRequired(5)).toBe(61);
  });

  it('defines arena bounds and Pos Ronda collider matching GDD', () => {
    expect(ARENA_WIDTH).toBe(1600);
    expect(ARENA_HEIGHT).toBe(1200);
    expect(POS_RONDA_BOX).toEqual({ minX: 776, maxX: 824, minY: 580, maxY: 620 });
  });

  it('configures 3 distinct starter characters and Lv1-5 weapon progression', () => {
    expect(CHARACTERS.hansip.baseHp).toBe(120);
    expect(CHARACTERS.hansip.knockbackMult).toBeCloseTo(1.1);
    expect(CHARACTERS.jamu.baseSpeed).toBe(78);
    expect(CHARACTERS.anakkos.baseCooldownMult).toBeCloseTo(0.9);
    expect(CHARACTERS.anakkos.baseMagnetRadius).toBeCloseTo(33.6);

    for (const weapon of Object.values(WEAPONS)) {
      expect(weapon.levels).toHaveLength(5);
      for (let i = 1; i < weapon.levels.length; i += 1) {
        expect(weapon.levels[i].damage).toBeGreaterThanOrEqual(weapon.levels[i - 1].damage);
      }
    }
  });

  it('produces deterministic sequence with createMulberry32', () => {
    const a = createMulberry32(123456);
    const b = createMulberry32(123456);
    const seqA = [a(), a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/__tests__/config.test.ts`
Expected: FAIL because `../core/config` and `../core/rng` do not exist yet.

- [ ] **Step 4: Implement `src/core/types.ts`, `src/core/config.ts`, and `src/core/rng.ts`**

Create `src/core/types.ts`:
```ts
export type GameStatus =
  | 'CHAR_SELECT'
  | 'PLAYING'
  | 'LEVEL_UP'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export type CharacterId = 'hansip' | 'jamu' | 'anakkos';
export type WeaponId = 'pentungan' | 'aura_garam' | 'sandal' | 'ketapel';
export type PassiveId = 'sendal_lari' | 'kantong_magnet' | 'kopi_hitam' | 'refleks_ronda';
export type ConsumableId = 'kopi_panas' | 'semangat_ronda' | 'jamu_kuat';
export type UpgradeIconId = WeaponId | PassiveId | ConsumableId;
export type EnemyKind = 'tuyul' | 'pocong' | 'kuntilanak' | 'pocong_merah' | 'genderuwo';

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface InputState {
  moveX: number;
  moveY: number;
}

export interface PlayerState {
  characterId: CharacterId;
  x: number;
  y: number;
  facingX: 1 | -1;
  isMoving: boolean;
  animTimer: number;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  baseMagnetRadius: number;
  baseCooldownMult: number;
  knockbackMult: number;
  damageBonusMult: number;
  invulnTimer: number;
  level: number;
  xp: number;
  xpToNext: number;
  orbitAngle: number;
  auraPulseTimer: number;
  weapons: Partial<Record<WeaponId, number>>;
  passives: Partial<Record<PassiveId, number>>;
  weaponTimers: Partial<Record<WeaponId, number>>;
  pentunganHitCooldowns: Record<number, number>;
}

export interface BossState {
  phase: 'CHASE' | 'CHARGE_TELEGRAPH' | 'CHARGING' | 'SLAM_TELEGRAPH' | 'SLAM_SHOCKWAVE';
  nextAttack: 'CHARGE' | 'SLAM';
  targetX: number;
  targetY: number;
  phaseDuration: number;
  slamApplied: boolean;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  knockbackVx: number;
  knockbackVy: number;
  dashVx: number;
  dashVy: number;
  isDashing: boolean;
  facingX: 1 | -1;
  hp: number;
  maxHp: number;
  radius: number;
  contactDamage: number;
  hitFlashTimer: number;
  slowTimer: number;
  slowFactor: number;
  aiTimer: number;
  bossState?: BossState;
}

export interface ProjectileEntity {
  id: number;
  kind: 'sandal' | 'ketapel' | 'spirit_orb';
  owner: 'PLAYER' | 'ENEMY';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  damage: number;
  radius: number;
  pierceLeft: number;
  returning?: boolean;
  travelled?: number;
  lifetime: number;
  hitEnemyIds: Set<number>;
}

export interface PickupEntity {
  id: number;
  kind: 'XP_GEM' | 'PETI_RONDA';
  x: number;
  y: number;
  xpValue: number;
  healValue: number;
  magnetized: boolean;
  spawnAge: number;
}

export interface WaveState {
  spawnTimer: number;
  miniBossSpawned: boolean;
  bossSpawned: boolean;
  currentPhaseIndex: number;
}

export type GameEvent =
  | { type: 'HIT_ENEMY'; x: number; y: number; damage: number }
  | { type: 'ENEMY_KILLED'; kind: EnemyKind; x: number; y: number }
  | { type: 'SWING_SANDAL' }
  | { type: 'SHOOT_KETAPEL' }
  | { type: 'PICKUP_XP'; value: number }
  | { type: 'PICKUP_CHEST'; x: number; y: number; heal: number; xp: number }
  | { type: 'LEVEL_UP'; newLevel: number }
  | { type: 'PLAYER_HURT'; damage: number }
  | { type: 'WAVE_PHASE'; phaseIndex: number; title: string }
  | { type: 'BOSS_SPAWN'; x: number; y: number }
  | { type: 'BOSS_SLAM'; x: number; y: number; radius: number }
  | { type: 'VICTORY'; elapsedSeconds: number; kills: number }
  | { type: 'GAME_OVER'; elapsedSeconds: number; kills: number };

export interface UpgradeChoice {
  kind: 'WEAPON' | 'PASSIVE' | 'CONSUMABLE_HEAL' | 'CONSUMABLE_DAMAGE' | 'CONSUMABLE_MAX_HP';
  id: UpgradeIconId;
  nextLevel?: number;
  title: string;
  description: string;
}

export interface SaveDataV1 {
  version: 1;
  bestSurvivalSeconds: number;
  totalWins: number;
  bestKills: number;
  lastCharacter: CharacterId;
  muted: boolean;
}

export interface GameStateSnapshot {
  status: GameStatus;
  selectedCharacter: CharacterId;
  elapsedSeconds: number;
  kills: number;
  player: PlayerState;
  enemies: readonly EnemyEntity[];
  projectiles: readonly ProjectileEntity[];
  pickups: readonly PickupEntity[];
  pendingChoices: readonly UpgradeChoice[];
  wave: WaveState;
  save: SaveDataV1;
  isNewRecordSurvival: boolean;
  isNewRecordKills: boolean;
}
```

Create `src/core/config.ts`:
```ts
import type {
  AABB,
  CharacterId,
  ConsumableId,
  EnemyKind,
  PassiveId,
  WeaponId,
} from './types';

export const VIRTUAL_WIDTH = 320;
export const VIRTUAL_HEIGHT = 180;
export const ARENA_WIDTH = 1600;
export const ARENA_HEIGHT = 1200;

export const PLAYABLE_BOUNDS: AABB = {
  minX: 16,
  maxX: 1584,
  minY: 16,
  maxY: 1184,
};

export const POS_RONDA_CENTER = { x: 800, y: 600 };
export const POS_RONDA_BOX: AABB = {
  minX: 776,
  maxX: 824,
  minY: 580,
  maxY: 620,
};

export const PLAYER_SPAWN = { x: 800, y: 640 };
export const PLAYER_RADIUS = 6;
export const PLAYER_IFRAMES = 0.5;
export const BASE_MAGNET_RADIUS = 28;
export const MAX_GEMS = 120;
export const GEM_MERGE_BATCH = 20;
export const BASE_KNOCKBACK = 70;
export const PENTUNGAN_HIT_COOLDOWN = 0.35;
export const AURA_BASE_TICK = 0.45;
export const SANDAL_SPEED = 160;
export const SANDAL_RETURN_SPEED = 185;
export const SANDAL_MAX_DIST = 110;
export const KETAPEL_SPEED = 200;
export const CHEST_PICKUP_RADIUS = 14;
export const MAX_ITEM_LEVEL = 5;

export const OBOR_POSITIONS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 690, y: 560 },
  { x: 910, y: 560 },
  { x: 690, y: 650 },
  { x: 910, y: 650 },
];

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  baseHp: number;
  baseSpeed: number;
  starterWeapon: WeaponId;
  starterWeaponLabel: string;
  knockbackMult: number;
  baseCooldownMult: number;
  baseMagnetRadius: number;
  bonusText: string;
}

export const CHARACTER_ORDER: readonly CharacterId[] = ['hansip', 'jamu', 'anakkos'];

export const CHARACTERS: Record<CharacterId, CharacterConfig> = {
  hansip: {
    id: 'hansip',
    name: 'Pak Hansip',
    baseHp: 120,
    baseSpeed: 68,
    starterWeapon: 'pentungan',
    starterWeaponLabel: 'Pentungan Orbit',
    knockbackMult: 1.1,
    baseCooldownMult: 1.0,
    baseMagnetRadius: BASE_MAGNET_RADIUS,
    bonusText: '+10% Knockback & HP tertinggi',
  },
  jamu: {
    id: 'jamu',
    name: 'Mbak Jamu',
    baseHp: 100,
    baseSpeed: 78,
    starterWeapon: 'aura_garam',
    starterWeaponLabel: 'Aura Garam & Jamu',
    knockbackMult: 1.0,
    baseCooldownMult: 1.0,
    baseMagnetRadius: BASE_MAGNET_RADIUS,
    bonusText: 'Gerak paling lincah di kampung',
  },
  anakkos: {
    id: 'anakkos',
    name: 'Anak Kos',
    baseHp: 90,
    baseSpeed: 74,
    starterWeapon: 'sandal',
    starterWeaponLabel: 'Sandal Terbang',
    knockbackMult: 1.0,
    baseCooldownMult: 0.9,
    baseMagnetRadius: BASE_MAGNET_RADIUS * 1.2,
    bonusText: '-10% Cooldown & +20% Magnet XP',
  },
};

export interface WeaponLevelSpec {
  count: number;
  damage: number;
  radius: number;
  angularSpeed: number;
  slowFactor: number;
  cooldown: number;
  pierce: number;
  desc: string;
}

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  levels: readonly WeaponLevelSpec[];
}

export const WEAPON_ORDER: readonly WeaponId[] = ['pentungan', 'aura_garam', 'sandal', 'ketapel'];

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  pentungan: {
    id: 'pentungan',
    name: 'Pentungan Orbit',
    levels: [
      { count: 1, damage: 14, radius: 34, angularSpeed: 2.6, slowFactor: 0, cooldown: 0, pierce: 0, desc: '1 pentungan orbit, 14 Dmg' },
      { count: 2, damage: 16, radius: 34, angularSpeed: 2.6, slowFactor: 0, cooldown: 0, pierce: 0, desc: '2 pentungan orbit, 16 Dmg (+2)' },
      { count: 2, damage: 20, radius: 40, angularSpeed: 2.6, slowFactor: 0, cooldown: 0, pierce: 0, desc: '20 Dmg (+4) & Radius 40px' },
      { count: 3, damage: 24, radius: 40, angularSpeed: 3.2, slowFactor: 0, cooldown: 0, pierce: 0, desc: '3 pentungan, 24 Dmg & Putaran cepat' },
      { count: 4, damage: 30, radius: 40, angularSpeed: 3.8, slowFactor: 0, cooldown: 0, pierce: 0, desc: 'MAX: 4 pentungan, 30 Dmg, Turbo' },
    ],
  },
  aura_garam: {
    id: 'aura_garam',
    name: 'Aura Garam & Jamu',
    levels: [
      { count: 1, damage: 7, radius: 30, angularSpeed: 0, slowFactor: 0.25, cooldown: AURA_BASE_TICK, pierce: 0, desc: 'Lingkaran suci 30px, 7 Dmg & Slow 25%' },
      { count: 1, damage: 10, radius: 36, angularSpeed: 0, slowFactor: 0.25, cooldown: AURA_BASE_TICK, pierce: 0, desc: 'Radius 36px & 10 Dmg/tick (+3)' },
      { count: 1, damage: 13, radius: 42, angularSpeed: 0, slowFactor: 0.25, cooldown: AURA_BASE_TICK, pierce: 0, desc: 'Radius 42px & 13 Dmg/tick (+3)' },
      { count: 1, damage: 17, radius: 48, angularSpeed: 0, slowFactor: 0.30, cooldown: AURA_BASE_TICK, pierce: 0, desc: 'Radius 48px, 17 Dmg & Slow 30%' },
      { count: 1, damage: 22, radius: 56, angularSpeed: 0, slowFactor: 0.35, cooldown: AURA_BASE_TICK, pierce: 0, desc: 'MAX: Radius 56px, 22 Dmg & Slow 35%' },
    ],
  },
  sandal: {
    id: 'sandal',
    name: 'Sandal Terbang',
    levels: [
      { count: 1, damage: 18, radius: 6, angularSpeed: 0, slowFactor: 0, cooldown: 1.6, pierce: 999, desc: '1 sandal boomerang, 18 Dmg, tembus semua' },
      { count: 1, damage: 24, radius: 6, angularSpeed: 0, slowFactor: 0, cooldown: 1.45, pierce: 999, desc: '24 Dmg (+6) & CD 1.45s' },
      { count: 2, damage: 26, radius: 6, angularSpeed: 0, slowFactor: 0, cooldown: 1.45, pierce: 999, desc: '2 sandal menyebar & 26 Dmg' },
      { count: 2, damage: 34, radius: 6, angularSpeed: 0, slowFactor: 0, cooldown: 1.25, pierce: 999, desc: '34 Dmg (+8) & CD 1.25s' },
      { count: 3, damage: 42, radius: 6, angularSpeed: 0, slowFactor: 0, cooldown: 1.1, pierce: 999, desc: 'MAX: 3 sandal, 42 Dmg & CD 1.1s' },
    ],
  },
  ketapel: {
    id: 'ketapel',
    name: 'Senter / Ketapel',
    levels: [
      { count: 1, damage: 16, radius: 4, angularSpeed: 0, slowFactor: 0, cooldown: 0.95, pierce: 1, desc: 'Tembak peluru cahaya 16 Dmg otomatis' },
      { count: 1, damage: 22, radius: 4, angularSpeed: 0, slowFactor: 0, cooldown: 0.85, pierce: 2, desc: '22 Dmg (+6), Tembus 2 & CD 0.85s' },
      { count: 2, damage: 24, radius: 4, angularSpeed: 0, slowFactor: 0, cooldown: 0.85, pierce: 2, desc: '2 peluru menyebar & 24 Dmg' },
      { count: 2, damage: 30, radius: 4, angularSpeed: 0, slowFactor: 0, cooldown: 0.72, pierce: 3, desc: '30 Dmg, Tembus 3 & CD 0.72s' },
      { count: 3, damage: 36, radius: 4, angularSpeed: 0, slowFactor: 0, cooldown: 0.62, pierce: 3, desc: 'MAX: 3 peluru, 36 Dmg & CD 0.62s' },
    ],
  },
};

export interface PassiveConfig {
  id: PassiveId;
  name: string;
  desc: string;
}

export const PASSIVE_ORDER: readonly PassiveId[] = [
  'sendal_lari',
  'kantong_magnet',
  'kopi_hitam',
  'refleks_ronda',
];

export const PASSIVES: Record<PassiveId, PassiveConfig> = {
  sendal_lari: {
    id: 'sendal_lari',
    name: 'Sendal Lari',
    desc: '+10% Kecepatan gerak (maks +50%)',
  },
  kantong_magnet: {
    id: 'kantong_magnet',
    name: 'Kantong Magnet',
    desc: '+25% Radius tarik XP Gem (maks +125%)',
  },
  kopi_hitam: {
    id: 'kopi_hitam',
    name: 'Kopi Hitam',
    desc: '+20 Max HP & pulih +25% Max HP',
  },
  refleks_ronda: {
    id: 'refleks_ronda',
    name: 'Refleks Ronda',
    desc: '-9% Cooldown senjata (maks -45%)',
  },
};

export interface ConsumableConfig {
  id: ConsumableId;
  kind: 'CONSUMABLE_HEAL' | 'CONSUMABLE_DAMAGE' | 'CONSUMABLE_MAX_HP';
  title: string;
  description: string;
}

export const CONSUMABLES: readonly ConsumableConfig[] = [
  {
    id: 'kopi_panas',
    kind: 'CONSUMABLE_HEAL',
    title: 'Kopi Panas Pos Ronda',
    description: 'Pulihkan +35% Max HP sekarang',
  },
  {
    id: 'semangat_ronda',
    kind: 'CONSUMABLE_DAMAGE',
    title: 'Bonus Semangat Ronda',
    description: '+10% Global Damage permanen sesi ini',
  },
  {
    id: 'jamu_kuat',
    kind: 'CONSUMABLE_MAX_HP',
    title: 'Jamu Kuat Malam',
    description: '+15 Max HP & langsung pulih +15 HP',
  },
];

export interface EnemyConfig {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;
  radius: number;
  contactDamage: number;
  xpDrop: number;
  knockbackResist: number;
}

export const ENEMIES: Record<EnemyKind, EnemyConfig> = {
  tuyul: {
    kind: 'tuyul',
    name: 'Tuyul',
    hp: 18,
    speed: 54,
    radius: 6,
    contactDamage: 8,
    xpDrop: 2,
    knockbackResist: 1.0,
  },
  pocong: {
    kind: 'pocong',
    name: 'Pocong',
    hp: 40,
    speed: 115,
    radius: 6,
    contactDamage: 14,
    xpDrop: 5,
    knockbackResist: 0.9,
  },
  kuntilanak: {
    kind: 'kuntilanak',
    name: 'Kuntilanak',
    hp: 55,
    speed: 44,
    radius: 6,
    contactDamage: 12,
    xpDrop: 8,
    knockbackResist: 0.95,
  },
  pocong_merah: {
    kind: 'pocong_merah',
    name: 'Pocong Merah',
    hp: 320,
    speed: 135,
    radius: 8,
    contactDamage: 20,
    xpDrop: 50,
    knockbackResist: 0.35,
  },
  genderuwo: {
    kind: 'genderuwo',
    name: 'Boss Genderuwo',
    hp: 1400,
    speed: 46,
    radius: 13,
    contactDamage: 24,
    xpDrop: 0,
    knockbackResist: 0.2,
  },
};

export interface WavePhaseConfig {
  index: number;
  startSec: number;
  title: string;
  interval: number;
  minBatch: number;
  maxBatch: number;
  cap: number;
  weights: ReadonlyArray<{ kind: EnemyKind; weight: number }>;
}

export const WAVE_PHASES: readonly WavePhaseConfig[] = [
  {
    index: 0,
    startSec: 0,
    title: '00:00 — SEPI MULAI ANEH',
    interval: 1.1,
    minBatch: 1,
    maxBatch: 2,
    cap: 35,
    weights: [{ kind: 'tuyul', weight: 1.0 }],
  },
  {
    index: 1,
    startSec: 60,
    title: '01:00 — PAGAR BERDERIT',
    interval: 0.85,
    minBatch: 2,
    maxBatch: 3,
    cap: 65,
    weights: [
      { kind: 'tuyul', weight: 0.6 },
      { kind: 'pocong', weight: 0.4 },
    ],
  },
  {
    index: 2,
    startSec: 120,
    title: '02:00 — ANGIN MALAM JUMAT',
    interval: 0.65,
    minBatch: 3,
    maxBatch: 4,
    cap: 110,
    weights: [
      { kind: 'tuyul', weight: 0.4 },
      { kind: 'pocong', weight: 0.35 },
      { kind: 'kuntilanak', weight: 0.25 },
    ],
  },
  {
    index: 3,
    startSec: 210,
    title: '03:30 — HORDE & POCONG MERAH!',
    interval: 0.5,
    minBatch: 4,
    maxBatch: 5,
    cap: 160,
    weights: [
      { kind: 'tuyul', weight: 0.35 },
      { kind: 'pocong', weight: 0.35 },
      { kind: 'kuntilanak', weight: 0.3 },
    ],
  },
  {
    index: 4,
    startSec: 270,
    title: '04:30 — AWAS! BOSS GENDERUWO!',
    interval: 1.6,
    minBatch: 1,
    maxBatch: 2,
    cap: 45,
    weights: [
      { kind: 'tuyul', weight: 0.5 },
      { kind: 'pocong', weight: 0.5 },
    ],
  },
];

export function xpRequired(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.floor(10 + (safeLevel - 1) * 8 + Math.pow(safeLevel - 1, 1.35) * 3);
}
```

Create `src/core/rng.ts`:
```ts
export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

- [ ] **Step 5: Run tests and typecheck to verify Task 1 passes**

Run: `npx vitest run src/__tests__/config.test.ts` and `npx tsc --noEmit`
Expected: PASS (4/4 tests green, 0 TS errors).

- [ ] **Step 6: Commit**

```bash
git add package.json tsconfig.json vite.config.ts index.html src/style.css src/core/types.ts src/core/config.ts src/core/rng.ts src/__tests__/config.test.ts
git commit -m "feat: bootstrap Vite TS shell, 16-bit RPG CSS, core types, config and RNG"
```

---

### Task 2: Zero-Allocation Spatial Hash Grid (`48×48` px)

**Files:**
- Create: `src/core/spatialHash.ts`
- Test: `src/__tests__/spatialHash.test.ts`

**Interfaces:**
- Consumes: none (pure generic spatial helper)
- Produces:
  - `SpatialEntity` (`{ x: number; y: number; radius?: number }`)
  - `SpatialHashGrid<T extends SpatialEntity>`:
    - `constructor(cellSize?: number, maxEntityRadius?: number)`
    - `clear(): void`
    - `insert(entity: T): void`
    - `query(x: number, y: number, radius: number, out?: T[]): T[]`

- [ ] **Step 1: Write the failing test `src/__tests__/spatialHash.test.ts`**

Create `src/__tests__/spatialHash.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createMulberry32 } from '../core/rng';
import { SpatialHashGrid } from '../core/spatialHash';

interface MockBody {
  id: number;
  x: number;
  y: number;
  radius: number;
}

describe('SpatialHashGrid', () => {
  it('returns 100% identical results to brute-force search across 250 random entities', () => {
    const rng = createMulberry32(9001);
    const grid = new SpatialHashGrid<MockBody>(48, 16);
    const entities: MockBody[] = [];

    for (let i = 0; i < 250; i += 1) {
      const entity: MockBody = {
        id: i,
        x: 16 + rng() * 1568,
        y: 16 + rng() * 1168,
        radius: i % 20 === 0 ? 13 : 6,
      };
      entities.push(entity);
      grid.insert(entity);
    }

    const scratch: MockBody[] = [];
    for (let q = 0; q < 50; q += 1) {
      const qx = rng() * 1600;
      const qy = rng() * 1200;
      const qr = 12 + rng() * 64;

      const expectedIds = entities
        .filter((e) => {
          const dx = e.x - qx;
          const dy = e.y - qy;
          const maxD = qr + e.radius;
          return dx * dx + dy * dy <= maxD * maxD;
        })
        .map((e) => e.id)
        .sort((a, b) => a - b);

      const actualIds = grid
        .query(qx, qy, qr, scratch)
        .map((e) => e.id)
        .sort((a, b) => a - b);

      expect(actualIds).toEqual(expectedIds);
    }
  });

  it('clears cleanly without retaining stale references', () => {
    const grid = new SpatialHashGrid<MockBody>(48, 16);
    grid.insert({ id: 1, x: 100, y: 100, radius: 6 });
    expect(grid.query(100, 100, 10)).toHaveLength(1);
    grid.clear();
    expect(grid.query(100, 100, 10)).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/spatialHash.test.ts`
Expected: FAIL because `../core/spatialHash` does not exist yet.

- [ ] **Step 3: Implement `src/core/spatialHash.ts`**

Create `src/core/spatialHash.ts`:
```ts
export interface SpatialEntity {
  x: number;
  y: number;
  radius?: number;
}

const ROW_STRIDE = 2048;

export class SpatialHashGrid<T extends SpatialEntity> {
  private readonly cellSize: number;
  private readonly maxEntityRadius: number;
  private readonly buckets = new Map<number, T[]>();
  private readonly activeKeys: number[] = [];

  constructor(cellSize = 48, maxEntityRadius = 16) {
    this.cellSize = cellSize;
    this.maxEntityRadius = maxEntityRadius;
  }

  clear(): void {
    for (let i = 0; i < this.activeKeys.length; i += 1) {
      const bucket = this.buckets.get(this.activeKeys[i]);
      if (bucket) {
        bucket.length = 0;
      }
    }
    this.activeKeys.length = 0;
  }

  insert(entity: T): void {
    const cx = Math.floor(entity.x / this.cellSize);
    const cy = Math.floor(entity.y / this.cellSize);
    const key = cx * ROW_STRIDE + cy;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = [];
      this.buckets.set(key, bucket);
    }
    if (bucket.length === 0) {
      this.activeKeys.push(key);
    }
    bucket.push(entity);
  }

  query(x: number, y: number, radius: number, out: T[] = []): T[] {
    out.length = 0;
    const reach = radius + this.maxEntityRadius;
    const minCx = Math.floor((x - reach) / this.cellSize);
    const maxCx = Math.floor((x + reach) / this.cellSize);
    const minCy = Math.floor((y - reach) / this.cellSize);
    const maxCy = Math.floor((y + reach) / this.cellSize);

    for (let cx = minCx; cx <= maxCx; cx += 1) {
      const baseKey = cx * ROW_STRIDE;
      for (let cy = minCy; cy <= maxCy; cy += 1) {
        const bucket = this.buckets.get(baseKey + cy);
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i += 1) {
          const item = bucket[i];
          const dx = item.x - x;
          const dy = item.y - y;
          const maxD = radius + (item.radius ?? 0);
          if (dx * dx + dy * dy <= maxD * maxD) {
            out.push(item);
          }
        }
      }
    }

    return out;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/spatialHash.test.ts`
Expected: PASS (2/2 tests green).

- [ ] **Step 5: Commit**

```bash
git add src/core/spatialHash.ts src/__tests__/spatialHash.test.ts
git commit -m "feat: add zero-allocation 48x48 spatial hash grid"
```

---

### Task 3: Versioned Save Store (`ronda_malam_save_v1`) with Corruption & Blocked-Storage Fallback

**Files:**
- Create: `src/core/saveStore.ts`
- Test: `src/__tests__/saveStore.test.ts`

**Interfaces:**
- Consumes: `CharacterId`, `SaveDataV1` from `src/core/types.ts`
- Produces:
  - `SAVE_KEY = 'ronda_malam_save_v1'`
  - `StorageLike` (`{ getItem(key: string): string | null; setItem(key: string, value: string): void }`)
  - `createDefaultSave(): SaveDataV1`
  - `loadSave(storage?: StorageLike): SaveDataV1`
  - `saveProgress(data: SaveDataV1, storage?: StorageLike): SaveDataV1`
  - `recordRunResult(prev: SaveDataV1, result: { won: boolean; elapsedSeconds: number; kills: number; characterId: CharacterId }, storage?: StorageLike): { save: SaveDataV1; isNewRecordSurvival: boolean; isNewRecordKills: boolean }`

- [ ] **Step 1: Write the failing test `src/__tests__/saveStore.test.ts`**

Create `src/__tests__/saveStore.test.ts`:
```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/saveStore.test.ts`
Expected: FAIL because `../core/saveStore` does not exist yet.

- [ ] **Step 3: Implement `src/core/saveStore.ts`**

Create `src/core/saveStore.ts`:
```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/saveStore.test.ts`
Expected: PASS (3/3 tests green).

- [ ] **Step 5: Commit**

```bash
git add src/core/saveStore.ts src/__tests__/saveStore.test.ts
git commit -m "feat: add validated localStorage save codec with corruption fallback"
```

---

### Task 4: Roguelite XP Progression, 3-Card Unique Draft Generator & Max-Level Fallbacks

**Files:**
- Create: `src/core/upgradeSystem.ts`
- Test: `src/__tests__/upgradeSystem.test.ts`

**Interfaces:**
- Consumes: `CONSUMABLES`, `MAX_ITEM_LEVEL`, `PASSIVES`, `PASSIVE_ORDER`, `WEAPONS`, `WEAPON_ORDER` from `src/core/config.ts`; `PlayerState`, `UpgradeChoice` from `src/core/types.ts`
- Produces:
  - `EffectivePlayerStats` (`{ moveSpeed: number; pickupRadius: number; cooldownMult: number }`)
  - `getEffectiveStats(player: PlayerState): EffectivePlayerStats`
  - `generateUpgradeChoices(player: PlayerState, rng: () => number): UpgradeChoice[]`
  - `applyUpgradeChoice(player: PlayerState, choice: UpgradeChoice): void`

- [ ] **Step 1: Write the failing test `src/__tests__/upgradeSystem.test.ts`**

Create `src/__tests__/upgradeSystem.test.ts`:
```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/upgradeSystem.test.ts`
Expected: FAIL because `../core/upgradeSystem` does not exist yet.

- [ ] **Step 3: Implement `src/core/upgradeSystem.ts`**

Create `src/core/upgradeSystem.ts`:
```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/upgradeSystem.test.ts`
Expected: PASS (3/3 tests green).

- [ ] **Step 5: Commit**

```bash
git add src/core/upgradeSystem.ts src/__tests__/upgradeSystem.test.ts
git commit -m "feat: add roguelite 3-card upgrade generator and max-level fallbacks"
```

---

### Task 5: 5-Minute Wave Director, Angle-Rejection Safe Ring Spawner & Boss Schedule

**Files:**
- Create: `src/core/waveDirector.ts`
- Test: `src/__tests__/waveDirector.test.ts`

**Interfaces:**
- Consumes: `ENEMIES`, `PLAYABLE_BOUNDS`, `POS_RONDA_BOX`, `POS_RONDA_CENTER`, `WAVE_PHASES`, `WavePhaseConfig` from `src/core/config.ts`; `EnemyEntity`, `EnemyKind`, `GameEvent`, `WaveState` from `src/core/types.ts`
- Produces:
  - `createEnemyEntity(id: number, kind: EnemyKind, x: number, y: number): EnemyEntity`
  - `getWavePhase(elapsedSeconds: number): WavePhaseConfig`
  - `findSafeSpawnPoint(playerX: number, playerY: number, rng: () => number): { x: number; y: number }`
  - `updateWaveDirector(params: { dt: number; elapsedSeconds: number; wave: WaveState; playerX: number; playerY: number; activeRegularCount: number; nextEntityId: () => number; rng: () => number }): { spawned: EnemyEntity[]; events: GameEvent[] }`

- [ ] **Step 1: Write the failing test `src/__tests__/waveDirector.test.ts`**

Create `src/__tests__/waveDirector.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { PLAYABLE_BOUNDS } from '../core/config';
import { createMulberry32 } from '../core/rng';
import type { WaveState } from '../core/types';
import {
  findSafeSpawnPoint,
  getWavePhase,
  updateWaveDirector,
} from '../core/waveDirector';

describe('waveDirector', () => {
  it('progresses wave phases cleanly at 0s, 65s, 130s, 210s, and 270s', () => {
    expect(getWavePhase(0).index).toBe(0);
    expect(getWavePhase(65).index).toBe(1);
    expect(getWavePhase(130).index).toBe(2);
    expect(getWavePhase(210).index).toBe(3);
    expect(getWavePhase(270).index).toBe(4);
  });

  it('spawns Mini-Boss Pocong Merah exactly once at 210s and Boss Genderuwo exactly once at 270s with BOSS_SPAWN event', () => {
    const rng = createMulberry32(777);
    let idSeq = 1;
    const wave: WaveState = {
      spawnTimer: 0,
      miniBossSpawned: false,
      bossSpawned: false,
      currentPhaseIndex: 0,
    };

    const at210 = updateWaveDirector({
      dt: 0.05,
      elapsedSeconds: 210,
      wave,
      playerX: 800,
      playerY: 640,
      activeRegularCount: 160,
      nextEntityId: () => idSeq++,
      rng,
    });
    expect(at210.spawned.filter((e) => e.kind === 'pocong_merah')).toHaveLength(1);
    expect(wave.miniBossSpawned).toBe(true);

    const at215 = updateWaveDirector({
      dt: 0.05,
      elapsedSeconds: 215,
      wave,
      playerX: 800,
      playerY: 640,
      activeRegularCount: 160,
      nextEntityId: () => idSeq++,
      rng,
    });
    expect(at215.spawned.filter((e) => e.kind === 'pocong_merah')).toHaveLength(0);

    const at270 = updateWaveDirector({
      dt: 0.05,
      elapsedSeconds: 270,
      wave,
      playerX: 800,
      playerY: 640,
      activeRegularCount: 45,
      nextEntityId: () => idSeq++,
      rng,
    });
    expect(at270.spawned.filter((e) => e.kind === 'genderuwo')).toHaveLength(1);
    expect(at270.events.some((ev) => ev.type === 'BOSS_SPAWN')).toBe(true);

    const at280 = updateWaveDirector({
      dt: 0.05,
      elapsedSeconds: 280,
      wave,
      playerX: 800,
      playerY: 640,
      activeRegularCount: 45,
      nextEntityId: () => idSeq++,
      rng,
    });
    expect(at280.spawned.filter((e) => e.kind === 'genderuwo')).toHaveLength(0);
    expect(at280.events.some((ev) => ev.type === 'BOSS_SPAWN')).toBe(false);
  });

  it('always spawns >= 180px from player and inside [16, 1584] x [16, 1184] even in arena corners', () => {
    const rng = createMulberry32(2026);
    const positions = [
      { x: 800, y: 640 },
      { x: 16, y: 16 },
      { x: 1584, y: 16 },
      { x: 16, y: 1184 },
      { x: 1584, y: 1184 },
    ];

    for (const pos of positions) {
      for (let i = 0; i < 100; i += 1) {
        const pt = findSafeSpawnPoint(pos.x, pos.y, rng);
        expect(pt.x).toBeGreaterThanOrEqual(PLAYABLE_BOUNDS.minX);
        expect(pt.x).toBeLessThanOrEqual(PLAYABLE_BOUNDS.maxX);
        expect(pt.y).toBeGreaterThanOrEqual(PLAYABLE_BOUNDS.minY);
        expect(pt.y).toBeLessThanOrEqual(PLAYABLE_BOUNDS.maxY);
        const dist = Math.hypot(pt.x - pos.x, pt.y - pos.y);
        expect(dist).toBeGreaterThanOrEqual(180);
      }
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/waveDirector.test.ts`
Expected: FAIL because `../core/waveDirector` does not exist yet.

- [ ] **Step 3: Implement `src/core/waveDirector.ts`**

Create `src/core/waveDirector.ts`:
```ts
import {
  ENEMIES,
  PLAYABLE_BOUNDS,
  POS_RONDA_BOX,
  POS_RONDA_CENTER,
  WAVE_PHASES,
  type WavePhaseConfig,
} from './config';
import type { EnemyEntity, EnemyKind, GameEvent, WaveState } from './types';

const SPAWN_MIN_RING = 190;
const SPAWN_MAX_RING = 230;
const MIN_SAFE_DIST = 180;
const POS_RONDA_MARGIN = 18;

export function getWavePhase(elapsedSeconds: number): WavePhaseConfig {
  let active = WAVE_PHASES[0];
  for (let i = 0; i < WAVE_PHASES.length; i += 1) {
    if (elapsedSeconds >= WAVE_PHASES[i].startSec) {
      active = WAVE_PHASES[i];
    }
  }
  return active;
}

function isValidSpawnPoint(x: number, y: number, playerX: number, playerY: number): boolean {
  if (
    x < PLAYABLE_BOUNDS.minX ||
    x > PLAYABLE_BOUNDS.maxX ||
    y < PLAYABLE_BOUNDS.minY ||
    y > PLAYABLE_BOUNDS.maxY
  ) {
    return false;
  }
  if (Math.hypot(x - playerX, y - playerY) < MIN_SAFE_DIST) {
    return false;
  }
  if (
    x > POS_RONDA_BOX.minX - POS_RONDA_MARGIN &&
    x < POS_RONDA_BOX.maxX + POS_RONDA_MARGIN &&
    y > POS_RONDA_BOX.minY - POS_RONDA_MARGIN &&
    y < POS_RONDA_BOX.maxY + POS_RONDA_MARGIN
  ) {
    return false;
  }
  return true;
}

export function findSafeSpawnPoint(
  playerX: number,
  playerY: number,
  rng: () => number,
): { x: number; y: number } {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const angle = rng() * Math.PI * 2;
    const dist = SPAWN_MIN_RING + rng() * (SPAWN_MAX_RING - SPAWN_MIN_RING);
    const sx = playerX + Math.cos(angle) * dist;
    const sy = playerY + Math.sin(angle) * dist;
    if (isValidSpawnPoint(sx, sy, playerX, playerY)) {
      return { x: sx, y: sy };
    }
  }

  const towardCenter = Math.atan2(POS_RONDA_CENTER.y - playerY, POS_RONDA_CENTER.x - playerX);
  const fallbackDist = 205;
  for (let step = 0; step < 36; step += 1) {
    const sign = step % 2 === 0 ? 1 : -1;
    const offset = Math.ceil(step / 2) * (Math.PI / 18) * sign;
    const angle = towardCenter + offset;
    const sx = playerX + Math.cos(angle) * fallbackDist;
    const sy = playerY + Math.sin(angle) * fallbackDist;
    if (isValidSpawnPoint(sx, sy, playerX, playerY)) {
      return { x: sx, y: sy };
    }
  }

  return {
    x: playerX < POS_RONDA_CENTER.x ? playerX + 200 : playerX - 200,
    y: playerY < POS_RONDA_CENTER.y ? playerY + 200 : playerY - 200,
  };
}

function pickWeightedKind(
  weights: ReadonlyArray<{ kind: EnemyKind; weight: number }>,
  rng: () => number,
): EnemyKind {
  let total = 0;
  for (let i = 0; i < weights.length; i += 1) total += weights[i].weight;
  let roll = rng() * total;
  for (let i = 0; i < weights.length; i += 1) {
    roll -= weights[i].weight;
    if (roll <= 0) return weights[i].kind;
  }
  return weights[weights.length - 1].kind;
}

export function createEnemyEntity(
  id: number,
  kind: EnemyKind,
  x: number,
  y: number,
): EnemyEntity {
  const cfg = ENEMIES[kind];
  const base: EnemyEntity = {
    id,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    dashVx: 0,
    dashVy: 0,
    isDashing: false,
    facingX: 1,
    hp: cfg.hp,
    maxHp: cfg.hp,
    radius: cfg.radius,
    contactDamage: cfg.contactDamage,
    hitFlashTimer: 0,
    slowTimer: 0,
    slowFactor: 0,
    aiTimer: kind === 'pocong' ? 0.6 : kind === 'pocong_merah' ? 0.45 : kind === 'kuntilanak' ? 1.8 : 0,
  };

  if (kind === 'genderuwo') {
    base.aiTimer = 3.0;
    base.bossState = {
      phase: 'CHASE',
      nextAttack: 'CHARGE',
      targetX: x,
      targetY: y,
      phaseDuration: 3.0,
      slamApplied: false,
    };
  }

  return base;
}

export function updateWaveDirector(params: {
  dt: number;
  elapsedSeconds: number;
  wave: WaveState;
  playerX: number;
  playerY: number;
  activeRegularCount: number;
  nextEntityId: () => number;
  rng: () => number;
}): { spawned: EnemyEntity[]; events: GameEvent[] } {
  const { dt, elapsedSeconds, wave, playerX, playerY, activeRegularCount, nextEntityId, rng } =
    params;

  const spawned: EnemyEntity[] = [];
  const events: GameEvent[] = [];
  const phase = getWavePhase(elapsedSeconds);

  if (phase.index !== wave.currentPhaseIndex) {
    wave.currentPhaseIndex = phase.index;
    events.push({ type: 'WAVE_PHASE', phaseIndex: phase.index, title: phase.title });
  }

  if (elapsedSeconds >= 210 && !wave.miniBossSpawned) {
    wave.miniBossSpawned = true;
    const pt = findSafeSpawnPoint(playerX, playerY, rng);
    spawned.push(createEnemyEntity(nextEntityId(), 'pocong_merah', pt.x, pt.y));
  }

  if (elapsedSeconds >= 270 && !wave.bossSpawned) {
    wave.bossSpawned = true;
    const pt = findSafeSpawnPoint(playerX, playerY, rng);
    spawned.push(createEnemyEntity(nextEntityId(), 'genderuwo', pt.x, pt.y));
    events.push({ type: 'BOSS_SPAWN', x: pt.x, y: pt.y });
  }

  wave.spawnTimer -= dt;
  if (wave.spawnTimer <= 0) {
    wave.spawnTimer += phase.interval;
    const batch =
      phase.minBatch + Math.floor(rng() * (phase.maxBatch - phase.minBatch + 1));
    let currentRegular = activeRegularCount;

    for (let i = 0; i < batch; i += 1) {
      if (currentRegular >= phase.cap) break;
      const kind = pickWeightedKind(phase.weights, rng);
      const pt = findSafeSpawnPoint(playerX, playerY, rng);
      spawned.push(createEnemyEntity(nextEntityId(), kind, pt.x, pt.y));
      currentRegular += 1;
    }
  }

  return { spawned, events };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/waveDirector.test.ts`
Expected: PASS (3/3 tests green).

- [ ] **Step 5: Commit**

```bash
git add src/core/waveDirector.ts src/__tests__/waveDirector.test.ts
git commit -m "feat: add 5-minute wave director and safe ring spawn resampling"
```

---

### Task 6: Auto-Attack Weapon System & Pure Game Engine (Combat, Soft Separation, Pos Ronda AABB, Boss AI, Gem Merging & `<4ms` Benchmark)

**Files:**
- Create: `src/core/weaponSystem.ts`
- Create: `src/core/gameEngine.ts`
- Test: `src/__tests__/gameEngine.test.ts`

**Interfaces:**
- Consumes: `config.ts`, `types.ts`, `spatialHash.ts`, `saveStore.ts`, `upgradeSystem.ts`, `waveDirector.ts`
- Produces:
  - `src/core/weaponSystem.ts`:
    - `getPentunganPositions(player: PlayerState): Array<{ x: number; y: number; angle: number }>`
    - `updateWeapons(params: WeaponUpdateParams): void`
  - `src/core/gameEngine.ts`:
    - `resolveCircleAABB(x: number, y: number, radius: number, box: AABB): { x: number; y: number }`
    - `GameEngine`:
      - `constructor(options?: { rng?: () => number; storage?: StorageLike })`
      - `getSnapshot(): GameStateSnapshot`
      - `selectCharacter(characterId: CharacterId): void`
      - `startRun(characterId?: CharacterId): GameEvent[]`
      - `update(rawDt: number, input: InputState): GameEvent[]`
      - `selectUpgrade(choiceIndex: number): GameEvent[]`
      - `pause(): void`
      - `resume(): void`
      - `quitToMenu(): void`
      - `toggleMute(): boolean`
      - `debugSpawnEnemy(kind: EnemyKind, x: number, y: number): EnemyEntity`
      - `debugSpawnPickup(pickup: Omit<PickupEntity, 'id'>): PickupEntity`
      - `debugSetElapsedSeconds(seconds: number): void`

- [ ] **Step 1: Write the failing test `src/__tests__/gameEngine.test.ts`**

Create `src/__tests__/gameEngine.test.ts`:
```ts
import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { MAX_GEMS, POS_RONDA_BOX } from '../core/config';
import { GameEngine, resolveCircleAABB } from '../core/gameEngine';
import { createMulberry32 } from '../core/rng';
import type { StorageLike } from '../core/saveStore';
import type { WeaponId } from '../core/types';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
}

describe('GameEngine', () => {
  it('enforces 0.50s i-frames so overlapping enemies only damage once in 0.1s', () => {
    const engine = new GameEngine({ rng: createMulberry32(1), storage: createMemoryStorage() });
    engine.startRun('hansip');
    const hpStart = engine.getSnapshot().player.hp;

    engine.debugSpawnEnemy('tuyul', 800, 640);
    engine.debugSpawnEnemy('tuyul', 802, 640);

    engine.update(0.05, { moveX: 0, moveY: 0 });
    expect(engine.getSnapshot().player.hp).toBe(hpStart - 8);

    engine.update(0.05, { moveX: 0, moveY: 0 });
    expect(engine.getSnapshot().player.hp).toBe(hpStart - 8);
  });

  it('pushes circular entities out of Pos Ronda AABB along shortest penetration axis', () => {
    const out = resolveCircleAABB(800, 616, 6, POS_RONDA_BOX);
    expect(out.y).toBeGreaterThanOrEqual(POS_RONDA_BOX.maxY + 6 - 0.001);
  });

  it('damages and kills enemies across all 4 auto-attack weapons', () => {
    const weapons: WeaponId[] = ['pentungan', 'aura_garam', 'sandal', 'ketapel'];
    for (const weapon of weapons) {
      const engine = new GameEngine({ rng: createMulberry32(99), storage: createMemoryStorage() });
      engine.startRun('hansip');
      const snap = engine.getSnapshot();
      snap.player.weapons = { [weapon]: 2 };
      snap.player.weaponTimers = { [weapon]: 0 };

      const target = engine.debugSpawnEnemy('tuyul', 824, 640);
      target.hp = 12;

      let sawHit = false;
      let sawKill = false;
      for (let i = 0; i < 40; i += 1) {
        const events = engine.update(0.05, { moveX: 0, moveY: 0 });
        if (events.some((e) => e.type === 'HIT_ENEMY')) sawHit = true;
        if (events.some((e) => e.type === 'ENEMY_KILLED')) sawKill = true;
        if (sawKill) break;
      }

      expect(sawHit).toBe(true);
      expect(sawKill).toBe(true);
    }
  });

  it('preserves XP carry-over across multi-level-up from Peti Ronda (50 XP)', () => {
    const engine = new GameEngine({ rng: createMulberry32(55), storage: createMemoryStorage() });
    engine.startRun('hansip');

    engine.debugSpawnPickup({
      kind: 'PETI_RONDA',
      x: 800,
      y: 640,
      xpValue: 50,
      healValue: 40,
      magnetized: false,
      spawnAge: 0,
    });

    engine.update(0.016, { moveX: 0, moveY: 0 });
    expect(engine.getSnapshot().status).toBe('LEVEL_UP');
    expect(engine.getSnapshot().player.level).toBe(2);
    expect(engine.getSnapshot().player.xp).toBe(40);

    engine.selectUpgrade(0);
    expect(engine.getSnapshot().status).toBe('PLAYING');

    engine.update(0.016, { moveX: 0, moveY: 0 });
    expect(engine.getSnapshot().status).toBe('LEVEL_UP');
    expect(engine.getSnapshot().player.level).toBe(3);
    expect(engine.getSnapshot().player.xp).toBe(19);
  });

  it('merges 150 XP gems down to <= 120 while conserving exact 300 total XP', () => {
    const engine = new GameEngine({ rng: createMulberry32(12), storage: createMemoryStorage() });
    engine.startRun('hansip');

    for (let i = 0; i < 150; i += 1) {
      engine.debugSpawnPickup({
        kind: 'XP_GEM',
        x: 200 + (i % 30) * 10,
        y: 200 + Math.floor(i / 30) * 10,
        xpValue: 2,
        healValue: 0,
        magnetized: false,
        spawnAge: 100 - i * 0.5,
      });
    }

    engine.update(0.016, { moveX: 0, moveY: 0 });
    const gems = engine.getSnapshot().pickups.filter((p) => p.kind === 'XP_GEM');
    const totalXp = gems.reduce((acc, g) => acc + g.xpValue, 0);

    expect(gems.length).toBeLessThanOrEqual(MAX_GEMS);
    expect(totalXp).toBe(300);
  });

  it('supports Boss overtime past 05:00 and triggers VICTORY + totalWins increment on Boss kill', () => {
    const storage = createMemoryStorage();
    const engine = new GameEngine({ rng: createMulberry32(33), storage });
    engine.startRun('hansip');
    engine.debugSetElapsedSeconds(305);

    const boss = engine.debugSpawnEnemy('genderuwo', 834, 640);
    engine.update(0.016, { moveX: 0, moveY: 0 });
    expect(engine.getSnapshot().status).toBe('PLAYING');

    boss.hp = 1;
    let victoryEvent = false;
    for (let i = 0; i < 30; i += 1) {
      const events = engine.update(0.05, { moveX: 0, moveY: 0 });
      if (events.some((e) => e.type === 'VICTORY')) {
        victoryEvent = true;
        break;
      }
    }

    expect(victoryEvent).toBe(true);
    expect(engine.getSnapshot().status).toBe('VICTORY');
    expect(engine.getSnapshot().save.totalWins).toBe(1);
  });

  it('simulates 600 ticks of 200 enemies + 4 Lv5 weapons under 4ms/tick budget', () => {
    const rng = createMulberry32(404);
    const engine = new GameEngine({ rng, storage: createMemoryStorage() });
    engine.startRun('hansip');
    const snap = engine.getSnapshot();
    snap.player.hp = 999999;
    snap.player.maxHp = 999999;
    snap.player.weapons = { pentungan: 5, aura_garam: 5, sandal: 5, ketapel: 5 };
    snap.player.passives = { refleks_ronda: 5, sendal_lari: 5, kantong_magnet: 2 };

    for (let i = 0; i < 200; i += 1) {
      const angle = (i / 200) * Math.PI * 2;
      const dist = 200 + (i % 5) * 35;
      const enemy = engine.debugSpawnEnemy(
        i % 3 === 0 ? 'kuntilanak' : i % 2 === 0 ? 'pocong' : 'tuyul',
        800 + Math.cos(angle) * dist,
        640 + Math.sin(angle) * dist,
      );
      enemy.hp = 99999;
    }

    for (let i = 0; i < 120; i += 1) {
      engine.debugSpawnPickup({
        kind: 'XP_GEM',
        x: 100 + (i % 20) * 12,
        y: 100 + Math.floor(i / 20) * 12,
        xpValue: 2,
        healValue: 0,
        magnetized: false,
        spawnAge: 1,
      });
    }

    const start = performance.now();
    for (let tick = 0; tick < 600; tick += 1) {
      if (engine.getSnapshot().status === 'LEVEL_UP') {
        engine.selectUpgrade(0);
      }
      engine.update(1 / 60, { moveX: 0.7, moveY: -0.7 });
    }
    const elapsedMs = performance.now() - start;
    const avgMsPerTick = elapsedMs / 600;
    expect(avgMsPerTick).toBeLessThan(4);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/gameEngine.test.ts`
Expected: FAIL because `../core/gameEngine` does not exist yet.

- [ ] **Step 3: Implement `src/core/weaponSystem.ts` and `src/core/gameEngine.ts`**

Create `src/core/weaponSystem.ts`:
```ts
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
```

Create `src/core/gameEngine.ts`:
```ts
import {
  CHARACTERS,
  CHEST_PICKUP_RADIUS,
  ENEMIES,
  GEM_MERGE_BATCH,
  MAX_GEMS,
  PLAYABLE_BOUNDS,
  PLAYER_IFRAMES,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  POS_RONDA_BOX,
  xpRequired,
} from './config';
import { loadSave, recordRunResult, saveProgress, type StorageLike } from './saveStore';
import { SpatialHashGrid } from './spatialHash';
import type {
  AABB,
  CharacterId,
  EnemyEntity,
  EnemyKind,
  GameEvent,
  GameStateSnapshot,
  GameStatus,
  InputState,
  PickupEntity,
  PlayerState,
  ProjectileEntity,
  SaveDataV1,
  UpgradeChoice,
  WaveState,
} from './types';
import {
  applyUpgradeChoice,
  generateUpgradeChoices,
  getEffectiveStats,
} from './upgradeSystem';
import { createEnemyEntity, updateWaveDirector } from './waveDirector';
import { updateWeapons } from './weaponSystem';

export function resolveCircleAABB(
  x: number,
  y: number,
  radius: number,
  box: AABB,
): { x: number; y: number } {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestY = Math.max(box.minY, Math.min(y, box.maxY));
  const dx = x - closestX;
  const dy = y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) {
    return { x, y };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      x: x + (dx / dist) * push,
      y: y + (dy / dist) * push,
    };
  }

  // Center is inside or directly on the AABB face — push out along shortest axis
  const penLeft = x - box.minX;
  const penRight = box.maxX - x;
  const penTop = y - box.minY;
  const penBottom = box.maxY - y;
  const minPen = Math.min(penLeft, penRight, penTop, penBottom);

  if (minPen === penLeft) return { x: box.minX - radius, y };
  if (minPen === penRight) return { x: box.maxX + radius, y };
  if (minPen === penTop) return { x, y: box.minY - radius };
  return { x, y: box.maxY + radius };
}

function clampToPlayable(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(PLAYABLE_BOUNDS.minX, Math.min(PLAYABLE_BOUNDS.maxX, x)),
    y: Math.max(PLAYABLE_BOUNDS.minY, Math.min(PLAYABLE_BOUNDS.maxY, y)),
  };
}

function createInitialPlayer(characterId: CharacterId): PlayerState {
  const cfg = CHARACTERS[characterId];
  return {
    characterId,
    x: PLAYER_SPAWN.x,
    y: PLAYER_SPAWN.y,
    facingX: 1,
    isMoving: false,
    animTimer: 0,
    hp: cfg.baseHp,
    maxHp: cfg.baseHp,
    baseSpeed: cfg.baseSpeed,
    baseMagnetRadius: cfg.baseMagnetRadius,
    baseCooldownMult: cfg.baseCooldownMult,
    knockbackMult: cfg.knockbackMult,
    damageBonusMult: 1.0,
    invulnTimer: 0,
    level: 1,
    xp: 0,
    xpToNext: xpRequired(1),
    orbitAngle: 0,
    auraPulseTimer: 0,
    weapons: { [cfg.starterWeapon]: 1 },
    passives: {},
    weaponTimers: {},
    pentunganHitCooldowns: {},
  };
}

export class GameEngine {
  private readonly rng: () => number;
  private readonly storage?: StorageLike;
  private readonly spatialHash = new SpatialHashGrid<EnemyEntity>(48, 16);
  private readonly scratchNeighbors: EnemyEntity[] = [];

  private status: GameStatus = 'CHAR_SELECT';
  private selectedCharacter: CharacterId;
  private elapsedSeconds = 0;
  private kills = 0;
  private nextId = 1;
  private player: PlayerState;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private pickups: PickupEntity[] = [];
  private pendingChoices: UpgradeChoice[] = [];
  private wave: WaveState = {
    spawnTimer: 0.4,
    miniBossSpawned: false,
    bossSpawned: false,
    currentPhaseIndex: 0,
  };
  private save: SaveDataV1;
  private isNewRecordSurvival = false;
  private isNewRecordKills = false;

  constructor(options: { rng?: () => number; storage?: StorageLike } = {}) {
    this.rng = options.rng ?? Math.random;
    this.storage = options.storage;
    this.save = loadSave(this.storage);
    this.selectedCharacter = this.save.lastCharacter;
    this.player = createInitialPlayer(this.selectedCharacter);
  }

  getSnapshot(): GameStateSnapshot {
    return {
      status: this.status,
      selectedCharacter: this.selectedCharacter,
      elapsedSeconds: this.elapsedSeconds,
      kills: this.kills,
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      pickups: this.pickups,
      pendingChoices: this.pendingChoices,
      wave: this.wave,
      save: this.save,
      isNewRecordSurvival: this.isNewRecordSurvival,
      isNewRecordKills: this.isNewRecordKills,
    };
  }

  selectCharacter(characterId: CharacterId): void {
    this.selectedCharacter = characterId;
    if (this.status === 'CHAR_SELECT') {
      this.player = createInitialPlayer(characterId);
    }
  }

  startRun(characterId: CharacterId = this.selectedCharacter): GameEvent[] {
    this.selectedCharacter = characterId;
    this.status = 'PLAYING';
    this.elapsedSeconds = 0;
    this.kills = 0;
    this.nextId = 1;
    this.player = createInitialPlayer(characterId);
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.pendingChoices = [];
    this.wave = {
      spawnTimer: 0.35,
      miniBossSpawned: false,
      bossSpawned: false,
      currentPhaseIndex: 0,
    };
    this.isNewRecordSurvival = false;
    this.isNewRecordKills = false;
    this.save = saveProgress({ ...this.save, lastCharacter: characterId }, this.storage);
    return [{ type: 'WAVE_PHASE', phaseIndex: 0, title: '00:00 — SEPI MULAI ANEH' }];
  }

  pause(): void {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
    }
  }

  resume(): void {
    if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
    }
  }

  quitToMenu(): void {
    this.status = 'CHAR_SELECT';
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.pendingChoices = [];
    this.player = createInitialPlayer(this.selectedCharacter);
  }

  toggleMute(): boolean {
    const muted = !this.save.muted;
    this.save = saveProgress({ ...this.save, muted }, this.storage);
    return muted;
  }

  selectUpgrade(choiceIndex: number): GameEvent[] {
    if (this.status !== 'LEVEL_UP') return [];
    const choice = this.pendingChoices[choiceIndex];
    if (!choice) return [];
    applyUpgradeChoice(this.player, choice);
    this.pendingChoices = [];
    this.status = 'PLAYING';
    return [];
  }

  debugSpawnEnemy(kind: EnemyKind, x: number, y: number): EnemyEntity {
    const enemy = createEnemyEntity(this.nextId++, kind, x, y);
    this.enemies.push(enemy);
    return enemy;
  }

  debugSpawnPickup(pickup: Omit<PickupEntity, 'id'>): PickupEntity {
    const entity: PickupEntity = { id: this.nextId++, ...pickup };
    this.pickups.push(entity);
    return entity;
  }

  debugSetElapsedSeconds(seconds: number): void {
    this.elapsedSeconds = Math.max(0, seconds);
  }

  update(rawDt: number, input: InputState): GameEvent[] {
    if (this.status !== 'PLAYING') {
      return [];
    }

    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    const events: GameEvent[] = [];

    // Check XP carry-over immediately before advancing simulation
    if (this.tryTriggerLevelUp(events)) {
      return events;
    }

    this.elapsedSeconds += dt;
    this.updatePlayer(dt, input);

    // Wave spawning
    let activeRegularCount = 0;
    for (let i = 0; i < this.enemies.length; i += 1) {
      const k = this.enemies[i].kind;
      if (k !== 'genderuwo' && k !== 'pocong_merah') activeRegularCount += 1;
    }

    const waveRes = updateWaveDirector({
      dt,
      elapsedSeconds: this.elapsedSeconds,
      wave: this.wave,
      playerX: this.player.x,
      playerY: this.player.y,
      activeRegularCount,
      nextEntityId: () => this.nextId++,
      rng: this.rng,
    });
    for (let i = 0; i < waveRes.spawned.length; i += 1) {
      this.enemies.push(waveRes.spawned[i]);
    }
    for (let i = 0; i < waveRes.events.length; i += 1) {
      events.push(waveRes.events[i]);
    }

    // Build spatial hash for fast O(1) neighbor queries
    this.spatialHash.clear();
    for (let i = 0; i < this.enemies.length; i += 1) {
      this.spatialHash.insert(this.enemies[i]);
    }

    // Weapons & Player Projectiles
    updateWeapons({
      dt,
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      spatialHash: this.spatialHash,
      scratchNeighbors: this.scratchNeighbors,
      nextProjectileId: () => this.nextId++,
      onDamageEnemy: (enemy, damage, kbFromX, kbFromY, knockbackPower) => {
        this.damageEnemy(enemy, damage, kbFromX, kbFromY, knockbackPower, events);
      },
      events,
    });

    // Enemy AI, movement, soft separation & player contact damage
    this.updateEnemies(dt, events);

    // Enemy projectiles (Kuntilanak spirit orbs)
    this.updateEnemyProjectiles(dt, events);

    // Cleanup dead enemies, spawn XP gems / Peti Ronda, check Boss victory
    const bossKilled = this.processDeadEnemies(events);
    if (bossKilled) {
      this.finishRun(true, events);
      return events;
    }

    if (this.player.hp <= 0) {
      this.finishRun(false, events);
      return events;
    }

    // Pickups, XP magnet, gem merging, and level-up trigger
    this.updatePickups(dt, events);
    this.mergeExcessGems();
    this.tryTriggerLevelUp(events);

    return events;
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.auraPulseTimer > 0) p.auraPulseTimer = Math.max(0, p.auraPulseTimer - dt);

    let mx = input.moveX;
    let my = input.moveY;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    p.isMoving = len > 0.05;
    p.animTimer += dt;

    if (Math.abs(mx) > 0.05) {
      p.facingX = mx >= 0 ? 1 : -1;
    }

    if (p.isMoving) {
      const { moveSpeed } = getEffectiveStats(p);
      const nextX = p.x + mx * moveSpeed * dt;
      const nextY = p.y + my * moveSpeed * dt;
      const resolved = resolveCircleAABB(nextX, nextY, PLAYER_RADIUS, POS_RONDA_BOX);
      const clamped = clampToPlayable(resolved.x, resolved.y);
      p.x = clamped.x;
      p.y = clamped.y;
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    damage: number,
    kbFromX: number,
    kbFromY: number,
    knockbackPower: number,
    events: GameEvent[],
  ): void {
    if (enemy.hp <= 0) return;
    enemy.hp -= damage;
    enemy.hitFlashTimer = 0.06;
    events.push({ type: 'HIT_ENEMY', x: enemy.x, y: enemy.y, damage });

    let resist = ENEMIES[enemy.kind].knockbackResist;
    if (
      enemy.bossState &&
      (enemy.bossState.phase === 'CHARGING' ||
        enemy.bossState.phase === 'CHARGE_TELEGRAPH' ||
        enemy.bossState.phase === 'SLAM_TELEGRAPH' ||
        enemy.bossState.phase === 'SLAM_SHOCKWAVE')
    ) {
      resist = 0;
    }

    if (resist > 0 && knockbackPower > 0) {
      const dx = enemy.x - kbFromX;
      const dy = enemy.y - kbFromY;
      const dist = Math.hypot(dx, dy) || 1;
      enemy.knockbackVx = (dx / dist) * knockbackPower * resist;
      enemy.knockbackVy = (dy / dist) * knockbackPower * resist;
    }
  }

  private damagePlayer(damage: number, events: GameEvent[]): void {
    if (this.player.invulnTimer > 0 || this.player.hp <= 0) return;
    this.player.hp = Math.max(0, this.player.hp - damage);
    this.player.invulnTimer = PLAYER_IFRAMES;
    events.push({ type: 'PLAYER_HURT', damage });
  }

  private updateEnemies(dt: number, events: GameEvent[]): void {
    const p = this.player;
    const kbDecay = Math.max(0, 1 - 10 * dt);

    for (let i = 0; i < this.enemies.length; i += 1) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;

      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
        if (e.slowTimer === 0) e.slowFactor = 0;
      }

      const slowMult = 1 - e.slowFactor;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 1) e.facingX = dx >= 0 ? 1 : -1;

      if (e.kind === 'tuyul') {
        const spd = ENEMIES.tuyul.speed * slowMult;
        e.vx = (dx / dist) * spd;
        e.vy = (dy / dist) * spd;
      } else if (e.kind === 'pocong' || e.kind === 'pocong_merah') {
        const pauseDur = e.kind === 'pocong_merah' ? 0.45 : 0.6;
        const dashDur = 0.35;
        const dashSpd = ENEMIES[e.kind].speed * slowMult;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.isDashing = !e.isDashing;
          if (e.isDashing) {
            e.aiTimer = dashDur;
            e.dashVx = (dx / dist) * dashSpd;
            e.dashVy = (dy / dist) * dashSpd;
          } else {
            e.aiTimer = pauseDur;
            e.dashVx = 0;
            e.dashVy = 0;
          }
        }
        e.vx = e.isDashing ? e.dashVx : 0;
        e.vy = e.isDashing ? e.dashVy : 0;
      } else if (e.kind === 'kuntilanak') {
        const spd = ENEMIES.kuntilanak.speed * slowMult;
        e.vx = (dx / dist) * spd;
        e.vy = (dy / dist) * spd;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0 && dist < 140) {
          e.aiTimer = 3.2;
          const orbSpd = 65;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'spirit_orb',
            owner: 'ENEMY',
            x: e.x,
            y: e.y,
            vx: (dx / dist) * orbSpd,
            vy: (dy / dist) * orbSpd,
            angle: Math.atan2(dy, dx),
            damage: 12,
            radius: 4,
            pierceLeft: 1,
            lifetime: 3.5,
            hitEnemyIds: new Set<number>(),
          });
        }
      } else if (e.kind === 'genderuwo' && e.bossState) {
        this.updateBossAi(e, dt, dx, dy, dist, slowMult, events);
      }

      // Soft separation push via spatial hash to prevent sprite stacking
      let sepX = 0;
      let sepY = 0;
      if (e.kind !== 'genderuwo') {
        const neighbors = this.spatialHash.query(e.x, e.y, e.radius * 2.1, this.scratchNeighbors);
        for (let n = 0; n < neighbors.length; n += 1) {
          const other = neighbors[n];
          if (other.id === e.id || other.hp <= 0) continue;
          const odx = e.x - other.x;
          const ody = e.y - other.y;
          const oDistSq = odx * odx + ody * ody;
          const minSep = e.radius + other.radius;
          if (oDistSq > 0.001 && oDistSq < minSep * minSep) {
            const oDist = Math.sqrt(oDistSq);
            const factor = (minSep - oDist) / minSep;
            sepX += (odx / oDist) * factor * 48;
            sepY += (ody / oDist) * factor * 48;
          }
        }
      }

      const nextX = e.x + (e.vx + e.knockbackVx + sepX) * dt;
      const nextY = e.y + (e.vy + e.knockbackVy + sepY) * dt;
      e.knockbackVx *= kbDecay;
      e.knockbackVy *= kbDecay;

      const resolved = resolveCircleAABB(nextX, nextY, e.radius, POS_RONDA_BOX);
      const clamped = clampToPlayable(resolved.x, resolved.y);
      e.x = clamped.x;
      e.y = clamped.y;

      // Contact collision with player
      const cdx = p.x - e.x;
      const cdy = p.y - e.y;
      const hitDist = PLAYER_RADIUS + e.radius;
      if (cdx * cdx + cdy * cdy <= hitDist * hitDist) {
        this.damagePlayer(e.contactDamage, events);
      }
    }
  }

  private updateBossAi(
    boss: EnemyEntity,
    dt: number,
    dx: number,
    dy: number,
    dist: number,
    slowMult: number,
    events: GameEvent[],
  ): void {
    const bs = boss.bossState!;
    boss.aiTimer -= dt;

    if (bs.phase === 'CHASE') {
      const spd = ENEMIES.genderuwo.speed * slowMult;
      boss.vx = (dx / dist) * spd;
      boss.vy = (dy / dist) * spd;
      if (boss.aiTimer <= 0) {
        if (bs.nextAttack === 'CHARGE') {
          bs.phase = 'CHARGE_TELEGRAPH';
          bs.phaseDuration = 0.7;
          boss.aiTimer = 0.7;
          const chargeLen = 175 * 0.6;
          bs.targetX = boss.x + (dx / dist) * chargeLen;
          bs.targetY = boss.y + (dy / dist) * chargeLen;
          boss.dashVx = (dx / dist) * 175;
          boss.dashVy = (dy / dist) * 175;
          boss.vx = 0;
          boss.vy = 0;
        } else {
          bs.phase = 'SLAM_TELEGRAPH';
          bs.phaseDuration = 0.8;
          boss.aiTimer = 0.8;
          bs.slamApplied = false;
          boss.vx = 0;
          boss.vy = 0;
        }
      }
    } else if (bs.phase === 'CHARGE_TELEGRAPH') {
      boss.vx = 0;
      boss.vy = 0;
      if (boss.aiTimer <= 0) {
        bs.phase = 'CHARGING';
        bs.phaseDuration = 0.6;
        boss.aiTimer = 0.6;
        boss.isDashing = true;
      }
    } else if (bs.phase === 'CHARGING') {
      boss.vx = boss.dashVx;
      boss.vy = boss.dashVy;
      if (boss.aiTimer <= 0) {
        boss.isDashing = false;
        bs.phase = 'CHASE';
        bs.nextAttack = 'SLAM';
        bs.phaseDuration = 3.0;
        boss.aiTimer = 3.0;
      }
    } else if (bs.phase === 'SLAM_TELEGRAPH') {
      boss.vx = 0;
      boss.vy = 0;
      if (boss.aiTimer <= 0) {
        bs.phase = 'SLAM_SHOCKWAVE';
        bs.phaseDuration = 0.2;
        boss.aiTimer = 0.2;
        if (!bs.slamApplied) {
          bs.slamApplied = true;
          const slamRadius = 52;
          events.push({ type: 'BOSS_SLAM', x: boss.x, y: boss.y, radius: slamRadius });
          if (Math.hypot(this.player.x - boss.x, this.player.y - boss.y) <= slamRadius + PLAYER_RADIUS) {
            this.damagePlayer(26, events);
          }
        }
      }
    } else if (bs.phase === 'SLAM_SHOCKWAVE') {
      boss.vx = 0;
      boss.vy = 0;
      if (boss.aiTimer <= 0) {
        bs.phase = 'CHASE';
        bs.nextAttack = 'CHARGE';
        bs.phaseDuration = 3.0;
        boss.aiTimer = 3.0;
      }
    }
  }

  private updateEnemyProjectiles(dt: number, events: GameEvent[]): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const proj = this.projectiles[i];
      if (proj.owner !== 'ENEMY') continue;

      proj.lifetime -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.lifetime <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const dx = p.x - proj.x;
      const dy = p.y - proj.y;
      const hitDist = PLAYER_RADIUS + proj.radius;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        this.damagePlayer(proj.damage, events);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private processDeadEnemies(events: GameEvent[]): boolean {
    let bossKilled = false;
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      if (e.hp > 0) continue;

      this.kills += 1;
      events.push({ type: 'ENEMY_KILLED', kind: e.kind, x: e.x, y: e.y });

      if (e.kind === 'genderuwo') {
        bossKilled = true;
      } else if (e.kind === 'pocong_merah') {
        this.pickups.push({
          id: this.nextId++,
          kind: 'PETI_RONDA',
          x: e.x,
          y: e.y,
          xpValue: 50,
          healValue: 40,
          magnetized: false,
          spawnAge: 0,
        });
      } else {
        this.pickups.push({
          id: this.nextId++,
          kind: 'XP_GEM',
          x: e.x,
          y: e.y,
          xpValue: ENEMIES[e.kind].xpDrop,
          healValue: 0,
          magnetized: false,
          spawnAge: 0,
        });
      }

      this.enemies.splice(i, 1);
    }
    return bossKilled;
  }

  private updatePickups(dt: number, events: GameEvent[]): void {
    const p = this.player;
    const { pickupRadius } = getEffectiveStats(p);

    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const item = this.pickups[i];
      item.spawnAge += dt;

      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const dist = Math.hypot(dx, dy);

      if (item.kind === 'PETI_RONDA') {
        if (dist <= CHEST_PICKUP_RADIUS + PLAYER_RADIUS) {
          p.hp = Math.min(p.maxHp, p.hp + item.healValue);
          p.xp += item.xpValue;
          events.push({
            type: 'PICKUP_CHEST',
            x: item.x,
            y: item.y,
            heal: item.healValue,
            xp: item.xpValue,
          });
          this.pickups.splice(i, 1);
        }
        continue;
      }

      if (dist <= pickupRadius) {
        item.magnetized = true;
      }

      if (item.magnetized) {
        const pullSpeed = 220;
        if (dist <= 9) {
          p.xp += item.xpValue;
          events.push({ type: 'PICKUP_XP', value: item.xpValue });
          this.pickups.splice(i, 1);
          continue;
        }
        item.x += (dx / dist) * pullSpeed * dt;
        item.y += (dy / dist) * pullSpeed * dt;
      }
    }
  }

  private mergeExcessGems(): void {
    const { pickupRadius } = getEffectiveStats(this.player);
    let gemCount = 0;
    for (let i = 0; i < this.pickups.length; i += 1) {
      if (this.pickups[i].kind === 'XP_GEM') gemCount += 1;
    }

    while (gemCount > MAX_GEMS) {
      const candidates: Array<{ index: number; age: number; outside: boolean }> = [];
      for (let i = 0; i < this.pickups.length; i += 1) {
        const item = this.pickups[i];
        if (item.kind !== 'XP_GEM') continue;
        const dist = Math.hypot(item.x - this.player.x, item.y - this.player.y);
        candidates.push({
          index: i,
          age: item.spawnAge,
          outside: !item.magnetized && dist > pickupRadius,
        });
      }

      // Prefer oldest gems outside magnet radius
      candidates.sort((a, b) => {
        if (a.outside !== b.outside) return a.outside ? -1 : 1;
        return b.age - a.age;
      });

      const batchCount = Math.min(GEM_MERGE_BATCH, candidates.length);
      if (batchCount < 2) break;

      const pickedIndices = candidates
        .slice(0, batchCount)
        .map((c) => c.index)
        .sort((a, b) => b - a);

      let sumXp = 0;
      let sumX = 0;
      let sumY = 0;
      for (let i = 0; i < pickedIndices.length; i += 1) {
        const [removed] = this.pickups.splice(pickedIndices[i], 1);
        sumXp += removed.xpValue;
        sumX += removed.x;
        sumY += removed.y;
      }

      this.pickups.push({
        id: this.nextId++,
        kind: 'XP_GEM',
        x: sumX / batchCount,
        y: sumY / batchCount,
        xpValue: sumXp,
        healValue: 0,
        magnetized: false,
        spawnAge: 0,
      });

      gemCount = gemCount - batchCount + 1;
    }
  }

  private tryTriggerLevelUp(events: GameEvent[]): boolean {
    if (this.player.xp < this.player.xpToNext) return false;
    this.player.xp -= this.player.xpToNext;
    this.player.level += 1;
    this.player.xpToNext = xpRequired(this.player.level);
    this.pendingChoices = generateUpgradeChoices(this.player, this.rng);
    this.status = 'LEVEL_UP';
    events.push({ type: 'LEVEL_UP', newLevel: this.player.level });
    return true;
  }

  private finishRun(won: boolean, events: GameEvent[]): void {
    this.status = won ? 'VICTORY' : 'GAME_OVER';
    const recorded = recordRunResult(
      this.save,
      {
        won,
        elapsedSeconds: this.elapsedSeconds,
        kills: this.kills,
        characterId: this.selectedCharacter,
      },
      this.storage,
    );
    this.save = recorded.save;
    this.isNewRecordSurvival = recorded.isNewRecordSurvival;
    this.isNewRecordKills = recorded.isNewRecordKills;

    events.push({
      type: won ? 'VICTORY' : 'GAME_OVER',
      elapsedSeconds: this.elapsedSeconds,
      kills: this.kills,
    });
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/gameEngine.test.ts`
Expected: PASS (7/7 tests green, including 600-tick horde benchmark `< 4ms/tick`).

- [ ] **Step 5: Commit**

```bash
git add src/core/weaponSystem.ts src/core/gameEngine.ts src/__tests__/gameEngine.test.ts
git commit -m "feat: implement weapon system, pure GameEngine combat, Boss AI and gem merging"
```

---

### Task 7: 18-Color Night Kampung Palette, Complete Nusantara Pixel Sprite Matrices & Universal Sprite Compiler

**Files:**
- Create: `src/render/palette.ts`
- Create: `src/render/sprites.ts`
- Create: `src/render/spriteCompiler.ts`
- Test: `src/__tests__/spriteCompiler.test.ts`

**Interfaces:**
- Consumes: `CharacterId`, `EnemyKind`, `UpgradeIconId` from `src/core/types.ts`
- Produces:
  - `src/render/palette.ts`: `PALETTE`, `PALETTE_CHAR_MAP`
  - `src/render/sprites.ts`: `SpriteKey`, `SpriteDefinition`, `SPRITE_DEFS`, `ICON_SPRITES`, `PIXEL_FONT_5X7`
  - `src/render/spriteCompiler.ts`: `CanvasSurface`, `CanvasFactory`, `CompiledSprite`, `SpriteAtlas`, `validateSpriteMatrix(name, rows, width, height)`, `compileAllSprites(factory?: CanvasFactory): SpriteAtlas`

- [ ] **Step 1: Write the failing test `src/__tests__/spriteCompiler.test.ts`**

Create `src/__tests__/spriteCompiler.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { PALETTE_CHAR_MAP } from '../render/palette';
import {
  compileAllSprites,
  type CanvasFactory,
  type CanvasSurface,
  validateSpriteMatrix,
} from '../render/spriteCompiler';
import { ICON_SPRITES, PIXEL_FONT_5X7, SPRITE_DEFS } from '../render/sprites';

interface MockRectCall {
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: string;
}

function createMockCanvasFactory(): {
  factory: CanvasFactory;
  created: Array<{ width: number; height: number; calls: MockRectCall[] }>;
} {
  const created: Array<{ width: number; height: number; calls: MockRectCall[] }> = [];
  const factory: CanvasFactory = (width, height) => {
    const record = { width, height, calls: [] as MockRectCall[] };
    created.push(record);
    let fillStyle = '#000000';
    const ctx = {
      get fillStyle() {
        return fillStyle;
      },
      set fillStyle(val: string) {
        fillStyle = val;
      },
      imageSmoothingEnabled: false,
      fillRect(x: number, y: number, w: number, h: number) {
        record.calls.push({ x, y, w, h, fillStyle });
      },
      drawImage() {},
      clearRect() {},
    };
    const surface: CanvasSurface = {
      width,
      height,
      getContext: () => ctx as unknown as CanvasRenderingContext2D,
      toDataURL: () => `data:image/png;base64,mock_${width}x${height}`,
    };
    return surface;
  };
  return { factory, created };
}

describe('spriteCompiler & pixel matrices', () => {
  it('validates every sprite matrix, icon matrix, and 5x7 font glyph has exact dimensions and valid palette chars', () => {
    for (const [key, def] of Object.entries(SPRITE_DEFS)) {
      for (let f = 0; f < def.frames.length; f += 1) {
        expect(() =>
          validateSpriteMatrix(`${key}[${f}]`, def.frames[f], def.width, def.height),
        ).not.toThrow();
      }
    }

    for (const [iconId, rows] of Object.entries(ICON_SPRITES)) {
      expect(() => validateSpriteMatrix(`icon:${iconId}`, rows, 12, 12)).not.toThrow();
    }

    for (const [glyph, rows] of Object.entries(PIXEL_FONT_5X7)) {
      expect(rows).toHaveLength(7);
      for (const row of rows) {
        expect(row).toHaveLength(5);
        for (const ch of row) {
          expect(ch === '.' || ch === '#').toBe(true);
        }
      }
    }

    expect(Object.keys(PALETTE_CHAR_MAP).length).toBe(18);
  });

  it('compiles normal, flipped, and solid-white hit-flash surfaces plus icon data URLs', () => {
    const { factory, created } = createMockCanvasFactory();
    const atlas = compileAllSprites(factory);

    expect(atlas.sprites.hansip.width).toBe(16);
    expect(atlas.sprites.hansip.height).toBe(16);
    expect(atlas.sprites.hansip.frames).toHaveLength(2);
    expect(atlas.sprites.hansip.flipped).toHaveLength(2);
    expect(atlas.sprites.hansip.flash).toHaveLength(2);
    expect(atlas.sprites.genderuwo.width).toBe(32);
    expect(atlas.sprites.genderuwo.height).toBe(32);
    expect(atlas.iconDataUrls.pentungan).toMatch(/^data:image\/png;base64,/);
    expect(atlas.iconDataUrls.kopi_panas).toMatch(/^data:image\/png;base64,/);

    // Every flash sprite only paints #ffffff pixels
    const hasWhiteFlashDraws = created.some(
      (c) => c.calls.length > 0 && c.calls.every((call) => call.fillStyle === '#ffffff'),
    );
    expect(hasWhiteFlashDraws).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/spriteCompiler.test.ts`
Expected: FAIL because `../render/palette`, `../render/sprites`, and `../render/spriteCompiler` do not exist yet.

- [ ] **Step 3: Implement `src/render/palette.ts`, `src/render/sprites.ts`, and `src/render/spriteCompiler.ts`**

Create `src/render/palette.ts`:
```ts
export const PALETTE = {
  midnightInk: '#0d1021',
  deepGrass: '#172a24',
  grassAccent: '#1f3b31',
  dirtPath: '#3b2d26',
  woodBamboo: '#6e4c30',
  lanternGlow: '#ffd166',
  hansipGreen: '#3fa34d',
  jamuGold: '#f4a261',
  kosBlue: '#4ea8de',
  warmCream: '#f6e7cb',
  ghostWhite: '#eef2f7',
  tuyulPale: '#8fd694',
  hairVoid: '#1b1829',
  dangerRed: '#e63946',
  spiritCyan: '#5ce1e6',
  panelDark: '#161a30',
  panelBorder: '#c8d3f5',
  textCrisp: '#ffffff',
} as const;

export const PALETTE_CHAR_MAP: Record<string, string> = {
  K: PALETTE.midnightInk,
  g: PALETTE.deepGrass,
  a: PALETTE.grassAccent,
  d: PALETTE.dirtPath,
  w: PALETTE.woodBamboo,
  Y: PALETTE.lanternGlow,
  G: PALETTE.hansipGreen,
  O: PALETTE.jamuGold,
  B: PALETTE.kosBlue,
  C: PALETTE.warmCream,
  W: PALETTE.ghostWhite,
  T: PALETTE.tuyulPale,
  V: PALETTE.hairVoid,
  R: PALETTE.dangerRed,
  S: PALETTE.spiritCyan,
  P: PALETTE.panelDark,
  L: PALETTE.panelBorder,
  F: PALETTE.textCrisp,
};
```

Create `src/render/sprites.ts`:
```ts
import type { CharacterId, EnemyKind, UpgradeIconId } from '../core/types';

export type SpriteKey =
  | CharacterId
  | EnemyKind
  | 'pentungan_club'
  | 'sandal_proj'
  | 'ketapel_proj'
  | 'spirit_orb'
  | 'gem_green'
  | 'gem_blue'
  | 'gem_gold'
  | 'peti_ronda'
  | 'obor_torch';

export interface SpriteDefinition {
  width: number;
  height: number;
  frames: readonly [readonly string[], readonly string[]];
}

export const SPRITE_DEFS: Record<SpriteKey, SpriteDefinition> = {
  // ===== 3 PLAYABLE CHARACTERS (16x16, 2 frames) =====
  hansip: {
    width: 16,
    height: 16,
    frames: [
      [
        '.....KKKKKK.....',
        '....KGGYGGGK....',
        '...KGGGGGGGGK...',
        '...KKKKKKKKKK...',
        '....KCCCCCCK....',
        '....KCKCCKCK....',
        '....KCOKKOCK....',
        '.....KCCCCK.....',
        '...KKGGGGGGKK...',
        '..KGKGGGGGGKGK..',
        '..KCKGGYYGGKCK..',
        '...KKddddddKK...',
        '....KVVKKVVK....',
        '....KVV..VVK....',
        '...KddK..KddK...',
        '...KKK....KKK...',
      ],
      [
        '.....KKKKKK.....',
        '....KGGYGGGK....',
        '...KGGGGGGGGK...',
        '...KKKKKKKKKK...',
        '....KCCCCCCK....',
        '....KCKCCKCK....',
        '....KCOKKOCK....',
        '.....KCCCCK.....',
        '..KKKGGGGGGKKK..',
        '..KCKGGGGGGKCK..',
        '...KKGGYYGGKK...',
        '....KddddddK....',
        '...KVVKKVVKK....',
        '..KddK...KVV....',
        '..KKK....KddK...',
        '.........KKK....',
      ],
    ],
  },
  jamu: {
    width: 16,
    height: 16,
    frames: [
      [
        '.....KKKK.......',
        '....KVVVVK......',
        '...KVVVVVVKK....',
        '...KVCCCCCCK....',
        '...KVCKCCKCK....',
        '....KCCOOCCK....',
        '..KKwKCCCCK.....',
        '.KwGYwOOOOOKK...',
        '.KwwwKOOOOOOK...',
        '.KwYwKOOYYOOK...',
        '..KKwKddCCddK...',
        '....KddCCddK....',
        '....KCCddCCK....',
        '....KddKKddK....',
        '....KCK..KCK....',
        '....KK....KK....',
      ],
      [
        '.....KKKK.......',
        '....KVVVVK......',
        '...KVVVVVVKK....',
        '...KVCCCCCCK....',
        '...KVCKCCKCK....',
        '....KCCOOCCK....',
        '..KKwKCCCCK.....',
        '.KwYGwOOOOOKK...',
        '.KwwwKOOOOOOK...',
        '.KwGwKOOYYOOK...',
        '..KKwKddCCddK...',
        '....KddCCddK....',
        '...KCCddCCKK....',
        '...KddK..KddK...',
        '...KCK....KCK...',
        '...KK......KK...',
      ],
    ],
  },
  anakkos: {
    width: 16,
    height: 16,
    frames: [
      [
        '....KKKKKKKK....',
        '...KVVVVVVVVK...',
        '..KVVVKVVVKVVK..',
        '...KCCCCCCCCK...',
        '...KCFKCCKFCK...',
        '...KCCCCCCCCK...',
        '....KCCOOCCK....',
        '...KKBBBBBBKK...',
        '..KBBBSBBBBSBK..',
        '..KCKBBBBBBKCK..',
        '...KKBBBBBBKK...',
        '....KPPPPPPK....',
        '....KPPKKPPK....',
        '....KCC..CCK....',
        '...KYYK..KYYK...',
        '...KKK....KKK...',
      ],
      [
        '....KKKKKKKK....',
        '...KVVVVVVVVK...',
        '..KVVVKVVVKVVK..',
        '...KCCCCCCCCK...',
        '...KCFKCCKFCK...',
        '...KCCCCCCCCK...',
        '....KCCOOCCK....',
        '..KKKBBBBBBKKK..',
        '..KCKBSBBBBSBK..',
        '...KKBBBBBBKK...',
        '....KPPPPPPK....',
        '...KPPPKKPPPK...',
        '...KCC....CCK...',
        '..KYYK....KCC...',
        '..KKK.....KYYK..',
        '..........KKK...',
      ],
    ],
  },

  // ===== 5 GHOST ENEMIES =====
  tuyul: {
    width: 16,
    height: 16,
    frames: [
      [
        '....KKKKKKKK....',
        '...KTTTTTTTTK...',
        '..KTTaTTTTaTTK..',
        '..KTTTTTTTTTTK..',
        '..KTTYKTTKYTTK..',
        '..KTTKKTTKKTTK..',
        '...KTTKTTKTTK...',
        '....KTTTTTTK....',
        '...KKTTTTTTKK...',
        '..KTTKTTTTKTTK..',
        '...KKWWWWWKK....',
        '....KWWWWWWK....',
        '....KTTKKTTK....',
        '...KTTK..KTTK...',
        '...KKK....KKK...',
        '................',
      ],
      [
        '....KKKKKKKK....',
        '...KTTTTTTTTK...',
        '..KTTaTTTTaTTK..',
        '..KTTTTTTTTTTK..',
        '..KTTYKTTKYTTK..',
        '..KTTKKTTKKTTK..',
        '...KTTKTTKTTK...',
        '....KTTTTTTK....',
        '..KKKTTTTTTKKK..',
        '..KTTKTTTTKTTK..',
        '...KKWWWWWWKK...',
        '....KWWWWWWK....',
        '...KTTK..KTTK...',
        '..KTTK....KTTK..',
        '..KKK......KKK..',
        '................',
      ],
    ],
  },
  pocong: {
    width: 16,
    height: 16,
    frames: [
      [
        '................',
        '......KKKK......',
        '.....KWWLWK.....',
        '......KLLK......',
        '....KKWWWWKK....',
        '...KWWVVVVWWK...',
        '...KWVRVVRVWK...',
        '...KWWVVVVWWK...',
        '...KWWLLLLWWK...',
        '...KWWWWWWWWK...',
        '...KWWLLLLWWK...',
        '...KWWWWWWWWK...',
        '....KWWLLWWK....',
        '....KWWLLWWK....',
        '.....KWWWWK.....',
        '......KKKK......',
      ],
      [
        '......KKKK......',
        '.....KWWLWK.....',
        '......KLLK......',
        '....KKWWWWKK....',
        '...KWWVVVVWWK...',
        '...KWVRVVRVWK...',
        '...KWWVVVVWWK...',
        '...KWWLLLLWWK...',
        '...KWWWWWWWWK...',
        '...KWWLLLLWWK...',
        '....KWWWWWWK....',
        '....KWWLLWWK....',
        '.....KWWWWK.....',
        '.....KWWLWK.....',
        '......KKKK......',
        '................',
      ],
    ],
  },
  kuntilanak: {
    width: 16,
    height: 16,
    frames: [
      [
        '....KKKKKKKK....',
        '...KVVVVVVVVK...',
        '..KVVVVVVVVVVK..',
        '..KVVVWWWWVVVK..',
        '..KVVWRWWRWVVK..',
        '..KVVVWWWWVVVK..',
        '..KVVWWWWWWVVK..',
        '..KVWWLLLLWWVK..',
        '..KVWWWWWWWWVK..',
        '...KWWLLLLWWK...',
        '...KWWWWWWWWK...',
        '...KWWLWWLWWK...',
        '..KWWSSWWSSWWK..',
        '..KSK.KSK.KSK...',
        '..KK...K...KK...',
        '................',
      ],
      [
        '................',
        '....KKKKKKKK....',
        '...KVVVVVVVVK...',
        '..KVVVVVVVVVVK..',
        '..KVVVWWWWVVVK..',
        '..KVVWRWWRWVVK..',
        '..KVVVWWWWVVVK..',
        '..KVVWWWWWWVVK..',
        '..KVWWLLLLWWVK..',
        '..KVWWWWWWWWVK..',
        '...KWWLLLLWWK...',
        '...KWWWWWWWWK...',
        '...KSSWWWWSSK...',
        '..KSK..KSK.KSK..',
        '..KK....K...KK..',
        '................',
      ],
    ],
  },
  pocong_merah: {
    width: 20,
    height: 20,
    frames: [
      [
        '....................',
        '........KKKK........',
        '.......KROORK.......',
        '........KRRK........',
        '......KKRRRRKK......',
        '.....KRROOOORRK.....',
        '....KRRVVVVVVRRK....',
        '....KRVVYVVYVVVK....',
        '....KRRVVVVVVRRK....',
        '....KRRKKKKKKRRK....',
        '....KRRRRORRRRRK....',
        '....KRROORROORRK....',
        '....KRRKKKKKKRRK....',
        '....KRRRRRRRRRRK....',
        '.....KRRROORRRK.....',
        '.....KRRKKKKRRK.....',
        '......KRRRRRRK......',
        '......KRRORRRK......',
        '.......KRRRRK.......',
        '........KKKK........',
      ],
      [
        '........KKKK........',
        '.......KROORK.......',
        '........KRRK........',
        '......KKRRRRKK......',
        '.....KRROOOORRK.....',
        '....KRRVVVVVVRRK....',
        '....KRVVYVVYVVVK....',
        '....KRRVVVVVVRRK....',
        '....KRRKKKKKKRRK....',
        '....KRRRRORRRRRK....',
        '....KRROORROORRK....',
        '....KRRKKKKKKRRK....',
        '.....KRRRRRRRRK.....',
        '.....KRRROORRRK.....',
        '......KRRRRRRK......',
        '......KRRKKRRK......',
        '.......KRRRRK.......',
        '.......KROORK.......',
        '........KKKK........',
        '....................',
      ],
    ],
  },
  genderuwo: {
    width: 32,
    height: 32,
    frames: [
      [
        '......KK................KK......',
        '.....KCCK..............KCCK.....',
        '.....KCOKK...KKKKKK...KKOCK.....',
        '......KCKKKKVVVVVVVVKKKKCK......',
        '.......KKVVVVwVVVVwVVVVKK.......',
        '......KVVVwVVVVVVVVVVwVVVK......',
        '.....KVVVVVVVVVVVVVVVVVVVVK.....',
        '.....KVVVKKVVVVVVVVVVKKVVVK.....',
        '.....KVVKRRYKVVVVVVKYRRKVVK.....',
        '.....KVVVKKVVVVVVVVVVKKVVVK.....',
        '.....KVVVVVVVVwVVwVVVVVVVVK.....',
        '.....KVVVVKKKCCCCCCKKKVVVVK.....',
        '....KKVVVKCFKRRRRRRKFCKVVVKK....',
        '...KVVwVVKCKRRRRRRRRKCKVwVVVK...',
        '..KVVVVVVVKKKCCCCCCKKKVVVVVVVK..',
        '..KVVwVVVVVVVVwVVwVVVVVVVVwVVK..',
        '.KVVVVVVVVwVVVVVVVVVVwVVVVVVVVK.',
        '.KVVVVVVVVVVVVwVVwVVVVVVVVVVVVK.',
        '.KVVwVVVVwVVVVVVVVVVVVwVVVVwVVK.',
        '.KVVVVKKVVVVVVwVVwVVVVVVKKVVVVK.',
        '.KVVVK.KVVwVVVVVVVVVVwVVK.KVVVK.',
        '.KCVK..KVVVVVVwVVwVVVVVVK..KVCK.',
        '.KCK...KVVVVVVVVVVVVVVVVK...KCK.',
        '..K....KVVwVVVVKKVVVVwVVK....K..',
        '.......KVVVVVVK..KVVVVVVK.......',
        '.......KVVVVVVK..KVVVVVVK.......',
        '......KVVwVVVVK..KVVVwVVVK......',
        '......KVVVVVVVK..KVVVVVVVK......',
        '......KVVVVVVVK..KVVVVVVVK......',
        '.....KCCKVVVVVK..KVVVVKCCK......',
        '.....KKKKKKVKK....KKVKKKKK......',
        '..........KK........KK..........',
      ],
      [
        '................................',
        '......KK................KK......',
        '.....KCCK..............KCCK.....',
        '.....KCOKK...KKKKKK...KKOCK.....',
        '......KCKKKKVVVVVVVVKKKKCK......',
        '.......KKVVVVwVVVVwVVVVKK.......',
        '......KVVVwVVVVVVVVVVwVVVK......',
        '.....KVVVVVVVVVVVVVVVVVVVVK.....',
        '.....KVVVKKVVVVVVVVVVKKVVVK.....',
        '.....KVVKRRYKVVVVVVKYRRKVVK.....',
        '.....KVVVKKVVVVVVVVVVKKVVVK.....',
        '.....KVVVVVVVVwVVwVVVVVVVVK.....',
        '.....KVVVVKKKCCCCCCKKKVVVVK.....',
        '....KKVVVKCFKRRRRRRKFCKVVVKK....',
        '...KVVwVVKCKRRRRRRRRKCKVwVVVK...',
        '..KVVVVVVVKKKCCCCCCKKKVVVVVVVK..',
        '.KVVVwVVVVVVVVwVVwVVVVVVVVwVVVK.',
        '.KVVVVVVVVwVVVVVVVVVVwVVVVVVVVK.',
        '.KVVVVVVVVVVVVwVVwVVVVVVVVVVVVK.',
        '.KCVKVVVVwVVVVVVVVVVVVwVVVVKVCK.',
        '.KCK.KVVVVVVVVwVVwVVVVVVVVK.KCK.',
        '..K..KVVwVVVVVVVVVVVVVVwVVK..K..',
        '......KVVVVVVVwVVwVVVVVVVK......',
        '......KVVVVVVVVKKVVVVVVVVK......',
        '.....KVVwVVVVK....KVVVwVVVK.....',
        '.....KVVVVVVVK....KVVVVVVVK.....',
        '.....KVVVVVVK......KVVVVVVK.....',
        '....KCCKVVVVK......KVVVVKCCK....',
        '....KKKKKKKK........KKKKKKKK....',
        '................................',
        '................................',
        '................................',
      ],
    ],
  },

  // ===== WEAPON PROJECTILES, PICKUPS & WORLD PROPS =====
  pentungan_club: {
    width: 10,
    height: 10,
    frames: [
      [
        '......KKK.',
        '.....KwwYK',
        '....KwwwKK',
        '...KwwwdK.',
        '..KwwwdK..',
        '.KwwddK...',
        'KYwddK....',
        'KYYdK.....',
        '.KKK......',
        '..........',
      ],
      [
        '......KKK.',
        '.....KwwYK',
        '....KwwwKK',
        '...KwwwdK.',
        '..KwwwdK..',
        '.KwwddK...',
        'KYwddK....',
        'KYYdK.....',
        '.KKK......',
        '..........',
      ],
    ],
  },
  sandal_proj: {
    width: 8,
    height: 8,
    frames: [
      [
        '..KKKK..',
        '.KWWWWK.',
        'KWWBBWWK',
        'KWBBBBWK',
        'KWWWWWWK',
        'KWWLLWWK',
        '.KWWWWK.',
        '..KKKK..',
      ],
      [
        '..KKKK..',
        '.KWWWWK.',
        'KWWBBWWK',
        'KWBBBBWK',
        'KWWWWWWK',
        'KWWLLWWK',
        '.KWWWWK.',
        '..KKKK..',
      ],
    ],
  },
  ketapel_proj: {
    width: 6,
    height: 6,
    frames: [
      [
        '.KKKK.',
        'KYYYYK',
        'KYFFYK',
        'KYFFYK',
        'KYYYYK',
        '.KKKK.',
      ],
      [
        '.KKKK.',
        'KOOOOK',
        'KOYYOK',
        'KOYYOK',
        'KOOOOK',
        '.KKKK.',
      ],
    ],
  },
  spirit_orb: {
    width: 8,
    height: 8,
    frames: [
      [
        '..KKKK..',
        '.KSSSSK.',
        'KSFFSSSK',
        'KSFFSSSK',
        'KSSSSBSK',
        'KSSBBSSK',
        '.KBBBBK.',
        '..KKKK..',
      ],
      [
        '..KKKK..',
        '.KBBBBK.',
        'KBSSSSBK',
        'KSFFSSSK',
        'KSFFSSSK',
        'KBSSSSBK',
        '.KBBBBK.',
        '..KKKK..',
      ],
    ],
  },
  gem_green: {
    width: 8,
    height: 8,
    frames: [
      [
        '...KK...',
        '..KGGK..',
        '.KGFGGK.',
        'KGFGGGGK',
        'KGGGGGGK',
        '.KGGGGK.',
        '..KGGK..',
        '...KK...',
      ],
      [
        '...KK...',
        '..KFGK..',
        '.KFFGGK.',
        'KGFGGGGK',
        'KGGGGGGK',
        '.KGGGGK.',
        '..KGGK..',
        '...KK...',
      ],
    ],
  },
  gem_blue: {
    width: 8,
    height: 8,
    frames: [
      [
        '...KK...',
        '..KBBK..',
        '.KBFBBK.',
        'KBFBBBBK',
        'KBBBBBBK',
        '.KBBBBK.',
        '..KBBK..',
        '...KK...',
      ],
      [
        '...KK...',
        '..KSBK..',
        '.KFFBBK.',
        'KBFBBBBK',
        'KBBBBBBK',
        '.KBBBBK.',
        '..KBBK..',
        '...KK...',
      ],
    ],
  },
  gem_gold: {
    width: 8,
    height: 8,
    frames: [
      [
        '...KK...',
        '..KYYK..',
        '.KYFYYK.',
        'KYFYYYYK',
        'KYYYYOYK',
        '.KYYOYK.',
        '..KOYK..',
        '...KK...',
      ],
      [
        '...KK...',
        '..KFYK..',
        '.KFFYYK.',
        'KYFYYYYK',
        'KYYYYOYK',
        '.KYYOYK.',
        '..KOYK..',
        '...KK...',
      ],
    ],
  },
  peti_ronda: {
    width: 14,
    height: 12,
    frames: [
      [
        '.KKKKKKKKKKKK.',
        'KYYYYYYYYYYYYK',
        'KYwwwwwwwwwwYK',
        'KYwddddddddwYK',
        'KYYYYYFFYYYYYK',
        'KYYYYYFYKYYYYK',
        'KYwwwwYYwwwwYK',
        'KYwddddddddwYK',
        'KYwwwwwwwwwwYK',
        'KYwddddddddwYK',
        'KYYYYYYYYYYYYK',
        '.KKKKKKKKKKKK.',
      ],
      [
        '.KKKKKKKKKKKK.',
        'KYYYYYYYYYYYYK',
        'KYwwwwwwwwwwYK',
        'KYwddddddddwYK',
        'KYYYYYFFYYYYYK',
        'KYYYYYFFYYYYYK',
        'KYwwwwYYwwwwYK',
        'KYwddddddddwYK',
        'KYwwwwwwwwwwYK',
        'KYwddddddddwYK',
        'KYYYYYYYYYYYYK',
        '.KKKKKKKKKKKK.',
      ],
    ],
  },
  obor_torch: {
    width: 8,
    height: 12,
    frames: [
      [
        '...KK...',
        '..KORK..',
        '.KOYFOK.',
        '.KOYFYK.',
        '..KOYK..',
        '..KKKK..',
        '..KwwK..',
        '..KwdK..',
        '..KwwK..',
        '..KwdK..',
        '..KwwK..',
        '..KKKK..',
      ],
      [
        '....KK..',
        '...KORK.',
        '..KOYFOK',
        '.KOYFYK.',
        '..KOYK..',
        '..KKKK..',
        '..KwwK..',
        '..KwdK..',
        '..KwwK..',
        '..KwdK..',
        '..KwwK..',
        '..KKKK..',
      ],
    ],
  },
};

// ===== 11 PIXEL ICONS (12x12) FOR HUD & LEVEL-UP CARDS =====
export const ICON_SPRITES: Record<UpgradeIconId, readonly string[]> = {
  pentungan: [
    '.......KKKK.',
    '......KwwwYK',
    '.....KwwwwKK',
    '....KwwwddK.',
    '...KwwwddK..',
    '..KwwwddK...',
    '.KYwwddK....',
    'KYYwddK.....',
    'KYYddK......',
    '.KKKK.......',
    '............',
    '............',
  ],
  aura_garam: [
    '...KKKKKK...',
    '..KSSSSSSK..',
    '.KSKFFFFKSK.',
    'KSKFSSSSFKSK',
    'KSFSKWWKSFSK',
    'KSFSWWWWSSFK',
    'KSFSWWWWSSFK',
    'KSFSKWWKSFSK',
    'KSKFSSSSFKSK',
    '.KSKFFFFKSK.',
    '..KSSSSSSK..',
    '...KKKKKK...',
  ],
  sandal: [
    '...KKKKKK...',
    '..KWWWWWWK..',
    '.KWWBBBBWWK.',
    '.KWBBWWBBWK.',
    '.KWWBBBBWWK.',
    '.KWWWWWWWWK.',
    '.KWWLLLLWWK.',
    '.KWWWWWWWWK.',
    '..KWWLLWWK..',
    '..KWWWWWWK..',
    '...KKKKKK...',
    '............',
  ],
  ketapel: [
    '.KKK....KKK.',
    'KwwK....KwwK',
    'KwwK.YY.KwwK',
    '.KwwKFFKwwK.',
    '..KwwYYwwK..',
    '...KwwwwK...',
    '....KwwK....',
    '....KwdK....',
    '....KwwK....',
    '....KwdK....',
    '....KKKK....',
    '............',
  ],
  sendal_lari: [
    '............',
    '....KKKK....',
    '...KGGGGK...',
    '..KGGFFGGK..',
    'KKGGGGGGGK..',
    'KGGGGGGGGKK.',
    'KGGYYYYGGGGK',
    'KWWWWWWWWWWK',
    '.KKKKKKKKKK.',
    '.SSS..SSS...',
    '............',
    '............',
  ],
  kantong_magnet: [
    '.KKK....KKK.',
    'KLLK....KLLK',
    'KRRK....KRRK',
    'KRRK....KRRK',
    'KRRK....KRRK',
    'KRRK....KRRK',
    'KRRKK..KKRRK',
    '.KRRRKKRRRK.',
    '..KRRRRRRK..',
    '...KKKKKK...',
    '....Y..Y....',
    '............',
  ],
  kopi_hitam: [
    '....W..W....',
    '...W..W.....',
    '.KKKKKKKK...',
    'KWWWWWWWWKK.',
    'KWddddddWWWK',
    'KWddddddWWWK',
    'KWddddddWKWK',
    'KWWWWWWWWKK.',
    '.KWWWWWWK...',
    '..KKKKKK....',
    '.KLLLLLLK...',
    '..KKKKKK....',
  ],
  refleks_ronda: [
    '......KKKK..',
    '.....KYYYK..',
    '....KYYFYK..',
    '...KYYFYK...',
    '..KYYFYYYYK.',
    '.KYYFYYYYYK.',
    '.KKKKKYYYK..',
    '.....KYYK...',
    '....KYYK....',
    '...KYYK.....',
    '...KKK......',
    '............',
  ],
  kopi_panas: [
    '...W.W..W...',
    '..W...W.....',
    '.KKKKKKKK...',
    'KOOOOOOOOOK.',
    'KOdRRRRdOOK.',
    'KOdRRRRdOOK.',
    'KOddddddOOK.',
    '.KOOOOOOOK..',
    '..KKKKKKK...',
    '.KYYYYYYYK..',
    '..KKKKKKK...',
    '............',
  ],
  semangat_ronda: [
    '.....KK.....',
    '....KRRK....',
    '...KROORK...',
    '..KROYYORK..',
    '.KROYFFYORK.',
    '.KROYFFYORK.',
    '.KROYYYYORK.',
    '..KROOOORK..',
    '...KRRRRK...',
    '....KKKK....',
    '............',
    '............',
  ],
  jamu_kuat: [
    '....KKKK....',
    '....KwwK....',
    '...KYYYYK...',
    '..KGGGGGGK..',
    '.KGGFFFFGGK.',
    '.KGGFGGFGGK.',
    '.KGGGGGGGGK.',
    '.KGGYYYYGGK.',
    '.KGGGGGGGGK.',
    '..KGGGGGGK..',
    '...KKKKKK...',
    '............',
  ],
};

// ===== 5x7 CRISP PIXEL BITMAP FONT FOR DAMAGE POPUPS =====
export const PIXEL_FONT_5X7: Record<string, readonly string[]> = {
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['.###.', '#...#', '....#', '..##.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '####.', '#...#', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '#...#', '.###.'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
};
```

Create `src/render/spriteCompiler.ts`:
```ts
import type { UpgradeIconId } from '../core/types';
import { PALETTE_CHAR_MAP } from './palette';
import { ICON_SPRITES, SPRITE_DEFS, type SpriteKey } from './sprites';

export interface CanvasSurface {
  width: number;
  height: number;
  getContext(contextId: '2d'): CanvasRenderingContext2D | null;
  toDataURL?(type?: string): string;
}

export type CanvasFactory = (width: number, height: number) => CanvasSurface;

export interface CompiledSprite {
  width: number;
  height: number;
  frames: readonly [CanvasSurface, CanvasSurface];
  flipped: readonly [CanvasSurface, CanvasSurface];
  flash: readonly [CanvasSurface, CanvasSurface];
  flashFlipped: readonly [CanvasSurface, CanvasSurface];
}

export interface SpriteAtlas {
  sprites: Record<SpriteKey, CompiledSprite>;
  icons: Record<UpgradeIconId, CanvasSurface>;
  iconDataUrls: Record<UpgradeIconId, string>;
}

export function defaultCanvasFactory(width: number, height: number): CanvasSurface {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function validateSpriteMatrix(
  name: string,
  rows: readonly string[],
  expectedWidth: number,
  expectedHeight: number,
): void {
  if (rows.length !== expectedHeight) {
    throw new Error(`Sprite ${name}: expected ${expectedHeight} rows, got ${rows.length}`);
  }
  let opaquePixels = 0;
  for (let y = 0; y < rows.length; y += 1) {
    const row = rows[y];
    if (row.length !== expectedWidth) {
      throw new Error(
        `Sprite ${name} row ${y}: expected width ${expectedWidth}, got ${row.length}`,
      );
    }
    for (let x = 0; x < row.length; x += 1) {
      const ch = row[x];
      if (ch === '.') continue;
      if (!PALETTE_CHAR_MAP[ch]) {
        throw new Error(`Sprite ${name} (${x},${y}): unknown palette char "${ch}"`);
      }
      opaquePixels += 1;
    }
  }
  if (opaquePixels === 0) {
    throw new Error(`Sprite ${name}: matrix contains zero opaque pixels`);
  }
}

function renderMatrixToSurface(
  rows: readonly string[],
  width: number,
  height: number,
  options: { flipX?: boolean; flashWhite?: boolean; scale?: number },
  factory: CanvasFactory,
): CanvasSurface {
  const scale = options.scale ?? 1;
  const surface = factory(width * scale, height * scale);
  const ctx = surface.getContext('2d');
  if (!ctx) return surface;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < height; y += 1) {
    const row = rows[y];
    for (let x = 0; x < width; x += 1) {
      const ch = row[x];
      if (ch === '.') continue;
      const color = options.flashWhite ? '#ffffff' : PALETTE_CHAR_MAP[ch];
      if (!color) continue;
      const drawX = options.flipX ? width - 1 - x : x;
      ctx.fillStyle = color;
      ctx.fillRect(drawX * scale, y * scale, scale, scale);
    }
  }
  return surface;
}

export function compileAllSprites(factory: CanvasFactory = defaultCanvasFactory): SpriteAtlas {
  const sprites = {} as Record<SpriteKey, CompiledSprite>;

  for (const key of Object.keys(SPRITE_DEFS) as SpriteKey[]) {
    const def = SPRITE_DEFS[key];
    validateSpriteMatrix(`${key}[0]`, def.frames[0], def.width, def.height);
    validateSpriteMatrix(`${key}[1]`, def.frames[1], def.width, def.height);

    sprites[key] = {
      width: def.width,
      height: def.height,
      frames: [
        renderMatrixToSurface(def.frames[0], def.width, def.height, {}, factory),
        renderMatrixToSurface(def.frames[1], def.width, def.height, {}, factory),
      ],
      flipped: [
        renderMatrixToSurface(def.frames[0], def.width, def.height, { flipX: true }, factory),
        renderMatrixToSurface(def.frames[1], def.width, def.height, { flipX: true }, factory),
      ],
      flash: [
        renderMatrixToSurface(def.frames[0], def.width, def.height, { flashWhite: true }, factory),
        renderMatrixToSurface(def.frames[1], def.width, def.height, { flashWhite: true }, factory),
      ],
      flashFlipped: [
        renderMatrixToSurface(
          def.frames[0],
          def.width,
          def.height,
          { flipX: true, flashWhite: true },
          factory,
        ),
        renderMatrixToSurface(
          def.frames[1],
          def.width,
          def.height,
          { flipX: true, flashWhite: true },
          factory,
        ),
      ],
    };
  }

  const icons = {} as Record<UpgradeIconId, CanvasSurface>;
  const iconDataUrls = {} as Record<UpgradeIconId, string>;

  for (const iconKey of Object.keys(ICON_SPRITES) as UpgradeIconId[]) {
    const rows = ICON_SPRITES[iconKey];
    validateSpriteMatrix(`icon:${iconKey}`, rows, 12, 12);
    const small = renderMatrixToSurface(rows, 12, 12, { scale: 1 }, factory);
    const scaled = renderMatrixToSurface(rows, 12, 12, { scale: 3 }, factory);
    icons[iconKey] = small;
    iconDataUrls[iconKey] = scaled.toDataURL ? scaled.toDataURL('image/png') : '';
  }

  return { sprites, icons, iconDataUrls };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/spriteCompiler.test.ts`
Expected: PASS (2/2 tests green, confirming every single sprite matrix, icon, and 5×7 font glyph has exact dimensions and valid 18-color palette codes).

- [ ] **Step 5: Commit**

```bash
git add src/render/palette.ts src/render/sprites.ts src/render/spriteCompiler.ts src/__tests__/spriteCompiler.test.ts
git commit -m "feat: add 18-color Nusantara pixel sprite matrices, 5x7 font and SpriteCompiler"
```

---

### Task 8: Maximal `320×180` Canvas 2D Renderer (Pre-Baked Kampung World, Y-Sorted Pos Ronda, Weapon VFX, Pixel Popups, Boss Telegraphs & Banded Lantern Glow)

**Files:**
- Create: `src/render/canvasRenderer.ts`

**Interfaces:**
- Consumes:
  - `ARENA_HEIGHT`, `ARENA_WIDTH`, `OBOR_POSITIONS`, `POS_RONDA_BOX`, `POS_RONDA_CENTER`, `VIRTUAL_HEIGHT`, `VIRTUAL_WIDTH`, `WEAPONS` from `src/core/config.ts`
  - `createMulberry32` from `src/core/rng.ts`
  - `EnemyKind`, `GameEvent`, `GameStateSnapshot` from `src/core/types.ts`
  - `getPentunganPositions` from `src/core/weaponSystem.ts`
  - `PALETTE` from `src/render/palette.ts`
  - `PIXEL_FONT_5X7` from `src/render/sprites.ts`
  - `SpriteAtlas` from `src/render/spriteCompiler.ts`
- Produces:
  - `CanvasRenderer`:
    - `constructor(canvas: HTMLCanvasElement, atlas: SpriteAtlas)`
    - `ingestEvents(events: readonly GameEvent[]): void`
    - `render(snapshot: GameStateSnapshot, dt: number): void`
    - `resetEffects(): void`

- [ ] **Step 1: Implement `src/render/canvasRenderer.ts`**

Create `src/render/canvasRenderer.ts`:
```ts
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  OBOR_POSITIONS,
  POS_RONDA_BOX,
  POS_RONDA_CENTER,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
  WEAPONS,
} from '../core/config';
import { createMulberry32 } from '../core/rng';
import type { EnemyEntity, EnemyKind, GameEvent, GameStateSnapshot } from '../core/types';
import { getPentunganPositions } from '../core/weaponSystem';
import { PALETTE } from './palette';
import type { SpriteAtlas } from './spriteCompiler';
import { PIXEL_FONT_5X7, type SpriteKey } from './sprites';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface DamagePopup {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

interface Firefly {
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  ampX: number;
  ampY: number;
}

interface DrawableItem {
  sortY: number;
  draw: () => void;
}

const MAX_PARTICLES = 150;
const MAX_POPUPS = 60;
const FIREFLY_COUNT = 18;

const ENEMY_PARTICLE_COLORS: Record<EnemyKind, readonly string[]> = {
  tuyul: [PALETTE.tuyulPale, PALETTE.ghostWhite, PALETTE.hansipGreen],
  pocong: [PALETTE.ghostWhite, PALETTE.panelBorder, PALETTE.dangerRed],
  kuntilanak: [PALETTE.ghostWhite, PALETTE.hairVoid, PALETTE.spiritCyan],
  pocong_merah: [PALETTE.dangerRed, PALETTE.jamuGold, PALETTE.lanternGlow],
  genderuwo: [PALETTE.hairVoid, PALETTE.dangerRed, PALETTE.lanternGlow, PALETTE.warmCream],
};

function drawPixelOvalShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): void {
  ctx.fillStyle = 'rgba(13, 16, 33, 0.55)';
  const x0 = Math.round(cx - rx);
  const y0 = Math.round(cy - ry);
  ctx.fillRect(x0 + 1, y0, Math.max(2, rx * 2 - 2), ry * 2);
  ctx.fillRect(x0, y0 + 1, rx * 2, Math.max(1, ry * 2 - 2));
}

function drawPixelCircleOutline(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  dashStep = 1,
): void {
  ctx.fillStyle = color;
  let x = Math.round(radius);
  let y = 0;
  let err = 1 - x;
  let count = 0;
  const rx = Math.round(cx);
  const ry = Math.round(cy);

  while (x >= y) {
    if (dashStep <= 1 || count % dashStep === 0) {
      ctx.fillRect(rx + x, ry + y, 1, 1);
      ctx.fillRect(rx + y, ry + x, 1, 1);
      ctx.fillRect(rx - y, ry + x, 1, 1);
      ctx.fillRect(rx - x, ry + y, 1, 1);
      ctx.fillRect(rx - x, ry - y, 1, 1);
      ctx.fillRect(rx - y, ry - x, 1, 1);
      ctx.fillRect(rx + y, ry - x, 1, 1);
      ctx.fillRect(rx + x, ry - y, 1, 1);
    }
    y += 1;
    count += 1;
    if (err < 0) {
      err += 2 * y + 1;
    } else {
      x -= 1;
      err += 2 * (y - x + 1);
    }
  }
}

function drawBandedLanternGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  colorRgb = '255, 209, 102',
): void {
  const bands: ReadonlyArray<[number, number]> = [
    [1.0, 0.045],
    [0.68, 0.075],
    [0.38, 0.13],
  ];
  const ix = Math.round(cx);
  const iy = Math.round(cy);

  for (let i = 0; i < bands.length; i += 1) {
    const r = Math.max(4, Math.round(outerRadius * bands[i][0]));
    ctx.fillStyle = `rgba(${colorRgb}, ${bands[i][1]})`;
    // Quantized stepped octagon-circle so light rings stay crisp pixel-art
    const half = Math.round(r * 0.72);
    ctx.fillRect(ix - r, iy - half, r * 2, half * 2);
    ctx.fillRect(ix - half, iy - r, half * 2, r * 2);
  }
}

function drawPixelBitmapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  topY: number,
  color: string,
): void {
  const charW = 5;
  const gap = 1;
  const totalW = text.length * (charW + gap) - gap;
  const startX = Math.round(centerX - totalW / 2);
  const startY = Math.round(topY);

  for (let pass = 0; pass < 2; pass += 1) {
    ctx.fillStyle = pass === 0 ? PALETTE.midnightInk : color;
    const ox = pass === 0 ? 1 : 0;
    const oy = pass === 0 ? 1 : 0;

    for (let c = 0; c < text.length; c += 1) {
      const glyph = PIXEL_FONT_5X7[text[c]];
      if (!glyph) continue;
      const gx = startX + c * (charW + gap) + ox;
      for (let row = 0; row < 7; row += 1) {
        const line = glyph[row];
        for (let col = 0; col < 5; col += 1) {
          if (line[col] === '#') {
            ctx.fillRect(gx + col, startY + row + oy, 1, 1);
          }
        }
      }
    }
  }
}

export class CanvasRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly atlas: SpriteAtlas;
  private readonly worldCanvas: HTMLCanvasElement;
  private readonly particles: Particle[] = [];
  private readonly popups: DamagePopup[] = [];
  private readonly fireflies: Firefly[] = [];
  private readonly drawQueue: DrawableItem[] = [];

  private particleCursor = 0;
  private popupCursor = 0;
  private clock = 0;
  private shakeTimer = 0;
  private shakeMagnitude = 0;
  private hurtFlashTimer = 0;
  private kentonganShakeTimer = 0;
  private slamRing: { x: number; y: number; timer: number; maxRadius: number } | null = null;
  private vfxRng = createMulberry32(0x16b17);

  constructor(canvas: HTMLCanvasElement, atlas: SpriteAtlas) {
    canvas.width = VIRTUAL_WIDTH;
    canvas.height = VIRTUAL_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D CanvasRenderingContext2D');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
    this.atlas = atlas;

    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 2,
        color: PALETTE.textCrisp,
      });
    }

    for (let i = 0; i < MAX_POPUPS; i += 1) {
      this.popups.push({
        active: false,
        x: 0,
        y: 0,
        vy: -24,
        life: 0,
        maxLife: 0.45,
        text: '',
        color: PALETTE.textCrisp,
      });
    }

    const flyRng = createMulberry32(0x4b554e);
    for (let i = 0; i < FIREFLY_COUNT; i += 1) {
      this.fireflies.push({
        baseX: 80 + flyRng() * (ARENA_WIDTH - 160),
        baseY: 80 + flyRng() * (ARENA_HEIGHT - 160),
        phase: flyRng() * Math.PI * 2,
        speed: 0.7 + flyRng() * 0.9,
        ampX: 16 + flyRng() * 28,
        ampY: 12 + flyRng() * 22,
      });
    }

    this.worldCanvas = this.bakeKampungWorld();
  }

  resetEffects(): void {
    for (let i = 0; i < this.particles.length; i += 1) this.particles[i].active = false;
    for (let i = 0; i < this.popups.length; i += 1) this.popups[i].active = false;
    this.shakeTimer = 0;
    this.shakeMagnitude = 0;
    this.hurtFlashTimer = 0;
    this.kentonganShakeTimer = 0;
    this.slamRing = null;
  }

  ingestEvents(events: readonly GameEvent[]): void {
    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      if (ev.type === 'HIT_ENEMY') {
        const isBig = ev.damage >= 28;
        this.spawnPopup(
          ev.x + (this.vfxRng() - 0.5) * 8,
          ev.y - 10,
          String(ev.damage),
          isBig ? PALETTE.lanternGlow : PALETTE.textCrisp,
        );
      } else if (ev.type === 'ENEMY_KILLED') {
        const colors = ENEMY_PARTICLE_COLORS[ev.kind];
        const count = ev.kind === 'genderuwo' ? 24 : ev.kind === 'pocong_merah' ? 14 : 6;
        for (let p = 0; p < count; p += 1) {
          const angle = this.vfxRng() * Math.PI * 2;
          const speed = 22 + this.vfxRng() * (ev.kind === 'genderuwo' ? 75 : 42);
          this.spawnParticle(
            ev.x,
            ev.y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            0.28 + this.vfxRng() * 0.25,
            ev.kind === 'genderuwo' ? 3 : 2,
            colors[p % colors.length],
          );
        }
        if (ev.kind === 'pocong_merah' || ev.kind === 'genderuwo') {
          this.triggerShake(2, 0.16);
        }
      } else if (ev.type === 'PLAYER_HURT') {
        this.triggerShake(2, 0.12);
        this.hurtFlashTimer = 0.14;
        this.spawnPopup(0, 0, `-${ev.damage}`, PALETTE.dangerRed);
      } else if (ev.type === 'BOSS_SPAWN') {
        this.kentonganShakeTimer = 0.9;
        this.triggerShake(2, 0.25);
      } else if (ev.type === 'BOSS_SLAM') {
        this.triggerShake(3, 0.2);
        this.slamRing = { x: ev.x, y: ev.y, timer: 0.24, maxRadius: ev.radius };
        for (let p = 0; p < 16; p += 1) {
          const angle = (p / 16) * Math.PI * 2;
          this.spawnParticle(
            ev.x + Math.cos(angle) * 14,
            ev.y + Math.sin(angle) * 14,
            Math.cos(angle) * 65,
            Math.sin(angle) * 65,
            0.35,
            2,
            p % 2 === 0 ? PALETTE.dangerRed : PALETTE.warmCream,
          );
        }
      } else if (ev.type === 'PICKUP_CHEST') {
        this.spawnPopup(ev.x, ev.y - 12, `+${ev.heal}`, PALETTE.hansipGreen);
        for (let p = 0; p < 14; p += 1) {
          const angle = (p / 14) * Math.PI * 2;
          this.spawnParticle(
            ev.x,
            ev.y,
            Math.cos(angle) * 48,
            Math.sin(angle) * 48,
            0.4,
            2,
            p % 2 === 0 ? PALETTE.lanternGlow : PALETTE.textCrisp,
          );
        }
      } else if (ev.type === 'LEVEL_UP') {
        for (let p = 0; p < 12; p += 1) {
          const angle = (p / 12) * Math.PI * 2;
          this.spawnParticle(
            POS_RONDA_CENTER.x,
            POS_RONDA_CENTER.y,
            Math.cos(angle) * 30,
            Math.sin(angle) * 30,
            0.35,
            2,
            PALETTE.lanternGlow,
          );
        }
      }
    }
  }

  render(snapshot: GameStateSnapshot, dt: number): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    this.clock += dt;

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.hurtFlashTimer > 0) this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
    if (this.kentonganShakeTimer > 0) {
      this.kentonganShakeTimer = Math.max(0, this.kentonganShakeTimer - dt);
    }
    if (this.slamRing) {
      this.slamRing.timer -= dt;
      if (this.slamRing.timer <= 0) this.slamRing = null;
    }

    // Update particles & popups when active or during title backdrop
    if (snapshot.status === 'PLAYING' || snapshot.status === 'CHAR_SELECT') {
      this.updateVfxPools(dt, snapshot.player.x, snapshot.player.y);
    }

    // Integer-snapped camera with idle scenic drift on CHAR_SELECT
    let targetCamX = snapshot.player.x - VIRTUAL_WIDTH / 2;
    let targetCamY = snapshot.player.y - VIRTUAL_HEIGHT / 2;
    if (snapshot.status === 'CHAR_SELECT') {
      targetCamX = POS_RONDA_CENTER.x + Math.sin(this.clock * 0.35) * 36 - VIRTUAL_WIDTH / 2;
      targetCamY = POS_RONDA_CENTER.y + Math.cos(this.clock * 0.25) * 18 - VIRTUAL_HEIGHT / 2;
    }

    const baseCamX = Math.max(0, Math.min(ARENA_WIDTH - VIRTUAL_WIDTH, targetCamX));
    const baseCamY = Math.max(0, Math.min(ARENA_HEIGHT - VIRTUAL_HEIGHT, targetCamY));

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      const mag = Math.ceil(this.shakeMagnitude);
      shakeX = Math.round((this.vfxRng() * 2 - 1) * mag);
      shakeY = Math.round((this.vfxRng() * 2 - 1) * mag);
    }

    const camX = Math.max(0, Math.min(ARENA_WIDTH - VIRTUAL_WIDTH, Math.round(baseCamX + shakeX)));
    const camY = Math.max(0, Math.min(ARENA_HEIGHT - VIRTUAL_HEIGHT, Math.round(baseCamY + shakeY)));

    // 1. Single-blit pre-baked Nusantara Night Kampung world slice
    ctx.drawImage(
      this.worldCanvas,
      camX,
      camY,
      VIRTUAL_WIDTH,
      VIRTUAL_HEIGHT,
      0,
      0,
      VIRTUAL_WIDTH,
      VIRTUAL_HEIGHT,
    );

    // 2. Ground-plane Aura Garam & Boss Telegraphs (underneath sprites)
    if (snapshot.status !== 'CHAR_SELECT') {
      this.drawAuraGaram(snapshot, camX, camY);
      this.drawBossTelegraphs(snapshot, camX, camY);
    }

    // 3. Y-Sorted Entities, Pos Ronda Landmark, 4 Obor Torches, Pickups, Enemies & Player
    this.drawQueue.length = 0;

    // Central Pos Ronda landmark
    this.drawQueue.push({
      sortY: POS_RONDA_BOX.maxY,
      draw: () => this.drawPosRonda(camX, camY),
    });

    // 4 Village Bamboo Obor Torches
    const torchFrame = Math.floor(this.clock * 6) % 2;
    const torchSprite = this.atlas.sprites.obor_torch.frames[torchFrame];
    for (let i = 0; i < OBOR_POSITIONS.length; i += 1) {
      const ob = OBOR_POSITIONS[i];
      if (ob.x < camX - 16 || ob.x > camX + VIRTUAL_WIDTH + 16) continue;
      if (ob.y < camY - 16 || ob.y > camY + VIRTUAL_HEIGHT + 16) continue;
      this.drawQueue.push({
        sortY: ob.y,
        draw: () => {
          const sx = Math.round(ob.x - camX);
          const sy = Math.round(ob.y - camY);
          drawPixelOvalShadow(ctx, sx, sy, 3, 1);
          ctx.drawImage(torchSprite as unknown as CanvasImageSource, sx - 4, sy - 11);
        },
      });
    }

    // Pickups (XP Gems & Peti Ronda)
    for (let i = 0; i < snapshot.pickups.length; i += 1) {
      const item = snapshot.pickups[i];
      const sx = Math.round(item.x - camX);
      const sy = Math.round(item.y - camY);
      if (sx < -16 || sx > VIRTUAL_WIDTH + 16 || sy < -16 || sy > VIRTUAL_HEIGHT + 16) continue;

      this.drawQueue.push({
        sortY: item.y,
        draw: () => {
          if (item.kind === 'PETI_RONDA') {
            const frameIdx = Math.floor(this.clock * 4) % 2;
            const sprite = this.atlas.sprites.peti_ronda.frames[frameIdx];
            drawPixelOvalShadow(ctx, sx, sy + 4, 6, 2);
            ctx.drawImage(sprite as unknown as CanvasImageSource, sx - 7, sy - 6);
          } else {
            const key: SpriteKey =
              item.xpValue >= 25 ? 'gem_gold' : item.xpValue >= 5 ? 'gem_blue' : 'gem_green';
            const glint = Math.floor(this.clock * 5 + item.id) % 4 === 0 ? 1 : 0;
            const bob = Math.round(Math.sin(this.clock * 5 + item.id) * 1);
            drawPixelOvalShadow(ctx, sx, sy + 3, 3, 1);
            ctx.drawImage(
              this.atlas.sprites[key].frames[glint] as unknown as CanvasImageSource,
              sx - 4,
              sy - 4 + bob,
            );
          }
        },
      });
    }

    // Enemies
    for (let i = 0; i < snapshot.enemies.length; i += 1) {
      const e = snapshot.enemies[i];
      const sx = Math.round(e.x - camX);
      const sy = Math.round(e.y - camY);
      if (sx < -36 || sx > VIRTUAL_WIDTH + 36 || sy < -36 || sy > VIRTUAL_HEIGHT + 36) continue;

      this.drawQueue.push({
        sortY: e.y + e.radius,
        draw: () => this.drawEnemy(e, sx, sy),
      });
    }

    // Player (visible during gameplay / pause / end states)
    if (snapshot.status !== 'CHAR_SELECT') {
      const p = snapshot.player;
      const sx = Math.round(p.x - camX);
      const sy = Math.round(p.y - camY);
      this.drawQueue.push({
        sortY: p.y + 6,
        draw: () => {
          const blinkHide = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 24) % 2 === 0;
          drawPixelOvalShadow(ctx, sx, sy + 6, 5, 2);
          if (blinkHide) return;
          const compiled = this.atlas.sprites[p.characterId];
          const frameIdx = p.isMoving ? Math.floor(p.animTimer * 8) % 2 : 0;
          const bob = !p.isMoving && Math.floor(p.animTimer * 2.5) % 2 === 1 ? -1 : 0;
          const img = p.facingX < 0 ? compiled.flipped[frameIdx] : compiled.frames[frameIdx];
          ctx.drawImage(img as unknown as CanvasImageSource, sx - 8, sy - 8 + bob);
        },
      });
    }

    this.drawQueue.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < this.drawQueue.length; i += 1) {
      this.drawQueue[i].draw();
    }

    // 4. Active Weapon Orbiters & Projectiles
    if (snapshot.status !== 'CHAR_SELECT') {
      this.drawPentunganOrbiters(snapshot, camX, camY);
      this.drawProjectiles(snapshot, camX, camY);
    }

    // 5. Pixel Burst Particles & Boss Slam Shockwave
    this.drawParticles(camX, camY);
    if (this.slamRing) {
      const progress = 1 - this.slamRing.timer / 0.24;
      const r = Math.max(6, Math.round(this.slamRing.maxRadius * progress));
      drawPixelCircleOutline(
        ctx,
        this.slamRing.x - camX,
        this.slamRing.y - camY,
        r,
        PALETTE.textCrisp,
      );
      drawPixelCircleOutline(
        ctx,
        this.slamRing.x - camX,
        this.slamRing.y - camY,
        Math.max(2, r - 2),
        PALETTE.dangerRed,
      );
    }

    // 6. Tropical Night Atmosphere (Kunang-Kunang Fireflies & Wave 3+ Spectral Mist)
    this.drawAtmosphere(snapshot, camX, camY);

    // 7. Quantized 3-Band Pixel Lantern Lighting & Corner Night Vignette
    this.drawLightingAndVignette(snapshot, camX, camY);

    // 8. 5x7 Pixel Bitmap Damage Popups (always sharp above lighting)
    this.drawPopups(camX, camY);
  }

  private bakeKampungWorld(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = ARENA_WIDTH;
    canvas.height = ARENA_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    ctx.imageSmoothingEnabled = false;

    const rng = createMulberry32(0x524f4e44);

    // Base Deep Grass fill
    ctx.fillStyle = PALETTE.deepGrass;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // 4 deterministic 16x16 grass variants (tufts, clovers, fallen leaves)
    for (let ty = 0; ty < ARENA_HEIGHT; ty += 16) {
      for (let tx = 0; tx < ARENA_WIDTH; tx += 16) {
        const variant = Math.floor(rng() * 4);
        if (variant === 0) {
          ctx.fillStyle = PALETTE.grassAccent;
          ctx.fillRect(tx + 3, ty + 5, 2, 1);
          ctx.fillRect(tx + 4, ty + 4, 1, 2);
          ctx.fillRect(tx + 11, ty + 12, 2, 1);
        } else if (variant === 1) {
          ctx.fillStyle = PALETTE.grassAccent;
          ctx.fillRect(tx + 7, ty + 3, 1, 3);
          ctx.fillRect(tx + 9, ty + 4, 1, 2);
          ctx.fillRect(tx + 2, ty + 11, 2, 2);
        } else if (variant === 2) {
          ctx.fillStyle = PALETTE.grassAccent;
          ctx.fillRect(tx + 5, ty + 9, 3, 1);
          if (rng() < 0.22) {
            ctx.fillStyle = PALETTE.woodBamboo;
            ctx.fillRect(tx + 10, ty + 6, 2, 1);
          }
        } else if (rng() < 0.16) {
          ctx.fillStyle = PALETTE.midnightInk;
          ctx.fillRect(tx + 6, ty + 8, 2, 1);
        }
      }
    }

    // Crossroads village dirt paths (horizontal & vertical through Pos Ronda)
    ctx.fillStyle = PALETTE.dirtPath;
    ctx.fillRect(24, POS_RONDA_CENTER.y - 22, ARENA_WIDTH - 48, 44);
    ctx.fillRect(POS_RONDA_CENTER.x - 24, 24, 48, ARENA_HEIGHT - 48);

    // Beaten-earth plaza around Pos Ronda
    const plazaR = 84;
    for (let py = -plazaR; py <= plazaR; py += 2) {
      for (let px = -plazaR; px <= plazaR; px += 2) {
        const d = Math.hypot(px, py);
        if (d <= plazaR - 6 || (d <= plazaR && ((px + py) & 2) === 0)) {
          ctx.fillStyle = PALETTE.dirtPath;
          ctx.fillRect(POS_RONDA_CENTER.x + px, POS_RONDA_CENTER.y + py, 2, 2);
        }
      }
    }

    // Dithered path edge pebbles & stepping stones
    for (let i = 0; i < 420; i += 1) {
      const horiz = rng() < 0.5;
      const sx = horiz
        ? 30 + Math.floor(rng() * (ARENA_WIDTH - 60))
        : POS_RONDA_CENTER.x - 22 + Math.floor(rng() * 44);
      const sy = horiz
        ? POS_RONDA_CENTER.y - 20 + Math.floor(rng() * 40)
        : 30 + Math.floor(rng() * (ARENA_HEIGHT - 60));
      ctx.fillStyle = rng() < 0.65 ? PALETTE.midnightInk : PALETTE.woodBamboo;
      ctx.fillRect(sx, sy, 2, 1);
    }

    // Stepping stones around Pos Ronda entrance
    const stones = [
      [794, 632],
      [804, 636],
      [790, 646],
      [808, 650],
    ];
    for (const [sx, sy] of stones) {
      ctx.fillStyle = PALETTE.midnightInk;
      ctx.fillRect(sx - 1, sy - 1, 8, 5);
      ctx.fillStyle = PALETTE.woodBamboo;
      ctx.fillRect(sx, sy, 6, 3);
      ctx.fillStyle = PALETTE.warmCream;
      ctx.fillRect(sx + 1, sy, 2, 1);
    }

    // Perimeter dark tropical canopy silhouette + woven bamboo fence
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(0, 0, ARENA_WIDTH, 14);
    ctx.fillRect(0, ARENA_HEIGHT - 14, ARENA_WIDTH, 14);
    ctx.fillRect(0, 0, 14, ARENA_HEIGHT);
    ctx.fillRect(ARENA_WIDTH - 14, 0, 14, ARENA_HEIGHT);

    // Top & bottom woven bamboo fence rails
    for (let x = 12; x < ARENA_WIDTH - 12; x += 16) {
      for (const y of [10, ARENA_HEIGHT - 16]) {
        ctx.fillStyle = PALETTE.midnightInk;
        ctx.fillRect(x, y, 16, 7);
        ctx.fillStyle = PALETTE.woodBamboo;
        ctx.fillRect(x, y + 1, 16, 2);
        ctx.fillRect(x, y + 4, 16, 2);
        ctx.fillRect(x + 2, y, 3, 7);
        ctx.fillStyle = PALETTE.warmCream;
        ctx.fillRect(x + 3, y + 1, 1, 1);
      }
    }

    // Left & right woven bamboo fence rails
    for (let y = 12; y < ARENA_HEIGHT - 12; y += 16) {
      for (const x of [10, ARENA_WIDTH - 16]) {
        ctx.fillStyle = PALETTE.midnightInk;
        ctx.fillRect(x, y, 7, 16);
        ctx.fillStyle = PALETTE.woodBamboo;
        ctx.fillRect(x + 1, y, 2, 16);
        ctx.fillRect(x + 4, y, 2, 16);
        ctx.fillRect(x, y + 3, 7, 3);
        ctx.fillStyle = PALETTE.warmCream;
        ctx.fillRect(x + 1, y + 4, 1, 1);
      }
    }

    return canvas;
  }

  private drawPosRonda(camX: number, camY: number): void {
    const ctx = this.ctx;
    const x = Math.round(POS_RONDA_BOX.minX - camX);
    const y = Math.round(POS_RONDA_BOX.minY - camY);
    const w = POS_RONDA_BOX.maxX - POS_RONDA_BOX.minX; // 48
    const h = POS_RONDA_BOX.maxY - POS_RONDA_BOX.minY; // 40

    // Ground drop shadow
    ctx.fillStyle = 'rgba(13, 16, 33, 0.55)';
    ctx.fillRect(x - 2, y + h - 3, w + 4, 6);

    // Raised wooden balai/dipan floor
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x + 2, y + 22, w - 4, 18);
    ctx.fillStyle = PALETTE.dirtPath;
    ctx.fillRect(x + 4, y + 24, w - 8, 14);
    ctx.fillStyle = PALETTE.woodBamboo;
    for (let px = x + 4; px < x + w - 4; px += 4) {
      ctx.fillRect(px, y + 24, 3, 12);
    }

    // 4 Bamboo pillars
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x + 3, y + 12, 4, 27);
    ctx.fillRect(x + w - 7, y + 12, 4, 27);
    ctx.fillStyle = PALETTE.woodBamboo;
    ctx.fillRect(x + 4, y + 13, 2, 25);
    ctx.fillRect(x + w - 6, y + 13, 2, 25);

    // Hanging Kentongan Bambu (shakes on BOSS_SPAWN)
    const kentShake =
      this.kentonganShakeTimer > 0 ? Math.round(Math.sin(this.clock * 55) * 2) : 0;
    const kx = x + w - 12 + kentShake;
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(kx, y + 15, 5, 11);
    ctx.fillStyle = PALETTE.jamuGold;
    ctx.fillRect(kx + 1, y + 16, 3, 9);
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(kx + 2, y + 18, 1, 5);

    // Hanging glowing Petromaks lantern under roof
    const lx = x + Math.floor(w / 2) - 2;
    const ly = y + 16;
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(lx, ly, 5, 6);
    ctx.fillStyle = PALETTE.lanternGlow;
    ctx.fillRect(lx + 1, ly + 1, 3, 4);
    ctx.fillStyle = PALETTE.textCrisp;
    ctx.fillRect(lx + 2, ly + 2, 1, 2);

    // Pitched Joglo wooden tile roof
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x - 2, y + 6, w + 4, 11);
    ctx.fillRect(x + 4, y + 2, w - 8, 6);
    ctx.fillRect(x + 12, y - 1, w - 24, 4);

    ctx.fillStyle = PALETTE.dirtPath;
    ctx.fillRect(x, y + 7, w, 8);
    ctx.fillRect(x + 6, y + 3, w - 12, 5);
    ctx.fillStyle = PALETTE.woodBamboo;
    for (let rx = x + 2; rx < x + w - 2; rx += 6) {
      ctx.fillRect(rx, y + 8, 4, 6);
    }
    ctx.fillStyle = PALETTE.jamuGold;
    ctx.fillRect(x + 14, y, w - 28, 2);
  }

  private drawEnemy(e: EnemyEntity, sx: number, sy: number): void {
    const ctx = this.ctx;
    const compiled = this.atlas.sprites[e.kind];
    const halfW = Math.floor(compiled.width / 2);
    const halfH = Math.floor(compiled.height / 2);

    const shadowRx = e.kind === 'genderuwo' ? 12 : e.kind === 'pocong_merah' ? 7 : 5;
    drawPixelOvalShadow(ctx, sx, sy + halfH - 1, shadowRx, e.kind === 'genderuwo' ? 3 : 2);

    let frameIdx: 0 | 1 = Math.floor(this.clock * 6 + e.id) % 2 === 0 ? 0 : 1;
    let yOffset = 0;

    if (e.kind === 'pocong' || e.kind === 'pocong_merah') {
      frameIdx = e.isDashing ? 1 : 0;
      yOffset = e.isDashing ? -3 : 1;
    } else if (e.kind === 'kuntilanak') {
      yOffset = Math.round(Math.sin(this.clock * 4 + e.id) * 2) - 2;
    }

    if (e.kind === 'pocong_merah') {
      const pulse = 10 + (Math.floor(this.clock * 6) % 2);
      drawPixelCircleOutline(ctx, sx, sy, pulse, 'rgba(230, 57, 70, 0.55)', 2);
    }

    const isFlash = e.hitFlashTimer > 0;
    const flip = e.facingX < 0;
    const surface = isFlash
      ? flip
        ? compiled.flashFlipped[frameIdx]
        : compiled.flash[frameIdx]
      : flip
        ? compiled.flipped[frameIdx]
        : compiled.frames[frameIdx];

    ctx.drawImage(surface as unknown as CanvasImageSource, sx - halfW, sy - halfH + yOffset);

    // Overhead [!] alert icon when Boss telegraphs an attack
    if (
      e.bossState &&
      (e.bossState.phase === 'CHARGE_TELEGRAPH' || e.bossState.phase === 'SLAM_TELEGRAPH')
    ) {
      if (Math.floor(this.clock * 14) % 2 === 0) {
        drawPixelBitmapText(ctx, '!', sx, sy - halfH - 10, PALETTE.lanternGlow);
      }
    }
  }

  private drawAuraGaram(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const auraLv = snapshot.player.weapons.aura_garam ?? 0;
    if (auraLv <= 0) return;

    const ctx = this.ctx;
    const spec = WEAPONS.aura_garam.levels[auraLv - 1];
    const px = Math.round(snapshot.player.x - camX);
    const py = Math.round(snapshot.player.y - camY);
    const pulsing = snapshot.player.auraPulseTimer > 0;

    ctx.fillStyle = pulsing ? 'rgba(92, 225, 230, 0.22)' : 'rgba(92, 225, 230, 0.09)';
    const r = spec.radius;
    const half = Math.round(r * 0.72);
    ctx.fillRect(px - r, py - half, r * 2, half * 2);
    ctx.fillRect(px - half, py - r, half * 2, r * 2);

    drawPixelCircleOutline(
      ctx,
      px,
      py,
      r,
      pulsing ? PALETTE.ghostWhite : PALETTE.spiritCyan,
      pulsing ? 1 : 2,
    );
    drawPixelCircleOutline(ctx, px, py, Math.max(8, r - 4), 'rgba(92, 225, 230, 0.45)', 3);

    // 8 Orbiting pixel salt/herb specks
    ctx.fillStyle = PALETTE.ghostWhite;
    for (let i = 0; i < 8; i += 1) {
      const ang = this.clock * 1.9 + (i * Math.PI * 2) / 8;
      const gx = Math.round(px + Math.cos(ang) * (r - 2));
      const gy = Math.round(py + Math.sin(ang) * (r - 2));
      ctx.fillRect(gx, gy, i % 2 === 0 ? 2 : 1, 1);
    }
  }

  private drawPentunganOrbiters(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const positions = getPentunganPositions(snapshot.player);
    if (positions.length === 0) return;

    const ctx = this.ctx;
    const club = this.atlas.sprites.pentungan_club.frames[0];
    const spec = WEAPONS.pentungan.levels[(snapshot.player.weapons.pentungan ?? 1) - 1];

    for (let i = 0; i < positions.length; i += 1) {
      const pos = positions[i];
      // 3-dot golden motion afterimage trail
      for (let t = 1; t <= 3; t += 1) {
        const trailAngle = pos.angle - t * 0.22;
        const tx = Math.round(snapshot.player.x + Math.cos(trailAngle) * spec.radius - camX);
        const ty = Math.round(snapshot.player.y + Math.sin(trailAngle) * spec.radius - camY);
        ctx.fillStyle = `rgba(255, 209, 102, ${0.42 - t * 0.1})`;
        ctx.fillRect(tx - 1, ty - 1, 3 - Math.floor(t / 2), 3 - Math.floor(t / 2));
      }

      const sx = Math.round(pos.x - camX);
      const sy = Math.round(pos.y - camY);
      ctx.drawImage(club as unknown as CanvasImageSource, sx - 5, sy - 5);
    }
  }

  private drawProjectiles(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < snapshot.projectiles.length; i += 1) {
      const p = snapshot.projectiles[i];
      const sx = Math.round(p.x - camX);
      const sy = Math.round(p.y - camY);
      if (sx < -16 || sx > VIRTUAL_WIDTH + 16 || sy < -16 || sy > VIRTUAL_HEIGHT + 16) continue;

      if (p.kind === 'sandal') {
        const step = Math.floor(Math.abs(p.angle) / (Math.PI / 2)) % 4;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate((step * Math.PI) / 2);
        ctx.drawImage(
          this.atlas.sprites.sandal_proj.frames[0] as unknown as CanvasImageSource,
          -4,
          -4,
        );
        ctx.restore();
      } else if (p.kind === 'ketapel') {
        const tx = Math.round(sx - Math.cos(p.angle) * 5);
        const ty = Math.round(sy - Math.sin(p.angle) * 5);
        ctx.fillStyle = PALETTE.lanternGlow;
        ctx.fillRect(Math.min(sx, tx), Math.min(sy, ty), Math.abs(sx - tx) + 2, Math.abs(sy - ty) + 2);
        const frame = Math.floor(this.clock * 18) % 2;
        ctx.drawImage(
          this.atlas.sprites.ketapel_proj.frames[frame] as unknown as CanvasImageSource,
          sx - 3,
          sy - 3,
        );
      } else {
        const frame = Math.floor(this.clock * 10) % 2;
        ctx.drawImage(
          this.atlas.sprites.spirit_orb.frames[frame] as unknown as CanvasImageSource,
          sx - 4,
          sy - 4,
        );
      }
    }
  }

  private drawBossTelegraphs(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < snapshot.enemies.length; i += 1) {
      const boss = snapshot.enemies[i];
      if (boss.kind !== 'genderuwo' || !boss.bossState) continue;
      const bs = boss.bossState;

      if (bs.phase === 'CHARGE_TELEGRAPH') {
        const blink = Math.floor(this.clock * 16) % 2 === 0;
        const bx = Math.round(boss.x - camX);
        const by = Math.round(boss.y - camY);
        const tx = Math.round(bs.targetX - camX);
        const ty = Math.round(bs.targetY - camY);

        ctx.save();
        ctx.strokeStyle = blink ? PALETTE.dangerRed : PALETTE.lanternGlow;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.fillStyle = 'rgba(230, 57, 70, 0.22)';
        ctx.fillRect(tx - 6, ty - 6, 12, 12);
        ctx.restore();
      } else if (bs.phase === 'SLAM_TELEGRAPH') {
        const bx = Math.round(boss.x - camX);
        const by = Math.round(boss.y - camY);
        const progress = Math.min(1, Math.max(0, 1 - boss.aiTimer / bs.phaseDuration));
        const innerR = Math.max(4, Math.round(52 * progress));

        ctx.fillStyle = 'rgba(230, 57, 70, 0.16)';
        const half = Math.round(innerR * 0.72);
        ctx.fillRect(bx - innerR, by - half, innerR * 2, half * 2);
        ctx.fillRect(bx - half, by - innerR, half * 2, innerR * 2);

        drawPixelCircleOutline(ctx, bx, by, 52, PALETTE.dangerRed, 2);
        drawPixelCircleOutline(ctx, bx, by, innerR, PALETTE.lanternGlow, 1);
      }
    }
  }

  private drawAtmosphere(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const ctx = this.ctx;

    // 18 drifting Nusantara Kunang-Kunang fireflies
    for (let i = 0; i < this.fireflies.length; i += 1) {
      const f = this.fireflies[i];
      const wx = f.baseX + Math.sin(this.clock * f.speed + f.phase) * f.ampX;
      const wy = f.baseY + Math.cos(this.clock * f.speed * 0.8 + f.phase) * f.ampY;
      const sx = Math.round(wx - camX);
      const sy = Math.round(wy - camY);
      if (sx < 0 || sx >= VIRTUAL_WIDTH || sy < 0 || sy >= VIRTUAL_HEIGHT) continue;

      const glow = Math.sin(this.clock * 4 + f.phase);
      if (glow > -0.2) {
        ctx.fillStyle = glow > 0.5 ? PALETTE.lanternGlow : PALETTE.hansipGreen;
        ctx.fillRect(sx, sy, glow > 0.65 ? 2 : 1, 1);
      }
    }

    // Wave 3+ (Angin Malam Jumat) subtle spectral night mist bands
    if (snapshot.wave.currentPhaseIndex >= 2) {
      ctx.fillStyle =
        snapshot.wave.currentPhaseIndex >= 4
          ? 'rgba(230, 57, 70, 0.05)'
          : 'rgba(92, 225, 230, 0.05)';
      for (let b = 0; b < 3; b += 1) {
        const y = 26 + b * 54;
        const offset = Math.round((this.clock * (12 + b * 4)) % VIRTUAL_WIDTH);
        ctx.fillRect(-offset, y, VIRTUAL_WIDTH, 10);
        ctx.fillRect(VIRTUAL_WIDTH - offset, y, VIRTUAL_WIDTH, 10);
      }
    }
  }

  private drawLightingAndVignette(
    snapshot: GameStateSnapshot,
    camX: number,
    camY: number,
  ): void {
    const ctx = this.ctx;
    const flicker = Math.floor(this.clock * 5.5) % 2 === 0 ? 2 : 0;

    // Warm Pos Ronda lantern glow
    drawBandedLanternGlow(
      ctx,
      POS_RONDA_CENTER.x - camX,
      POS_RONDA_CENTER.y - camY,
      78 + flicker,
    );

    // 4 Village obor torch glows
    for (let i = 0; i < OBOR_POSITIONS.length; i += 1) {
      const ob = OBOR_POSITIONS[i];
      const sx = ob.x - camX;
      const sy = ob.y - camY - 6;
      if (sx < -40 || sx > VIRTUAL_WIDTH + 40 || sy < -40 || sy > VIRTUAL_HEIGHT + 40) continue;
      drawBandedLanternGlow(ctx, sx, sy, 34 + (i % 2 === 0 ? flicker : 2 - flicker));
    }

    // Player personal ronda lantern glow
    if (snapshot.status !== 'CHAR_SELECT') {
      drawBandedLanternGlow(ctx, snapshot.player.x - camX, snapshot.player.y - camY, 48);
    }

    // Crisp dark night edge vignette (keeps center crystal clear)
    ctx.fillStyle = 'rgba(13, 16, 33, 0.35)';
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, 8);
    ctx.fillRect(0, VIRTUAL_HEIGHT - 8, VIRTUAL_WIDTH, 8);
    ctx.fillRect(0, 8, 8, VIRTUAL_HEIGHT - 16);
    ctx.fillRect(VIRTUAL_WIDTH - 8, 8, 8, VIRTUAL_HEIGHT - 16);

    // Red hurt border flash
    if (this.hurtFlashTimer > 0) {
      ctx.fillStyle = 'rgba(230, 57, 70, 0.45)';
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, 4);
      ctx.fillRect(0, VIRTUAL_HEIGHT - 4, VIRTUAL_WIDTH, 4);
      ctx.fillRect(0, 4, 4, VIRTUAL_HEIGHT - 8);
      ctx.fillRect(VIRTUAL_WIDTH - 4, 4, 4, VIRTUAL_HEIGHT - 8);
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    maxLife: number,
    size: number,
    color: string,
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.size = size;
    slot.color = color;
  }

  private spawnPopup(x: number, y: number, text: string, color: string): void {
    const slot = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % MAX_POPUPS;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vy = -24;
    slot.life = 0.45;
    slot.maxLife = 0.45;
    slot.text = text;
    slot.color = color;
  }

  private triggerShake(magnitude: number, duration: number): void {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private updateVfxPools(dt: number, playerX: number, playerY: number): void {
    for (let i = 0; i < this.particles.length; i += 1) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.max(0, 1 - 4 * dt);
      pt.vy *= Math.max(0, 1 - 4 * dt);
    }

    for (let i = 0; i < this.popups.length; i += 1) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      if (pop.x === 0 && pop.y === 0) {
        pop.x = playerX;
        pop.y = playerY - 12;
      }
      pop.life -= dt;
      if (pop.life <= 0) {
        pop.active = false;
        continue;
      }
      pop.y += pop.vy * dt;
    }
  }

  private drawParticles(camX: number, camY: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < this.particles.length; i += 1) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      const sx = Math.round(pt.x - camX);
      const sy = Math.round(pt.y - camY);
      if (sx < -4 || sx > VIRTUAL_WIDTH + 4 || sy < -4 || sy > VIRTUAL_HEIGHT + 4) continue;
      ctx.fillStyle = pt.color;
      ctx.fillRect(sx, sy, pt.size, pt.size);
    }
  }

  private drawPopups(camX: number, camY: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < this.popups.length; i += 1) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      const sx = Math.round(pop.x - camX);
      const sy = Math.round(pop.y - camY);
      if (sx < -20 || sx > VIRTUAL_WIDTH + 20 || sy < -10 || sy > VIRTUAL_HEIGHT + 10) continue;
      ctx.globalAlpha = Math.min(1, pop.life / 0.18);
      drawPixelBitmapText(ctx, pop.text, sx, sy, pop.color);
      ctx.globalAlpha = 1;
    }
  }
}
```

- [ ] **Step 2: Verify typecheck and all unit tests pass**

Run: `npx tsc --noEmit` and `npm run test`
Expected: 0 TypeScript errors; all unit tests PASS.

- [ ] **Step 3: Commit**

```bash
git add src/render/canvasRenderer.ts
git commit -m "feat: add 320x180 pixel CanvasRenderer with pre-baked kampung, Y-sort, VFX and lantern lighting"
```

---

### Task 9: Procedural 8-Bit Web Audio Chiptune & Kentongan Synth Engine

**Files:**
- Create: `src/audio/chiptuneEngine.ts`
- Test: `src/__tests__/chiptuneEngine.test.ts`

**Interfaces:**
- Consumes: `GameEvent` from `src/core/types.ts`
- Produces:
  - `AudioContextLike` (injectable minimal Web Audio interface for pure Node Vitest testing)
  - `ChiptuneEngine`:
    - `constructor(options?: { muted?: boolean; createContext?: () => AudioContextLike | null; now?: () => number })`
    - `unlock(): void`
    - `setMuted(muted: boolean): void`
    - `isMuted(): boolean`
    - `handleEvents(events: readonly GameEvent[]): void`

- [ ] **Step 1: Write the failing test `src/__tests__/chiptuneEngine.test.ts`**

Create `src/__tests__/chiptuneEngine.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { type AudioContextLike, ChiptuneEngine } from '../audio/chiptuneEngine';

interface FakeOscRecord {
  type: OscillatorType;
  startFreqs: number[];
  startedAt: number[];
}

function createFakeAudioContext(): {
  ctx: AudioContextLike;
  oscillators: FakeOscRecord[];
  masterGains: number[];
  noiseBuffersStarted: number;
} {
  const oscillators: FakeOscRecord[] = [];
  const masterGains: number[] = [];
  let noiseBuffersStarted = 0;

  const ctx: AudioContextLike = {
    state: 'running',
    currentTime: 10,
    sampleRate: 44100,
    destination: {},
    resume: () => Promise.resolve(),
    createGain: () => {
      const param = {
        value: 1,
        setValueAtTime(v: number) {
          this.value = v;
          masterGains.push(v);
        },
        linearRampToValueAtTime() {},
        exponentialRampToValueAtTime() {},
      };
      return { gain: param, connect() {} };
    },
    createOscillator: () => {
      const rec: FakeOscRecord = { type: 'sine', startFreqs: [], startedAt: [] };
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
          exponentialRampToValueAtTime() {},
        },
        connect() {},
        start(t = 0) {
          rec.startedAt.push(t);
        },
        stop() {},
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
    masterGains,
    get noiseBuffersStarted() {
      return noiseBuffersStarted;
    },
  };
}

describe('ChiptuneEngine', () => {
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

  it('escalates PICKUP_XP streak pitch from 520Hz up to 1040Hz and resets after 500ms idle', () => {
    let clockMs = 2000;
    const fake = createFakeAudioContext();
    const audio = new ChiptuneEngine({
      createContext: () => fake.ctx,
      now: () => clockMs,
    });
    audio.unlock();

    audio.handleEvents([{ type: 'PICKUP_XP', value: 2 }]);
    clockMs += 60;
    audio.handleEvents([{ type: 'PICKUP_XP', value: 2 }]);
    clockMs += 600;
    audio.handleEvents([{ type: 'PICKUP_XP', value: 2 }]);

    expect(fake.oscillators[0].startFreqs[0]).toBe(520);
    expect(fake.oscillators[1].startFreqs[0]).toBeGreaterThan(520);
    expect(fake.oscillators[2].startFreqs[0]).toBe(520);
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
    expect(fake.oscillators.every((o) => o.type === 'triangle' && o.startFreqs[0] === 420)).toBe(
      true,
    );

    audio.setMuted(true);
    expect(audio.isMuted()).toBe(true);
    audio.handleEvents([{ type: 'LEVEL_UP', newLevel: 2 }]);
    expect(fake.oscillators).toHaveLength(3);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/chiptuneEngine.test.ts`
Expected: FAIL because `../audio/chiptuneEngine` does not exist yet.

- [ ] **Step 3: Implement `src/audio/chiptuneEngine.ts`**

Create `src/audio/chiptuneEngine.ts`:
```ts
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
  private lastXpMs = 0;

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
        this.playNotes('triangle', [329.63, 293.66, 261.63], t0, 0.18, 0.4);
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/__tests__/chiptuneEngine.test.ts`
Expected: PASS (3/3 tests green).

- [ ] **Step 5: Commit**

```bash
git add src/audio/chiptuneEngine.ts src/__tests__/chiptuneEngine.test.ts
git commit -m "feat: add procedural 8-bit Web Audio ChiptuneEngine with kentongan and throttle"
```

---

### Task 10: Input Controller (Keyboard + Mobile Floating Virtual Joystick), 16-Bit Retro RPG HUD/Modals, `main.ts` Bootstrap & Full QA Verification

**Files:**
- Create: `src/ui/inputController.ts`
- Create: `src/ui/hudController.ts`
- Create: `src/main.ts`

**Interfaces:**
- Consumes:
  - `CHARACTERS`, `CHARACTER_ORDER`, `PASSIVES`, `PASSIVE_ORDER`, `WEAPONS`, `WEAPON_ORDER` from `src/core/config.ts`
  - `GameEngine` from `src/core/gameEngine.ts`
  - `CharacterId`, `GameEvent`, `GameStateSnapshot`, `GameStatus`, `InputState` from `src/core/types.ts`
  - `compileAllSprites`, `SpriteAtlas` from `src/render/spriteCompiler.ts`
  - `CanvasRenderer` from `src/render/canvasRenderer.ts`
  - `ChiptuneEngine` from `src/audio/chiptuneEngine.ts`
- Produces:
  - `InputController` (`setGameStatus`, `getMoveInput`, `destroy`)
  - `HudController` (`ingestEvents`, `update`)
  - Full playable `Ronda Malam!` browser entry point `src/main.ts`

- [ ] **Step 1: Implement `src/ui/inputController.ts`**

Create `src/ui/inputController.ts`:
```ts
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

    if (code === 'KeyM') {
      this.callbacks.onToggleMute();
      return;
    }

    if (this.status === 'CHAR_SELECT') {
      if (code === 'ArrowLeft' || code === 'KeyA') this.callbacks.onCycleCharacter(-1);
      else if (code === 'ArrowRight' || code === 'KeyD') this.callbacks.onCycleCharacter(1);
      else if (code === 'Space' || code === 'Enter') this.callbacks.onStartOrRestart();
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
```

- [ ] **Step 2: Implement `src/ui/hudController.ts`**

Create `src/ui/hudController.ts`:
```ts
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

export class HudController {
  private readonly root: HTMLElement;
  private readonly atlas: SpriteAtlas;
  private readonly actions: HudActions;

  private renderedStatus: GameStatus | null = null;
  private renderedCharSelection: CharacterId | null = null;
  private renderedMute: boolean | null = null;
  private renderedInventorySig = '';
  private previewAnimClock = 0;
  private previewCanvases = new Map<CharacterId, HTMLCanvasElement>();
  private waveToastText = '';
  private waveToastTimer = 0;

  // Live HUD node refs (updated without innerHTML thrashing during PLAYING)
  private xpFillEl: HTMLElement | null = null;
  private xpLabelEl: HTMLElement | null = null;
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
    if (this.waveToastTimer > 0) {
      this.waveToastTimer = Math.max(0, this.waveToastTimer - dt);
    }

    const needsScreenRebuild =
      snapshot.status !== this.renderedStatus ||
      (snapshot.status === 'CHAR_SELECT' &&
        (snapshot.selectedCharacter !== this.renderedCharSelection ||
          snapshot.save.muted !== this.renderedMute));

    if (needsScreenRebuild) {
      this.renderedStatus = snapshot.status;
      this.renderedCharSelection = snapshot.selectedCharacter;
      this.renderedMute = snapshot.save.muted;
      this.renderedInventorySig = '';
      this.buildScreen(snapshot);
    }

    if (snapshot.status === 'CHAR_SELECT') {
      this.animateCharacterPreviews();
    } else if (snapshot.status === 'PLAYING') {
      this.patchPlayingHud(snapshot);
    }
  }

  private buildScreen(snapshot: GameStateSnapshot): void {
    this.previewCanvases.clear();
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
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `char-card${snapshot.selectedCharacter === charId ? ' selected' : ''}`;
      card.dataset.char = charId;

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

    actionsRow.appendChild(startBtn);
    actionsRow.appendChild(muteBtn);
    panel.appendChild(actionsRow);

    overlay.appendChild(panel);
    this.root.appendChild(overlay);
    this.animateCharacterPreviews();
  }

  private animateCharacterPreviews(): void {
    const frameIdx = Math.floor(this.previewAnimClock * 3.5) % 2;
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

    // Right: Kills + Pause + Mute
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
    if (this.xpFillEl) {
      this.xpFillEl.style.width = `${xpPct}%`;
      this.xpFillEl.classList.toggle('near-full', xpPct >= 85);
    }
    if (this.xpLabelEl) {
      this.xpLabelEl.textContent = `LV ${p.level}`;
    }

    const hpPct = Math.max(0, Math.min(100, Math.round((p.hp / Math.max(1, p.maxHp)) * 100)));
    if (this.hpFillEl) this.hpFillEl.style.width = `${hpPct}%`;
    if (this.hpLagEl) this.hpLagEl.style.width = `${hpPct}%`;
    if (this.hpTextEl) this.hpTextEl.textContent = `HP ${Math.ceil(p.hp)}/${p.maxHp}`;

    if (this.clockEl) {
      const overtime = snapshot.elapsedSeconds >= 300;
      this.clockEl.textContent = overtime
        ? `OT ${formatClock(snapshot.elapsedSeconds)}`
        : formatClock(snapshot.elapsedSeconds);
      this.clockEl.classList.toggle('overtime', overtime);
    }

    if (this.toastEl) {
      if (this.waveToastTimer > 0 && this.waveToastText) {
        this.toastEl.textContent = this.waveToastText;
        this.toastEl.classList.remove('hidden');
      } else {
        this.toastEl.classList.add('hidden');
      }
    }

    if (this.killEl) {
      this.killEl.textContent = `KILL: ${snapshot.kills}`;
    }

    if (this.muteBtnEl) {
      this.muteBtnEl.textContent = snapshot.save.muted ? 'X' : '♪';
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
        this.bossWrapEl.classList.remove('hidden');
        const pct = Math.max(0, Math.round((boss.hp / boss.maxHp) * 100));
        this.bossFillEl.style.width = `${pct}%`;
        this.bossHpTextEl.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
      } else {
        this.bossWrapEl.classList.add('hidden');
      }
    }
  }

  private renderLevelUpModal(snapshot: GameStateSnapshot): void {
    const overlay = document.createElement('div');
    overlay.className = 'screen-overlay';

    const panel = document.createElement('section');
    panel.className = 'rpg-panel levelup-panel';
    panel.innerHTML = `
      <h2 class="modal-title">NAIK LEVEL! (LV ${snapshot.player.level})</h2>
      <p class="modal-sub">Pilih 1 Upgrade — Klik Kartu atau Tekan [1] / [2] / [3]</p>
    `;

    const grid = document.createElement('div');
    grid.className = 'upgrade-grid';

    snapshot.pendingChoices.forEach((choice, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'upgrade-card';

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

      card.addEventListener('click', () => {
        this.actions.onUserGesture();
        this.actions.onSelectUpgrade(idx);
      });
      grid.appendChild(card);
    });

    panel.appendChild(grid);
    overlay.appendChild(panel);
    this.root.appendChild(overlay);
  }

  private renderPauseModal(snapshot: GameStateSnapshot): void {
    const overlay = document.createElement('div');
    overlay.className = 'screen-overlay';

    const panel = document.createElement('section');
    panel.className = 'rpg-panel summary-panel';
    panel.innerHTML = `
      <h2 class="modal-title">JEDA RONDA</h2>
      <p class="modal-sub">${CHARACTERS[snapshot.player.characterId].name} · LV ${snapshot.player.level} · ${formatClock(snapshot.elapsedSeconds)}</p>
    `;

    panel.appendChild(this.buildSummaryChips(snapshot));

    const buttons = document.createElement('div');
    buttons.className = 'modal-buttons';

    const resumeBtn = document.createElement('button');
    resumeBtn.type = 'button';
    resumeBtn.className = 'pixel-btn primary';
    resumeBtn.textContent = 'LANJUTKAN (P)';
    resumeBtn.addEventListener('click', () => this.actions.onResume());

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'pixel-btn';
    muteBtn.textContent = snapshot.save.muted ? 'SUARA: MATI' : 'SUARA: NYALA';
    muteBtn.addEventListener('click', () => {
      this.actions.onToggleMute();
      this.renderedStatus = null;
    });

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'pixel-btn danger';
    menuBtn.textContent = 'PILIH WARGA';
    menuBtn.addEventListener('click', () => this.actions.onQuitToMenu());

    buttons.appendChild(resumeBtn);
    buttons.appendChild(muteBtn);
    buttons.appendChild(menuBtn);
    panel.appendChild(buttons);

    overlay.appendChild(panel);
    this.root.appendChild(overlay);
  }

  private renderEndModal(snapshot: GameStateSnapshot, won: boolean): void {
    const overlay = document.createElement('div');
    overlay.className = 'screen-overlay';

    const panel = document.createElement('section');
    panel.className = 'rpg-panel summary-panel';

    const title = won ? 'KAMPUNG AMAN! GENDERUWO KABUR!' : 'POS RONDA JEBOL!';
    const sub = won
      ? `${CHARACTERS[snapshot.player.characterId].name} sukses menjaga kampung sampai fajar!`
      : `Hantu terlalu ramai — perkuat build & coba jaga pos lagi!`;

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
          <span class="stat-tile-value">LV ${snapshot.player.level} · WIN ${snapshot.save.totalWins}</span>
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
```

- [ ] **Step 3: Implement `src/main.ts` bootstrap, clamped RAF loop & `visibilitychange` auto-pause**

Create `src/main.ts`:
```ts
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

  const dispatchEvents = (events: readonly GameEvent[]): void => {
    if (events.length === 0) return;
    renderer.ingestEvents(events);
    audio.handleEvents(events);
    hud.ingestEvents(events);
  };

  const startCurrentRun = (): void => {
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
      engine.pause();
    }
  });

  let lastTime = performance.now();

  const frame = (now: number): void => {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    const beforeStatus = engine.getSnapshot().status;
    input.setGameStatus(beforeStatus);

    const events = engine.update(dt, input.getMoveInput());
    dispatchEvents(events);

    const snapshot = engine.getSnapshot();
    input.setGameStatus(snapshot.status);
    renderer.render(snapshot, dt);
    hud.update(snapshot, dt);

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrap();
```

- [ ] **Step 4: Run Full Automated Verification Suite (`vitest`, `tsc`, `vite build`)**

Run:
```bash
npm run test
npx tsc --noEmit
npm run build
```
Expected:
- `npm run test`: ALL 8 Vitest suites (`config`, `spatialHash`, `saveStore`, `upgradeSystem`, `waveDirector`, `gameEngine`, `spriteCompiler`, `chiptuneEngine`) PASS 100% including 600-tick horde benchmark `< 4ms/tick`.
- `npx tsc --noEmit`: 0 errors.
- `npm run build`: clean production bundle in `dist/` with 0 warnings/errors.

- [ ] **Step 5: Live Browser QA Verification (`1280×720` Desktop & `390×844` Mobile)**

Start `npm run dev` and verify every item in `docs/05-QA-AND-EDGE-CASES.md`:
1. **Pixel Crispness (`1280×720` & `390×844`):** `320×180` virtual canvas upscales cleanly with nearest-neighbor crisp pixels, animated Pos Ronda lantern + kunang-kunang backdrop on `CHAR_SELECT`, zero blur or sub-pixel shimmer during movement.
2. **3 Starter Characters:** Verify `Pak Hansip` (`120 HP`, Pentungan Orbit), `Mbak Jamu` (`100 HP`, Aura Garam & Jamu), and `Anak Kos` (`90 HP`, Sandal Terbang) render distinct animated `4×` previews and start with exact stats/weapons.
3. **Level-Up Flow:** Collect XP gems until Lv 2; verify simulation & clock pause cleanly, 3 pixel-icon RPG cards render crisply, selection works via both click/tap and keys `1`/`2`/`3`, and inventory slot updates immediately.
4. **Mobile Floating Virtual Joystick (`390×844`):** Drag anywhere on canvas; verify joystick base/thumb appears at touch origin, moves character smoothly 360°, causes zero page scroll, and hides immediately on `LEVEL_UP` or `PAUSED`.
5. **Boss Genderuwo, Kentongan, Victory & Restart Leak Check:** Verify `04:30` kentongan SFX + shaking kentongan sprite + Boss HP bar + red Charge/Slam telegraphs, Victory screen saving `totalWins`, persistent Mute across reload, and 10 consecutive start/quit/restart cycles with stable 60 FPS and zero console errors.

- [ ] **Step 6: Commit**

```bash
git add src/ui/inputController.ts src/ui/hudController.ts src/main.ts
git commit -m "feat: add InputController, 16-bit RPG HudController and main game loop"
```
