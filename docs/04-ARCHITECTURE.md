# 04 — Technical Architecture: **Ronda Malam!**

Dokumen ini menjabarkan perbandingan pendekatan teknis, struktur modul, *state machine*, arsitektur **Spatial Hash Grid** untuk performa 200+ entitas, dan model data inti untuk proyek `ronda-malam/`.

---

## 1. Perbandingan Pendekatan Teknis (*Approaches Considered*)

| Pendekatan | Ringkasan | Trade-off | Keputusan |
| --- | --- | --- | --- |
| **Approach A: Vite + TypeScript + HTML5 Canvas 2D (`320×180` virtual) + Code-Compiled Sprite Matrix + Vitest** | Renderer Canvas 2D ringan dengan *nearest-neighbor scaling* dan `src/core/` 100% TypeScript murni. | Menulis sendiri *spatial hash grid*, *camera*, dan *sprite cache* (~150 baris). Sangat ringan, konsisten dengan Game 1, kontrol pixel-perfect 100%, dan unit test super cepat. | **DIPILIH** |
| **Approach B: Vite + TypeScript + Phaser 3** | Framework game 2D lengkap dengan Arcade Physics & Scene Manager. | Bundle besar (~1 MB+), lebih sulit mengisolasi pure logic untuk Vitest, banyak modul tak terpakai untuk Arena Survivor sederhana. | Ditolak |
| **Approach C: Vite + TypeScript + PixiJS (WebGL 2D)** | GPU WebGL sprite batching untuk ribuan objek. | Overkill untuk skala 100–250 entitas pada resolusi virtual `320×180`; menambah kompleksitas WebGL context loss & shader. | Ditolak |

**Alasan Utama Memilih Approach A:** Menjamin pemisahan bersih `src/core/` vs `src/render/` sesuai `docs/00-STANDARDS.md` (`Vite + TS + Vitest`), menghasilkan *crisp pixel rendering* tanpa kompromi, dan tetap mencapai 60 FPS mulus pada skala horde MVP.

---

## 2. Struktur Folder (`ronda-malam/`)

```text
ronda-malam/
├── docs/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── main.ts                  # Bootstrap: RAF loop, visibilitychange auto-pause, wiring
    ├── core/                    # 100% Pure TypeScript (ZERO import Canvas/DOM)
    │   ├── types.ts             # State, Player, Enemy, Projectile, Gem, Weapon, Upgrade, Event
    │   ├── config.ts            # Roster 3 karakter, tabel 4 senjata Lv1-5, 4 pasif, jadwal wave
    │   ├── rng.ts               # Mulberry32 seedable PRNG
    │   ├── spatialHash.ts       # Grid 48x48 px untuk query tetangga cepat O(1) rata-rata
    │   ├── waveDirector.ts      # Timeline 5 menit, komposisi spawn, Mini-Boss & Boss Genderuwo
    │   ├── weaponSystem.ts      # Update cooldown, orbit pentungan, aura garam, sandal, ketapel
    │   ├── upgradeSystem.ts     # Hitung XP, generator 3 kartu upgrade unik + fallback max level
    │   ├── gameEngine.ts        # State machine, update(dt), combat, i-frames, XP gem merging
    │   └── saveStore.ts         # Validasi & persistensi `ronda_malam_save_v1`
    ├── render/                  # Layer Canvas 2D Pixel Art
    │   ├── palette.ts           # 18 warna resmi palet 16-bit
    │   ├── sprites.ts           # Definisi matriks pixel 16x16 / 20x20 / 32x32 + ikon
    │   ├── spriteCompiler.ts    # Compile matriks -> offscreen canvas (normal, flip, hit-flash)
    │   ├── canvasRenderer.ts    # Viewport 320x180, integer camera, tilemap kampung, pos ronda,
    │   │                        # entitas, telegraph boss, partikel, damage popup, lantern glow
    ├── audio/
    │   └── chiptuneEngine.ts    # 8-bit Web Audio API synth (termasuk streak pitch XP & kentongan)
    ├── ui/
    │   ├── inputController.ts   # Keyboard WASD/Arrow/1-2-3/P/M + Mobile Floating Virtual Joystick
    │   └── hudController.ts     # Update DOM untuk Character Select, HUD, Level-Up Modal, End Screen
    └── __tests__/               # Vitest suite menguji src/core/
        ├── spatialHash.test.ts
        ├── waveDirector.test.ts
        ├── upgradeSystem.test.ts
        ├── gameEngine.test.ts
        └── saveStore.test.ts
```

---

## 3. State Machine Game

```mermaid
stateDiagram-v2
    [*] --> CHAR_SELECT
    CHAR_SELECT --> PLAYING: Start Run (Pilih Karakter)
    PLAYING --> LEVEL_UP: XP >= xpToNext (Auto-Pause)
    LEVEL_UP --> PLAYING: Pilih 1 dari 3 Kartu (1/2/3 atau Klik)
    PLAYING --> PAUSED: Key P / Esc / Pause Button / Tab Hidden
    PAUSED --> PLAYING: Resume
    PAUSED --> CHAR_SELECT: Keluar ke Pilih Karakter
    PLAYING --> VICTORY: Boss Genderuwo HP <= 0
    PLAYING --> GAME_OVER: Player HP <= 0
    VICTORY --> CHAR_SELECT: Main Lagi / Ganti Karakter
    GAME_OVER --> CHAR_SELECT: Main Lagi / Ganti Karakter
```

---

## 4. Model Data Inti (`src/core/types.ts`)

```ts
export type GameStatus = 'CHAR_SELECT' | 'PLAYING' | 'LEVEL_UP' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';
export type CharacterId = 'hansip' | 'jamu' | 'anakkos';
export type WeaponId = 'pentungan' | 'aura_garam' | 'sandal' | 'ketapel';
export type PassiveId = 'sendal_lari' | 'kantong_magnet' | 'kopi_hitam' | 'refleks_ronda';
export type EnemyKind = 'tuyul' | 'pocong' | 'kuntilanak' | 'pocong_merah' | 'genderuwo';

export interface PlayerState {
  characterId: CharacterId;
  x: number;
  y: number;
  facingX: 1 | -1;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  baseMagnetRadius: number;
  baseCooldownMult: number;
  knockbackMult: number;        // 1.1 untuk Pak Hansip, 1.0 lainnya
  damageBonusMult: number;      // dari fallback upgrade max level
  invulnTimer: number;          // i-frames (0.50s)
  level: number;
  xp: number;
  xpToNext: number;
  weapons: Partial<Record<WeaponId, number>>;   // level 1..5
  passives: Partial<Record<PassiveId, number>>; // level 1..5
  weaponTimers: Partial<Record<WeaponId, number>>;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  contactDamage: number;
  hitFlashTimer: number;
  slowTimer: number;
  slowFactor: number;           // 0..0.35 (sesuai level Aura Garam)
  aiTimer: number;              // siklus lompat pocong / tembak kuntilanak / fase boss
  bossState?: {
    phase: 'CHASE' | 'CHARGE_TELEGRAPH' | 'CHARGING' | 'SLAM_TELEGRAPH' | 'SLAM_SHOCKWAVE';
    nextAttack: 'CHARGE' | 'SLAM';
    targetX: number;
    targetY: number;
  };
}

export interface ProjectileEntity {
  id: number;
  kind: 'sandal' | 'ketapel' | 'spirit_orb';
  owner: 'PLAYER' | 'ENEMY';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  pierceLeft: number;
  returning?: boolean;          // khusus sandal boomerang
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
}

export type GameEvent =
  | { type: 'HIT_ENEMY'; x: number; y: number; damage: number }
  | { type: 'ENEMY_KILLED'; kind: EnemyKind; x: number; y: number }
  | { type: 'SWING_SANDAL' }
  | { type: 'SHOOT_KETAPEL' }
  | { type: 'PICKUP_XP'; value: number }
  | { type: 'LEVEL_UP'; newLevel: number }
  | { type: 'PLAYER_HURT'; damage: number }
  | { type: 'BOSS_SPAWN'; x: number; y: number }
  | { type: 'BOSS_SLAM'; x: number; y: number; radius: number }
  | { type: 'VICTORY'; elapsedSeconds: number; kills: number }
  | { type: 'GAME_OVER'; elapsedSeconds: number; kills: number };

export interface UpgradeChoice {
  kind: 'WEAPON' | 'PASSIVE' | 'CONSUMABLE_HEAL' | 'CONSUMABLE_DAMAGE' | 'CONSUMABLE_MAX_HP';
  id: WeaponId | PassiveId | 'kopi_panas' | 'semangat_ronda' | 'jamu_kuat';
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
```

---

## 5. Optimasi Performa 200+ Entitas

1. **Spatial Hash Grid (`cellSize = 48` px):**
   - Dibangun ulang di awal tiap tick (`O(N)` insert, ~0.1ms untuk 200 musuh).
   - Cek tabrakan proyektil-musuh, aura garam, dan *soft separation* antar musuh (agar hantu tidak menumpuk di 1 pixel yang sama!) hanya memeriksa `9 sel` di sekitar koordinat objek, memangkas kompleksitas dari `O(N²)` menjadi `O(N)`.
2. **XP Gem Cap & Merging (`MAX_GEMS = 120`):**
   - Begitu jumlah gem di tanah melampaui `120`, 20 gem tertua di luar radius magnet digabung ke 1 **Gem Emas** pada lokasi rata-ratanya.
3. **Zero-Allocation Loop Hot Path:**
   - Daftar partikel (`MAX_PARTICLES = 150`) dan angka *damage popup* (`MAX_POPUPS = 60`) memakai array tetap dengan indeks melingkar (*ring buffer*) atau swap-remove agar tidak memicu Garbage Collection stutter saat horde memuncak.
4. **Crisp Pixel Aspect-Fit Viewport:**
   - Canvas DOM mengisi container sambil mempertahankan rasio `16:9` (`320×180` internal, skala penuh *aspect-fit* dengan `image-rendering: pixelated` & `ctx.imageSmoothingEnabled = false`), sementara kamera di dunia `1600×1200` dibulatkan ke integer dan di-clamp pada tepi arena sehingga area luar pagar tidak pernah terlihat kosong.
