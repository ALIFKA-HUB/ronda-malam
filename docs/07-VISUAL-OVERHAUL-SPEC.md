# 07 — Visual & VFX Overhaul Specification: **Ronda Malam! (Hi-Bit 16-Bit Nusantara)**

Dokumen spesifikasi desain ini merupakan hasil *brainstorming* dan *technical grill-me* untuk meningkatkan tampilan visual, pencahayaan malam, atmosfer kampung, efek tempur (*combat juice*), dan *micro-polish* UI **Ronda Malam!** tanpa mengubah keseimbangan gameplay maupun kemurnian `src/core/`.

---

## 1. Ringkasan Eksekutif, Tujuan & Batasan Scope

### 1.1 Tujuan (*Intent & Goals*)
Meningkatkan **Ronda Malam!** dari tampilan 16-bit MVP bersih menjadi **Hi-Bit 16-Bit Nusantara + Dynamic Lighting** berstandar game indie modern (*Enter the Gungeon* / *Vampire Survivors* / *Eastward* feel) pada resolusi virtual tajam **`320 × 180` px**:
1. **Palet 32 Warna *Hue-Shifted*:** Memperluas palet resmi dari 18 ke 32 warna (*100% backwards-compatible* dengan 18 key lama) agar seluruh sprite, atap genteng, dedaunan, dan cahaya memiliki kedalaman bayangan dingin + sorotan hangat.
2. **True Night-Darkness Lightmap + Additive Glow:** Menerapkan *offscreen* lightmap `320×180` (`destination-out` + `lighter`) sehingga cahaya Pos Ronda, 8 obor kampung, jendela rumah warga, Aura Garam, peluru Ketapel, dan gem benar-benar membelah kegelapan malam.
3. **Kampung Nusantara *Visual-Rich + Zero-Snag*:** Menghidupkan arena `1600×1200` dengan deretan rumah kampung berjendela hangat, Gapura RT 05, pohon pisang/beringin bergoyang, sudut makam kamboja di tepi/luar, serta jalan tanah organik, 8 genangan air pantulan cahaya, semak/melati, dan 8 obor tanpa menambah *collider* solid baru selain Pos Ronda.
4. **Atmosfer Progresif per Wave (`00:00 → 04:30+`):** Transisi visual dinamis dari malam tenang berkunang-kunang → angin & daun gugur → gerimis pixel tipis & riak genangan → malam pekat ber-kontras tinggi → kilat petir singkat saat Boss Genderuwo muncul & *Ground Slam*.
5. **Full Combat Juice & Micro-Polish UI:** Overhaul efek khas 4 senjata, *soul-rise* + *impact sparks* saat hantu tumbang, jejak debu lari/lompat, retakan tanah Boss Slam, pilar cahaya emas Level-Up, *micro hit-stop* (`35–65ms` di `main.ts`), mini HP bar di atas Mini-Boss `pocong_merah`, serta animasi *micro-polish* HUD & kartu upgrade.

### 1.2 Non-Goals (Eksplisit di Luar Scope)
- **Tidak mengubah `src/core/`:** Tidak ada perubahan fisika, hitbox, *collider* solid tambahan, rumus XP, balance senjata/musuh, atau perilaku AI di `src/core/`.
- **Zero External Assets & Dependencies:** Tidak menambah library npm (tanpa PixiJS/Three.js/WebGL), tidak mengunduh PNG/spritesheet/MP3 eksternal.
- **Tidak menambah layar/menu Settings baru:** Tetap memakai layar MVP (`CHAR_SELECT`, `PLAYING`, `LEVEL_UP`, `PAUSED`, `VICTORY`, `GAME_OVER`).

### 1.3 Anti-Goals (Kegagalan Meski Kode Berjalan)
- **Pixel buram (*blurry upscaling*):** `imageSmoothingEnabled` harus selalu `false`; semua efek cahaya tetap berbasis *quantized pixel discs* & koordinat integer (`Math.round`).
- **Gelap berlebihan / silau menyakitkan:** Kegelapan malam tidak boleh menyembunyikan hantu (dikunci `<= 0.50` alpha), dan kilat petir tidak boleh *blinding white* (dikunci `<= 0.28` alpha, `90ms` decay).
- **GC Stutter / Drop FPS di Mobile:** Tidak boleh ada alokasi objek partikel/array baru per frame; target tetap **60 FPS Desktop** (`<= 2ms/frame` total render pass) dan **50–60 FPS Mobile**.

---

## 2. Pendekatan Teknis yang Dipertimbangkan (*Approaches Considered*)

| Pendekatan | Ringkasan | Trade-off | Keputusan |
| --- | --- | --- | --- |
| **Pendekatan A: Modular `src/render/` + Offscreen `320×180` Canvas 2D Lightmap (`destination-out` + `lighter`)** | Memecah `canvasRenderer.ts` (`1.353` baris) menjadi 5 modul fokus (`worldBaker`, `lightingPass`, `vfxSystem`, `sprites`, `canvasRenderer`) + offscreen lightmap `320×180` (`57.600` pixel). | Refactor terstruktur di `src/render/`. Zero dependency, `< 0.5ms` untuk lightmap, aman di Safari/Mobile tanpa *WebGL context loss*, `src/core/` 100% utuh, mudah diuji unit test. | **DIPILIH** |
| **Pendekatan B: Patch Tunggal di `canvasRenderer.ts` Tanpa Lightmap** | Menambah prop & lingkaran transparan langsung di file `canvasRenderer.ts` yang ada. | File membengkak `> 2.200` baris (sulit dirawat) dan lingkaran transparan biasa tidak memberi kontras gelap-terang malam sejati. | Ditolak |
| **Pendekatan C: Hybrid Canvas 2D + WebGL2 Post-Processing Shader** | Mengunggah canvas `320×180` ke quad WebGL2 tiap frame untuk *real bloom* & *shader lighting*. | Kompleksitas shader, risiko *WebGL context loss*, dan overhead upload tekstur di mobile terlalu tinggi untuk resolusi `320×180`. | Ditolak |

### Peta Struktur Modul (Pendekatan A)
```text
src/
├── core/                      # 100% TIDAK DIUBAH (Pure TS, 0 DOM/Canvas)
├── audio/                     # 100% TIDAK DIUBAH
├── main.ts                    # [Modify] Tambah visual micro hit-stop (35-65ms)
├── style.css                  # [Modify] Micro-polish animasi HUD, HP kritis, hover kartu
├── ui/
│   └── hudController.ts       # [Modify] Toggle class low-HP pulse & toast entrance
├── render/
│   ├── palette.ts             # [Modify] 18 warna lama + 14 warna baru = 32 warna resmi
│   ├── sprites.ts             # [Modify] Shading 32 warna untuk 17 sprite + banana_tree & soul_wisp
│   ├── spriteCompiler.ts      # [Modify] Dukung kompilasi sprite prop baru & validasi 32 warna
│   ├── worldBaker.ts          # [Create] Pre-bake kampung 1600x1200 + metadata puddles, obor, windows, trees
│   ├── lightingPass.ts        # [Create] Offscreen 320x180 darkness cutout + additive glow + lightning
│   ├── vfxSystem.ts           # [Create] Fixed-pool particles(320), souls(40), decals(24), shockwaves(20), rain(55), leaves(16)
│   └── canvasRenderer.ts      # [Modify] Orkestrator bersih 9-layer render pipeline
└── __tests__/
    ├── spriteCompiler.test.ts # [Modify] Validasi 32 warna + sprite prop baru
    └── visualOverhaul.test.ts # [Create] Unit test worldBaker, lightingPass caps, vfxSystem pools & hit-stop
```

---

## 3. Palet Resmi 32 Warna (`Hi-Bit Night Kampung Palette`)

### 3.1 18 Warna Asli (100% *Backwards-Compatible*)
Seluruh key dan kode karakter `K, g, a, d, w, Y, G, O, B, C, W, T, V, R, S, P, L, F` di `src/render/palette.ts` dipertahankan persis seperti `docs/03-ART-AND-UI.md`.

### 3.2 14 Warna Ekspansi Baru (*Hue-Shifted Highlights & Shadows*)

| Char | Key `PALETTE` | Hex | Peran Visual |
| --- | --- | --- | --- |
| `m` | `deepVoid` | `#070914` | Bayangan terdalam tajuk pohon & dasar *lightmap* malam |
| `n` | `mossShadow` | `#10201c` | Bayangan rumput, semak, & pangkal daun pisang |
| `l` | `foliageLight` | `#2c5443` | Sorotan cahaya bulan pada rumput & ujung pelepah pisang |
| `b` | `mudShadow` | `#2a1e18` | Alur roda/jejak tanah gelap & bayangan bawah atap |
| `u` | `warmDirt` | `#523929` | Tengah jalan tanah yang sering diinjak & pinggir plaza |
| `t` | `bambooLight` | `#8f633e` | Sorotan hangat lentera pada bambu, kayu balai, & pentungan |
| `e` | `terracotta` | `#a63a2b` | Genteng tanah liat khas rumah warga & atap Pos Ronda |
| `h` | `emberOrange` | `#ff9f1c` | Inti jendela hangat rumah warga, bara obor, & percikan api |
| `c` | `paleLantern` | `#fff3b0` | Inti paling terang petromaks, obor, & pilar cahaya Level-Up |
| `q` | `puddleBlue` | `#243d4d` | Permukaan genangan air hujan malam yang memantulkan cahaya |
| `s` | `stoneGray` | `#8b9bb4` | Batu nisan sudut keramat, batu pijakan, & asap lembut |
| `p` | `spiritPurple` | `#2e2242` | Bayangan kain Kuntilanak, aura mistis, & bayangan malam |
| `r` | `crimsonShade` | `#9e1c2b` | Shading gelap jubah Pocong Merah & sorot bahaya Boss |
| `x` | `hansipShade` | `#257038` | Bayangan seragam Pak Hansip & kedalaman semak |

---

## 4. Lingkungan Kampung Nusantara (`worldBaker.ts` — *Visual-Rich + Zero-Snag*)

`bakeKampungWorld()` dieksekusi **sekali saat boot (`< 15ms`)** menggunakan `createMulberry32(0x524f4e44)` dan mengembalikan objek `BakedWorld`:
- `canvas`: `HTMLCanvasElement` (`1600×1200`) yang di-blit 1× tiap frame.
- `puddles`: `ReadonlyArray<{ x: number; y: number; rx: number; ry: number }>` (8 genangan air malam).
- `torches`: `ReadonlyArray<{ x: number; y: number }>` (8 posisi obor kampung: 4 mengelilingi Pos Ronda + 4 di jalur jalan Utara/Selatan/Timur/Barat agar zona *kiting* jauh tetap hangat & terbaca).
- `windowLights`: `ReadonlyArray<{ x: number; y: number }>` (jendela rumah warga di tepi perimeter yang ikut memancarkan cahaya hangat ke lightmap!).
- `swayingTrees`: `ReadonlyArray<{ x: number; y: number; phase: number }>` (rumpun pohon pisang/beringin 2-frame melambai pelan di pinggir/luar pagar).

### Detail Elemen Kampung (Zero-Snag — Hanya Pos Ronda Tetap Collider Solid)
1. **Jalan Tanah Organik & Plaza Pos Ronda:** Persimpangan jalan tidak lagi kotak kaku; tepi bergelombang alami (`sin` + *dither* rumput), bagian tengah lebih terang (`#523929`), alur tepi lebih gelap (`#2a1e18`), menuju pelataran batu Pos Ronda berdiameter `176px` (`radius 88px`).
2. **Pos Ronda Upgraded (`48×40` px di `800, 600`):** Atap *joglo* genteng *terracotta* (`#a63a2b` + bayangan `#2a1e18` + wuwungan `#f4a261`), gelaran tikar anyam + termos kopi kecil di atas balai kayu, **Kentongan Bambu** bergetar saat Boss muncul, dan lampu **Petromaks** bercahaya `#fff3b0` / `#ffd166`.
3. **Bingkai Perimeter Kampung (Non-Colliding):**
   - **Rumah Warga Kampung:** Siluet fasad & atap genteng di sepanjang tepi Utara & Selatan pagar, beberapa memiliki jendela hangat menyala (`#ff9f1c` / `#ffd166`) berbingkai kayu.
   - **Gapura RT 05:** Gerbang bambu bernuansa merah-putih & lentera gantung di mulut jalan Utara (`800, 26`) dan Selatan (`800, 1176`).
   - **Sudut Keramat (Pojok NE & SW):** Beberapa batu nisan tua (`#8b9bb4` / `#1b1829`) + taburan kelopak bunga kamboja (`#f6e7cb` / `#ffd166`) di rumput sudut gelap — memberi karakter horor Nusantara autentik.
   - **Detail Tanah Non-Solid:** 8 genangan air hujan (`#243d4d` + pantulan bintang/lentera + riak saat gerimis), tumpukan potongan bambu, rumpun bunga melati, dan batu pijakan.

---

## 5. Pipeline Pencahayaan Malam (`lightingPass.ts`)

Berjalan pada offscreen canvas khusus berukuran **`320×180`** (Safari-safe via `document.createElement('canvas')`):

1. **Pass 1 — Night Darkness Cutout (`lightmapCanvas`):**
   - Clear lalu isi seluruh `320×180` dengan `rgba(7, 9, 20, darknessAlpha)` sesuai fase wave saat ini *(engineering call: dikunci maks `0.50` agar musuh di tepi layar selalu mudah dibaca)*:
     - Wave 0 (`00:00`): `0.34`
     - Wave 1 (`01:00`): `0.39`
     - Wave 2 (`02:00`): `0.43`
     - Wave 3 (`03:30`): `0.48`
     - Wave 4 (`04:30+`): `0.50`
   - Ubah ke `globalCompositeOperation = 'destination-out'` dan lubangi kegelapan memakai *quantized pixel discs* bertingkat (2 lapis: *outer soft-step* `alpha 0.45` + *inner core* `alpha 0.92`) pada semua sumber cahaya di dalam viewport:
     - Pos Ronda Petromaks (`r = 86 + flicker`), 8 Obor Kampung (`r = 40 + flicker`), Jendela Rumah Warga (`r = 28`), Lentera Pemain (`r = 58`),
     - Aura Garam aktif (`r = spec.radius + 10`), Peluru Ketapel (`r = 16`), Spirit Orb (`r = 14`), Gem Emas / Peti Ronda (`r = 18`), dan Pilar Cahaya Level-Up (`r = 64`).
   - Gambar `lightmapCanvas` di atas kanvas utama (`source-over`).
2. **Pass 2 — Additive Warm & Spectral Glow (`globalCompositeOperation = 'lighter'`):**
   - Menambahkan kilau hangat/spektral tipis pada inti api obor & petromaks (`rgba(255, 159, 28, 0.16)`), sorot peluru Ketapel (`rgba(255, 243, 176, 0.24)`), ring luar Aura Garam (`rgba(92, 225, 230, 0.14)`), Peti Ronda & Gem Emas, serta sorot mata merah Boss Genderuwo!
   - Mengembalikan `globalCompositeOperation = 'source-over'` di akhir pass.
3. **Pass 3 — Subtle Boss Lightning Flash:**
   - Dipicu singkat pada `BOSS_SPAWN` (`0.28` alpha, `90ms` decay), `BOSS_SLAM` (`0.22` alpha, `75ms` decay), dan kilat jauh sesekali setiap `~18s` selama fase Boss (`0.16` alpha, `70ms` decay). *(Engineering call: dipatok `<= 0.28` alpha agar dramatis sekaligus ramah mata.)*

---

## 6. Atmosfer Progresif per Wave & Full Combat Juice (`vfxSystem.ts`, `sprites.ts`, `main.ts`)

### 6.1 Eskalasi Atmosfer per Wave (`00:00 → 04:30+`)

| Fase | Waktu | Elemen Atmosfer Aktif |
| --- | --- | --- |
| Wave 0 — *Sepi Mulai Aneh* | `00:00` | `24` kunang-kunang hangat, bara api naik dari 8 obor, kegelapan `0.34` |
| Wave 1 — *Pagar Berderit* | `01:00` | `+` `16` daun kering tertiup angin diagonal, kabut tipis, kegelapan `0.39` |
| Wave 2 — *Angin Malam Jumat* | `02:00` | `+` `28` garis gerimis pixel tipis + riak lingkaran di 8 genangan air + kabut *cyan*, kegelapan `0.43` |
| Wave 3 — *Horde & Pocong Merah* | `03:30` | Gerimis naik ke `55` garis (tetap transparan `0.26` alpha agar proyektil jelas), kegelapan `0.48` |
| Wave 4 — *Boss Genderuwo* | `04:30+` | Gerimis + kabut kemerahan tipis + kilat petir singkat pada spawn/slam, kegelapan `0.50` |

### 6.2 Overhaul Signature VFX 4 Senjata
- **Pentungan Orbit:** Busur *smear/slash arc* kayu-emas mengikuti arah putar (bukan hanya 3 titik) + kilatan silang *impact spark* (`+` pixel putih-emas) saat mengenai hantu.
- **Aura Garam & Jamu:** Lingkaran mantra pixel ganda berputar berlawanan arah + butiran garam naik (*rising salt sparkles*) + *shockwave cyan* membesar tiap tick damage + 2 pixel kristal *cyan-white* melayang di atas hantu yang sedang terkena *slow*.
- **Sandal Terbang Boomerang:** *Wind-swirl* 2-arc melingkar di sekitar sandal yang berputar + ledakan debu biru-krim saat sandal mencapai jarak puncak & berbalik arah.
- **Senter / Ketapel Proyektil:** *Muzzle flash* hangat `50ms` di sisi pemain saat menembak + *glowing beam tail* dengan inti `#fff3b0` + percikan *pierce spark* terarah tiap tembusan.

### 6.3 Entity Juice, Sprite 32-Warna & Micro Hit-Stop
- **Zero-GC Fixed Pools (`vfxSystem.ts`):**
  - `Particles (320)`: percikan benturan, bara obor, debu langkah kaki pemain saat berlari (`0.14s` cadence), debu pendaratan Pocong/Pocong Merah saat `isDashing` berakhir, jejak asap *cyan* Kuntilanak, konfeti emas Peti Ronda & Level-Up.
  - `Rising Souls (40)`: tiap hantu mati melepaskan sprite `soul_wisp` melayang naik bergelombang + cincin *soul-pop* mengembang `0.45s`.
  - `Ground Decals (24)`: retakan tanah pixel (`#0d1021` + `#2a1e18`) setelah `BOSS_SLAM` bertahan `4.5s` lalu memudar halus; jejak debu singkat saat Pocong Merah mendarat.
  - `Shockwaves (20)`: cincin pixel mengembang untuk Aura pulse, Level-Up, Peti Ronda, dan Boss Slam.
  - `Level-Up Light Beam`: pilar cahaya emas vertikal `22px → 0px` di atas posisi pemain selama `0.65s`.
  - `XP Magnet Trail`: garis/jejak berkilau tipis sepanjang arah tarikan saat `pickup.magnetized === true`.
- **Upgraded Sprites & Mini-Boss Bar:** Seluruh 17 sprite eksisting diperkaya dengan shading 32-warna *hue-shifted* + 2 sprite baru (`banana_tree` `24×24` 2-frame, `soul_wisp` `8×8` 2-frame), plus **mini HP bar pixel (`18×3px`)** tepat di atas Mini-Boss `pocong_merah`.
- **Micro Hit-Stop di `src/main.ts` *(engineering call)*:**
  - `PLAYER_HURT`: `35ms`, `BOSS_SLAM` / kill `pocong_merah`: `45ms`, kill `genderuwo`: `65ms`.
  - Selama `hitStopTimer > 0`, `engine.update` dilewati sementara `renderer.render(snapshot, realDt)` tetap berjalan sehingga *screen shake*, *white hit-flash*, dan partikel tetap hidup tanpa menyentuh determinisme `src/core/`.

---

## 7. Micro-Polish UI/HUD (`src/style.css` + `src/ui/hudController.ts`)

- **Modal Entrance:** Animasi `pop-in` 3-langkah tajam (`steps(3)`, `120ms`, tanpa blur) saat modal `LEVEL_UP`, `PAUSED`, `VICTORY`, atau `GAME_OVER` muncul.
- **Card Polish:** Garis aksen emas tipis di sudut kartu karakter terpilih dan kartu upgrade saat di-hover/fokus.
- **Low-HP Danger Pulse:** Saat `player.hp / player.maxHp <= 0.25`, `.hp-wrap` menambahkan class `.hp-critical` dengan border merah berdenyut tajam.
- **XP & Wave Toast Polish:** Bar XP berkedip lembut saat `>= 85%`; *wave toast* masuk dengan *slide-step* singkat dari atas.

---

## 8. Edge Cases, Budget Performa & Strategi Verifikasi

| Risiko / Edge Case | Mitigasi |
| --- | --- |
| Safari / Headless Node tanpa `OffscreenCanvas` atau mock ctx minimal | Semua offscreen buffer (`worldCanvas`, `lightmapCanvas`) dibuat lewat `CanvasFactory` (`document.createElement('canvas')`) dengan guard aman jika `globalCompositeOperation` tidak tersedia di mock unit test. |
| Horde 200 musuh + hujan + 320 partikel turun di bawah 50 FPS | Semua pool *ring-buffer* fixed-size (0 alokasi GC per frame), `worldCanvas` di-bake sekali saat boot (`1` blit/frame), `lightmapCanvas` hanya `320×180`, dan hujan dibatasi maks `55` garis. |
| Hantu sulit terlihat di Wave 3–4 karena lightmap | `darknessAlpha` dikunci keras `<= 0.50`, ditambah *additive glow* pada proyektil/aura/mata Boss & radius lentera pemain `58px` selalu terang. |
| Hit-stop memutus respons input atau merusak unit test | Hit-stop hidup murni di `src/main.ts` (`<= 65ms`), input keyboard/joystick tetap dicatat, dan `src/core/` tetap 100% deterministik. |

### Checklist Verifikasi (Definition of Done)
1. **Zero Core Regression:** `src/core/` tidak berubah 1 baris pun; seluruh 8 suite Vitest lama + suite baru `src/__tests__/visualOverhaul.test.ts` (menguji 32 warna palet, `worldBaker` deterministik, batas `darknessAlpha <= 0.50` & `lightning <= 0.28`, batas fixed-pool `vfxSystem`, dan integrasi `CanvasRenderer` headless) lulus 100%.
2. **Typecheck & Build Clean:** `npx tsc --noEmit` (`0` error) dan `npm run build` (`0` error).
3. **Live Browser QA (`1280×720` Desktop & `390×844` Mobile):** Verifikasi visual langsung di Chromium — `0` console error, tampilan kampung hidup (rumah berjendela hangat, Gapura RT, pohon bergoyang, genangan), lightmap gelap-terang + additive glow, VFX 4 senjata + soul-rise + retakan Boss Slam + gerimis/petir, micro-polish HUD, serta performa stabil 60 FPS.
