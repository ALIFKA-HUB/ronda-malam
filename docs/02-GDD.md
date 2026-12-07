# 02 — Game Design Document (GDD): **Ronda Malam!**

Dokumen ini merinci *core loop*, statistik karakter, detail 4 senjata & 4 pasif (Level 1–5), lini masa wave 5 menit, pola serangan **Boss Genderuwo**, dan kurva XP untuk **Ronda Malam!**.

---

## 1. Core Gameplay Loop

```mermaid
flowchart LR
    Select["Pilih Karakter (Hansip / Mbak Jamu / Anak Kos)"] --> Move["Gerak di Arena Kampung & Hindari Hantu"]
    Move --> Attack["Senjata Auto-Attack Membasmi Gelombang Hantu"]
    Attack --> Gems["Kumpulkan XP Gem yang Jatuh"]
    Gems --> Lvl{"XP Penuh?"}
    Lvl -- "Ya (Auto-Pause)" --> Draft["Pilih 1 dari 3 Kartu Upgrade Acak"]
    Draft --> Move
    Lvl -- "Belum" --> BossCheck{"Menit 04:30?"}
    BossCheck -- "Belum" --> Move
    BossCheck -- "Ya (Kentongan!)" --> Boss["Lawan Boss Genderuwo"]
    Boss -- "Boss HP = 0" --> Win["VICTORY! Simpan Rekor"]
    Boss -- "Player HP = 0" --> Lose["GAME OVER! Main Lagi"]
```

---

## 2. Arena & Kontrol

### 2.1 Arena Kampung Malam
- **Ukuran Arena:** `1600 × 1200` virtual px, dibatasi pagar bambu & pepohonan gelap di tepi (pemain tidak bisa keluar batas; musuh muncul di luar viewport kamera namun tetap di dalam arena).
- **Landmark Tengah (`800, 600`):** **Pos Ronda** kayu ukuran `48 × 40` px (berfungsi sebagai *collider* statis solid kecil yang bisa dipakai memutar/mengelak kejaran hantu, sekaligus sumber cahaya obor kuning hangat).
- **Titik Spawn Pemain:** `(800, 640)` tepat di depan Pos Ronda.

### 2.2 Kontrol & *Invulnerability Frames*
- **Gerak 360° (Normalized Diagonal):** Vektor arah selalu dinormalisasi (`length = 1`) sehingga gerak diagonal tidak lebih cepat daripada lurus.
  - Desktop: `WASD` atau `Arrow Keys`.
  - Mobile: **Floating Virtual Joystick** muncul di titik sentuh jari (radius gerak `36px` CSS, deadzone `6px`).
- **I-Frames (Kebal Sesaat):** Setelah terkena damage kontak atau proyektil musuh, pemain kebal selama **`0.50 detik`** (karakter berkedip putih/transparan), mencegah kematian instan saat dikerubungi.

---

## 3. Roster 3 Karakter Starter

| ID | Nama | Base HP | Base Speed | Senjata Awal | Bonus Karakter |
| --- | --- | --- | --- | --- | --- |
| `hansip` | **Pak Hansip** | `120` | `68 px/s` | `pentungan` (Lv 1) | `+10%` Knockback & HP tertinggi |
| `jamu` | **Mbak Jamu** | `100` | `78 px/s` | `aura_garam` (Lv 1) | Gerak paling lincah |
| `anakkos` | **Anak Kos** | `90` | `74 px/s` | `sandal` (Lv 1) | `-10%` Cooldown & `+20%` Radius Magnet XP |

*Default Pickup Magnet Radius dasar:* `28 px`.

---

## 4. Sistem Senjata & Pasif (Level 1–5)

### 4.1 Empat Senjata Auto-Attack

| ID | Nama | Mekanik | Lv 1 | Lv 2 | Lv 3 | Lv 4 | Lv 5 (Max) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `pentungan` | **Pentungan Orbit** | Berputar mengelilingi pemain pada radius `34px`, memberi damage & knockback ringan | 1 buah, `14 dmg`, `2.6 rad/s` | 2 buah, `16 dmg` | 2 buah, `20 dmg`, radius `40px` | 3 buah, `24 dmg`, `3.2 rad/s` | 4 buah, `30 dmg`, `3.8 rad/s` |
| `aura_garam` | **Aura Garam & Jamu** | Lingkaran suci di sekitar pemain; tick damage tiap `0.45s` + slow musuh `25%` | Radius `30px`, `7 dmg/tick` | Radius `36px`, `10 dmg` | Radius `42px`, `13 dmg` | Radius `48px`, `17 dmg`, slow `30%` | Radius `56px`, `22 dmg`, slow `35%` |
| `sandal` | **Sandal Terbang** | Boomerang ke arah musuh terdekat sejauh `110px` lalu kembali ke pemain, menembus semua musuh | 1 sandal, `18 dmg`, CD `1.6s` | 1 sandal, `24 dmg`, CD `1.45s` | 2 sandal (sudut menyebar), `26 dmg` | 2 sandal, `34 dmg`, CD `1.25s` | 3 sandal, `42 dmg`, CD `1.1s` |
| `ketapel` | **Senter / Ketapel** | Menembakkan peluru cahaya cepat (`200 px/s`) otomatis ke musuh terdekat | 1 peluru, `16 dmg`, pierce `1`, CD `0.95s` | 1 peluru, `22 dmg`, pierce `2`, CD `0.85s` | 2 peluru, `24 dmg`, pierce `2` | 2 peluru, `30 dmg`, pierce `3`, CD `0.72s` | 3 peluru, `36 dmg`, pierce `3`, CD `0.62s` |

*Detail mekanik tempur senjata (builder constants):*
- **`pentungan`:** Per-enemy hit cooldown `0.35s` agar tidak memukul setiap frame; pasif `refleks_ronda` mempercepat kecepatan sudut orbit (`angularSpeed / cooldownMult`).
- **`aura_garam`:** Pasif `refleks_ronda` memperpendek interval tick (`0.45s * cooldownMult`).
- **`sandal`:** Kecepatan terbang `160 px/s`; sudut sebar multi-sandal `±15°` (2 sandal) atau `-20°/0°/+20°` (3 sandal); tiap musuh maksimal terkena 1x saat meluncur pergi dan 1x saat kembali.
- **`ketapel`:** `pierce N` berarti peluru menembus maksimal `N` musuh sebelum hilang; sudut sebar multi-shot `±10°` (2 peluru) atau `-12°/0°/+12°` (3 peluru); jika belum ada musuh di arena, menembak searah `facingX`.
- **Knockback & Radius Hitbox:** Radius lingkaran: `player = 6px`, musuh 16×16 = `6px`, `pocong_merah = 8px`, `genderuwo = 13px`. Impuls knockback dasar `70 px/s` sesaat (resistansi `0.35x` untuk Mini-Boss, `0x` untuk Boss Genderuwo saat fase `CHARGING`/`SLAM`).

### 4.2 Empat Pasif Upgrade

| ID | Nama | Efek per Level (Lv 1 → Lv 5) |
| --- | --- | --- |
| `sendal_lari` | **Sendal Lari** | `+10%` Move Speed per level (maks `+50%`) |
| `kantong_magnet` | **Kantong Magnet** | `+25%` XP Pickup Radius per level (maks `+125%`) |
| `kopi_hitam` | **Kopi Hitam** | `+20` Max HP & langsung pulih `+25%` Max HP saat dipilih |
| `refleks_ronda` | **Refleks Ronda** | `-9%` Weapon Cooldown per level (maks `-45%`) |

### 4.3 Aturan Kartu Level-Up & Fallback
- Rumus XP naik level: `xpRequired(level) = Math.floor(10 + (level - 1) * 8 + Math.pow(level - 1, 1.35) * 3)` (Level 1→2 butuh `10 XP`, Level 2→3 `21 XP`, Level 5→6 `61 XP` — terasa cepat di menit awal!).
- Saat naik level, game memilih **3 opsi unik acak** dari senjata/pasif yang level-nya `< 5`.
- **Fallback jika semua item sudah Max Level (atau sisa opsi `< 3`):** Slot kosong diisi opsi konsumsi unik hingga tetap tampil 3 kartu:
  - **Kopi Panas Pos Ronda** — Pulihkan `+35%` HP.
  - **Bonus Semangat Ronda** — `+10%` Global Damage permanen untuk sisa sesi.
  - **Jamu Kuat Malam** — `+15` Max HP & langsung pulih `+15` HP.

---

## 5. Lini Masa Wave 5 Menit & Musuh

### 5.1 Katalog Musuh
| ID | Nama | Ukuran | Base HP | Speed / Perilaku | Contact Dmg | Drop XP |
| --- | --- | --- | --- | --- | --- | --- |
| `tuyul` | **Tuyul** | `16×16` | `18` | Lari lurus mengejar pemain (`54 px/s`), keroyokan | `8` | `2` (Hijau) |
| `pocong` | **Pocong** | `16×16` | `40` | Siklus lompat: `0.6s` diam lalu `0.35s` melesat `115 px/s` ke arah pemain | `14` | `5` (Biru) |
| `kuntilanak` | **Kuntilanak** | `16×16` | `55` | Melayang halus (`44 px/s`), menembakkan bola arwah lambat (`65 px/s`, radius `4px`, umur `3.5s`, `12 dmg`) tiap `3.2s` saat jarak `< 140px` | `12` | `8` (Biru) |
| `pocong_merah` | **Pocong Merah (Mini-Boss)** | `20×20` | `320` | Siklus lompat cepat (`0.45s` diam + `0.35s` dash `135 px/s`) + aura merah; mati menjatuhkan **Peti Ronda** (`+40 HP` & `50 XP`, diambil via overlap langsung radius `14px`) | `20` | Peti (`50 XP`) |
| `genderuwo` | **Boss Genderuwo** | `32×32` | `1400` | Boss Finale dengan HP Bar layar atas & 2 pola serangan bertelegraph | `24` | Kemenangan! |

### 5.2 Jadwal Eskalasi Wave (00:00 – 05:00)

| Waktu | Fase | Komposisi Spawn | Interval Spawn | Cap Musuh Aktif |
| --- | --- | --- | --- | --- |
| `00:00 – 01:00` | **Sepi Mulai Aneh** | 100% Tuyul | `1.10s` (1–2 ekor) | `35` |
| `01:00 – 02:00` | **Pagar Berderit** | 60% Tuyul, 40% Pocong | `0.85s` (2–3 ekor) | `65` |
| `02:00 – 03:30` | **Angin Malam Jumat** | 40% Tuyul, 35% Pocong, 25% Kuntilanak | `0.65s` (3–4 ekor) | `110` |
| `03:30 – 04:30` | **Horde Malam Jumat** | 35% Tuyul, 35% Pocong, 30% Kuntilanak + **1 Mini-Boss Pocong Merah** di `03:30` | `0.50s` (4–5 ekor) | `160` |
| `04:30+` | **BOSS: GENDERUWO!** | Bunyi kentongan + **Boss Genderuwo** muncul di pinggir layar + spawn pendukung pelan (50% Tuyul, 50% Pocong, cap `45`) | `1.60s` | `45 + Boss` |

### 5.3 Pola Serangan Boss Genderuwo
Boss menjalankan siklus berurutan yang selalu ber-telegraph jelas: **`Chase` → `Charge` → `Chase` → `Ground Slam`** (berulang):
1. **Chase (`3.0s`):** Berjalan mengejar pemain (`46 px/s`).
2. **Telegraph & Charge (`0.7s` warning + `0.6s` dash):** Garis merah pixel berkedip ke arah posisi pemain saat awal telegraph, lalu Genderuwo menerjang cepat (`175 px/s`).
3. **Telegraph & Ground Slam (`0.8s` warning + `0.2s` shockwave):** Lingkaran merah radius `52px` membesar di sekitar Genderuwo, lalu menghantam tanah (memberi `26 dmg` jika pemain di dalam radius + *screen shake*).

---

## 6. Sistem XP Gem & Anti-Lag Merging

- Setiap musuh kalah menjatuhkan XP Gem (Hijau `2 XP`, Biru `5–8 XP`, Emas `25+ XP`) dengan animasi pantul kecil.
- Saat jarak pemain `<= pickupRadius`, gem melesat tertarik ke pemain (efek magnet memuaskan + pitch blip XP naik bertingkat).
- **Gem Merging Rule:** Jika jumlah gem di tanah melebihi `120` buah, 20 gem tertua yang berada **di luar radius magnet pemain** digabung menjadi 1 **Gem Emas** bernilai total XP mereka di posisi rata-ratanya — menjaga `src/core/` tetap independen dari ukuran viewport & FPS selalu 60 tanpa menghilangkan satu poin XP pun.
