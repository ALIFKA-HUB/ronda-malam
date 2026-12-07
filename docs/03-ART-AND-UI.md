# 03 — Art Direction, 16-bit Pixel Specs & UI Wireframes: **Ronda Malam!**

Dokumen ini mendefinisikan spesifikasi pixel art 16-bit, resolusi virtual, palet warna terbatas, pipeline *code-compiled pixel sprite matrix*, efek visual, audio chiptune, serta wireframe UI untuk **Ronda Malam!**.

---

## 1. Aturan Emas Pixel Art (*Pixel Integrity*)

1. **Resolusi Virtual Tetap:** Canvas internal berukuran **`320 × 180` px** (rasio 16:9 — persis gaya modern pixel indie seperti *Celeste* / *Stardew*).
2. **Zero Blur Upscaling:**
   - Di Canvas 2D: `ctx.imageSmoothingEnabled = false`.
   - Di CSS: `image-rendering: pixelated; image-rendering: crisp-edges;`.
   - Koordinat render seluruh sprite dan kamera dibulatkan ke bilangan bulat (`Math.round(x)`, `Math.round(y)`) agar tidak pernah terjadi *sub-pixel shimmer* (pixel bergetar/terdistorsi saat berjalan).
3. **Ukuran Grid Sprite Konsisten:**
   - Tile lantai & prop: `16 × 16` px.
   - Karakter pemain & musuh reguler: `16 × 16` px.
   - Mini-Boss Pocong Merah: `20 × 20` px.
   - Boss Genderuwo: `32 × 32` px.
   - Proyektil & XP Gem: `6 × 6` hingga `8 × 8` px.

---

## 2. Palet Warna Resmi (16-Bit Night Kampung Palette — 18 Warna)

Palet terbatas memastikan tampilan konsisten ala konsol GBA/SNES, dengan pemisahan kontras tegas antara **latar dingin gelap** dan **karakter/serangan hangat terang**:

| Kategori | Nama | Hex | Penggunaan |
| --- | --- | --- | --- |
| **Latar Malam** | Midnight Ink | `#0d1021` | Outline gelap, bayangan tepi arena, background letterbox |
| | Deep Grass | `#172a24` | Tile rumput kampung utama |
| | Grass Accent | `#1f3b31` | Variasi bilah rumput & semak |
| | Dirt Path | `#3b2d26` | Jalan tanah setapak sekitar Pos Ronda |
| | Wood Bamboo | `#6e4c30` | Pos Ronda, pagar bambu, pentungan |
| **Cahaya & Pemain** | Lantern Glow | `#ffd166` | Cahaya obor Pos Ronda, proyektil senter, XP Emas |
| | Hansip Green | `#3fa34d` | Seragam Pak Hansip & XP Gem Hijau |
| | Jamu Gold | `#f4a261` | Kebaya/gendongan Mbak Jamu & warna kulit hangat |
| | Kos Blue | `#4ea8de` | Kaos Anak Kos, XP Gem Biru, Sandal Boomerang |
| | Warm Cream | `#f6e7cb` | Kulit, kerah, sorotan cahaya |
| **Musuh & Bahaya** | Ghost White | `#eef2f7` | Kain Pocong, gaun Kuntilanak, *hit-flash* |
| | Tuyul Pale | `#8fd694` | Kulit Tuyul pucat kehijauan |
| | Hair Void | `#1b1829` | Rambut Kuntilanak & bulu Genderuwo |
| | Danger Red | `#e63946` | Mata Boss, telegraph serangan, Pocong Merah, HP bar |
| | Spirit Cyan | `#5ce1e6` | Aura Garam & Jamu, bola arwah Kuntilanak |
| **UI Retro** | Panel Dark | `#161a30` | Latar panel kartu upgrade & HUD |
| | Panel Border | `#c8d3f5` | Border 1–2px tajam ala RPG 16-bit |
| | Text Crisp | `#ffffff` | Angka skor, timer, damage popup |

---

## 3. Pipeline Sprite Matrix (`SpriteCompiler`)

Semua sprite didefinisikan di `src/render/sprites.ts` sebagai array string berkarakter tunggal yang dipetakan ke palet resmi di atas (`.` = transparan).

```ts
// Contoh konsep definisi sprite 8x8 XP Gem:
const GEM_GREEN = [
  '...GG...',
  '..GWWG..',
  '.GWGGG..',
  '.GGGGGG.',
  '.GGGGGG.',
  '..GGGG..',
  '...GG...',
  '........',
];
```

- Saat aplikasi *boot* (sekali saja, `< 5ms`), `SpriteCompiler` menggambar tiap matriks ke `OffscreenCanvas` (fallback `document.createElement('canvas')` untuk kompatibilitas Safari lama) menghasilkan 3 varian siap pakai:
  1. **Normal Frame A & Frame B** (2-frame animasi jalan/lompat/melayang).
  2. **Flipped Horizontal** (menghadap kiri/kanan tanpa biaya `ctx.scale(-1, 1)` tiap frame).
  3. **White Hit-Flash Silhouette** (semua pixel non-transparan jadi `#ffffff` untuk efek kena pukul `60ms` yang super *juicy*).

---

## 4. Efek Visual & Pencahayaan Malam

- **Warm Lantern Lighting:** Setelah lantai & entitas digambar, render *radial gradient* lembut bertingkat (*banded pixel rings* 3 lapis, bukan blur halus!) berwarna kuning hangat (`rgba(255, 209, 102, 0.14)`) di sekitar Pos Ronda dan pemain, ditambah *vignette* tepi layar tipis (`rgba(13, 16, 33, 0.35)`) supaya suasana malam terasa tanpa menyulitkan visibilitas musuh.
- **Hit Feedback ("Juice"):**
  - Musuh berkedip putih solid selama `60ms` + sedikit *knockback*.
  - Angka *damage* pixel (ukuran 5×7 px bitmap/font pixel) melompat naik dan memudar dalam `450ms`.
  - Musuh mati pecah menjadi 4–6 partikel pixel kotak (`2×2` px) sesuai warna tubuhnya.
  - Pemain terkena hit memicu *screen shake* (`2px` selama `120ms`) dan border merah singkat.

---

## 5. Audio Design (8-bit Chiptune Web Audio API)

| Event (`GameEvent.type`) | Resep Sintesis | Durasi |
| --- | --- | --- |
| `HIT_ENEMY` | Noise burst sangat pendek + pulse `260Hz -> 120Hz` | `45ms` |
| `ENEMY_KILLED` | Short descending pop `340Hz -> 140Hz` (throttled `40ms`) | `65ms` |
| `SWING_SANDAL` | Triangle sweep cepat `520Hz -> 240Hz` | `85ms` |
| `SHOOT_KETAPEL` | Square blip tajam `880Hz -> 440Hz` | `55ms` |
| `PICKUP_XP` | Sine/Square *ping* dengan pitch naik bertahap setiap streak koleksi (`520Hz` hingga `1040Hz`, reset setelah 0.5s diam) | `60ms` |
| `LEVEL_UP` | Fanfare chiptune 4 nada cepat (`C5-E5-G5-C6`, square wave) | `380ms` |
| `PLAYER_HURT` | Sawtooth kasar turun `200Hz -> 70Hz` | `180ms` |
| `BOSS_SPAWN` | 3 ketukan kayu kentongan resonan *tok-tok-tok* (`Triangle 420Hz + Bandpass Noise`) | `900ms` |
| `VICTORY` | Melodi retro 8-bit 6 nada ceria | `700ms` |
| `GAME_OVER` | Nada minor turun 3 langkah (`E4-D4-C4`, triangle + low square) | `550ms` |

---

## 6. UI & Wireframe Layar

UI menggunakan tampilan retro RPG panel kotak (border `2px` tajam tanpa *border-radius* besar) dengan font pixel monospace tajam.

### 6.1 Layar Pilih Karakter (`CHARACTER_SELECT`)
```text
+----------------------------------------------------------+
|                    R O N D A   M A L A M !               |
|             Bertahan 5 Menit & Kalahkan Genderuwo        |
|                                                          |
|   +-------------+   +-------------+   +-------------+    |
|   | [SPRITE 3x] |   | [SPRITE 3x] |   | [SPRITE 3x] |    |
|   | PAK HANSIP  |   |  MBAK JAMU  |   |  ANAK KOS   |    |
|   | HP: 120     |   | HP: 100     |   | HP: 90      |    |
|   | Pentungan   |   | Aura Garam  |   | Sandal Boom |    |
|   +-------------+   +-------------+   +-------------+    |
|                                                          |
|   Rekor: 04:12 | Menang: 1 | Best Kill: 184      [Mute]  |
|             [ MULAI RONDA (Space / Enter) ]              |
+----------------------------------------------------------+
```

### 6.2 HUD Saat Bermain (`PLAYING`)
```text
+----------------------------------------------------------+
| [================ XP BAR ================] LV 4          |
| HP [########--] 82/100      02:45         Kill: 64 [||]  |
| [Pent Lv2][Aura Lv1]                      [Mute]         |
|                                                          |
|      (Jika Boss Muncul -> [BOSS GENDERUWO #######---])   |
|                                                          |
|              ( Arena Pixel 320x180 Crisp )               |
|                                                          |
|  (Mobile: Floating Joystick muncul di titik sentuh)      |
+----------------------------------------------------------+
```

### 6.3 Modal Level-Up (`LEVEL_UP` — Auto-Paused)
```text
+----------------------------------------------------------+
|                   NAIK LEVEL! (LV 5)                     |
|              Pilih 1 Upgrade (Tombol 1 / 2 / 3)          |
|                                                          |
|  +--------------+  +--------------+  +--------------+    |
|  | [1] BARU     |  | [2] LV 2->3  |  | [3] LV 1->2  |    |
|  | [IKON PIXEL] |  | [IKON PIXEL] |  | [IKON PIXEL] |    |
|  | Senter/Ketpl |  | Pentungan    |  | Kopi Hitam   |    |
|  | Tembak hantu |  | 20 Dmg (+4)  |  | +20 Max HP & |    |
|  | terdekat     |  | & Radius 40  |  | Heal 25%     |    |
|  +--------------+  +--------------+  +--------------+    |
+----------------------------------------------------------+
```

### 6.4 Layar Tambahan (`PAUSED`, `VICTORY`, `GAME_OVER`)
- **Pause (`PAUSED`):** Panel retro gelap di tengah arena menampilkan judul `JEDA RONDA`, ringkasan senjata/pasif aktif, tombol **Lanjutkan** (`P`/`Esc`), **Keluar ke Pilih Karakter**, dan toggle **Suara** (`M`).
- **Victory (`VICTORY`):** Banner emas `KAMPUNG AMAN! GENDERUWO KABUR!`, menampilkan waktu selesai, total hantu terbasmi, level akhir, daftar build senjata, serta tombol **Main Lagi (`Space`/`Enter`)**.
- **Game Over (`GAME_OVER`):** Banner merah `POS RONDA JEBOL!`, menampilkan waktu bertahan vs Rekor Terbaik, total kill, level tercapai, serta tombol **Coba Lagi (`Space`/`Enter`)**.
