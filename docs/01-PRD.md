# 01 — Product Requirements Document (PRD): **Ronda Malam!**

> **Game 2 dari Nusantara Arcade** · 2D 16-bit Pixel Art Arena Survivor bertema Horor-Komedi Pos Ronda Nusantara.

---

## 1. Visi Produk & Tujuan

**Ronda Malam!** adalah game aksi 2D *top-down pixel art* bergaya *bullet-heaven / roguelite arena survivor* (terinspirasi *Vampire Survivors* & *Brotato*) berlatar kampung Indonesia di malam hari. Pemain berperan sebagai warga ronda yang menjaga Pos Ronda selama 5 menit dari gelombang hantu lokal yang lucu namun makin ramai, menaikkan level untuk meracik kombinasi senjata & pasif, hingga mengalahkan **Boss Genderuwo** di akhir sesi.

**Kenapa game ini dibuat:**
- **Pasangan kontras yang kohesif dengan Game 1:** Jika *Nyebrang!* adalah game 3D Voxel siang hari yang mengandalkan ketepatan *timing*, maka *Ronda Malam!* adalah game 2D Pixel Art malam hari yang mengandalkan pergerakan taktis dan sensasi *power fantasy* meracik build.
- **Autentik 16-bit Pixel Art tanpa beban aset:** Semua sprite disusun dalam matriks pixel 16×16 / 32×32 di-render pada resolusi virtual `320×180` (*nearest-neighbor*), menghasilkan tampilan retro tajam seketika tanpa menunggu unduhan spritesheet besar.
- **Sesi 5 Menit yang Tuntas:** Punya awal, eskalasi, klimaks Boss, dan layar **VICTORY** — ideal untuk dimainkan di jeda istirahat lewat browser Desktop maupun Mobile.

---

## 2. Target Pengguna & Platform

- **Target Pemain:** Penggemar game retro pixel art, *roguelite* ringan, dan pemain kasual yang menyukai progresi build cepat dalam sesi ~5 menit.
- **Platform Utama:**
  - **Desktop Browser** — Gerak dengan `WASD` / `Arrow Keys`, pilih kartu level-up dengan `1`/`2`/`3` atau klik mouse, `P`/`Esc` Pause, `M` Mute.
  - **Mobile Browser** — Gerak dengan **Floating Virtual Joystick** (sentuh dan geser di area mana saja di layar) + Tap langsung pada kartu upgrade.
- **Resolusi & Orientasi:** Dioptimalkan untuk rasio 16:9 (`320×180` virtual) dengan *letterbox* rapi atau *aspect-fit scaling* penuh di Desktop Landscape maupun Mobile Landscape/Portrait.

---

## 3. Ruang Lingkup MVP (v1.0)

### 3.1 Fitur Wajib (*In-Scope*)
1. **Tight 5-Minute Survival Run + Final Boss:**
   - Arena kampung malam berukuran `1600×1200` virtual px dengan Pos Ronda bercahaya hangat di tengah.
   - Eskalasi wave terstruktur selama 5 menit: **Tuyul** → **Pocong** → **Kuntilanak** → **Horde + Mini-Boss Pocong Merah** → **Boss Genderuwo** (muncul di `04:30`).
   - Kondisi menang (**VICTORY**) saat **Boss Genderuwo** berhasil dikalahkan.
2. **3 Karakter Starter (Terbuka Semua Sejak Awal di v1):**
   - **Pak Hansip** — HP tinggi (`120`) + `+10%` knockback, mulai dengan *Pentungan Orbit*.
   - **Mbak Jamu** — Gerak lincah (`78 px/s`), mulai dengan *Aura Garam & Jamu*.
   - **Anak Kos** — Cooldown lebih cepat (`-10%`) & magnet XP lebih luas (`+20%`), mulai dengan *Sandal Terbang Boomerang*.
3. **Sistem Roguelite Build (4 Senjata + 4 Pasif, masing-masing Level 1–5):**
   - **Senjata Auto-Attack:** *Pentungan Orbit*, *Aura Garam & Jamu*, *Sandal Terbang Boomerang*, *Senter/Ketapel Proyektil*.
   - **Pasif Upgrade:** *Sendal Lari* (+Speed), *Kantong Magnet* (+Pickup Radius), *Kopi Hitam* (+Max HP & Heal), *Refleks Ronda* (-Cooldown).
   - Tiap naik level, game *auto-pause* dan menyajikan **3 pilihan kartu acak** bergaya pixel.
4. **Visual 16-bit Crisp & Audio 8-bit Procedural:**
   - Resolusi virtual `320×180`, palet terbatas 16-bit, animasi 2-frame, *white hit-flash*, angka damage melayang, *screen shake*, dan cahaya obor pos ronda.
   - Web Audio API chiptune SFX (pentungan, sandal, ketapel, blip XP naik nada, fanfare level-up, kentongan *tok-tok-tok* saat Boss muncul).
5. **Rekor Lokal (`localStorage` — `ronda_malam_save_v1`):**
   - Menyimpan `bestSurvivalSeconds`, `totalWins`, `bestKills`, `lastCharacter`, dan `muted`.

### 3.2 Batasan Tegas (*Non-Goals* v1.0)
- Tidak ada toko meta-upgrade permanen antar-run (*gold shop* di menu).
- Tidak ada evolusi/gabungan senjata (*weapon evolution*), peta ganda, atau mode Endless terpisah di v1.
- Tidak ada sistem akun, backend, atau multiplayer co-op.
- Tidak ada file gambar PNG/spritesheet atau MP3 wajib dari server eksternal (seluruh sprite default di-compile dari matriks pixel di kode; format tetap mendukung ekspansi ke PNG di masa depan).

### 3.3 Anti-Goals (Yang Membuat Produk Gagal Meski Berjalan)
- **Pixel buram (*blurry upscaling*):** Canvas yang ter-smoothing browser sehingga hilang kesan pixel art-nya.
- **Mati seketika dalam 1 frame (*instant melt*):** Tanpa *invulnerability frames* (`i-frames`), disentuh 5 Tuyul sekaligus langsung menghabiskan HP dalam 50ms.
- **Lag saat Horde menit ke-3:** Pencarian tabrakan `O(n²)` atau ratusan XP gem di tanah membuat FPS jatuh di bawah 30.

---

## 4. Kriteria Sukses & Definition of Done (DoD)

| Metrik / Kriteria | Target Verifikasi |
| --- | --- |
| **Pixel Fidelity** | `imageSmoothingEnabled = false` + CSS `image-rendering: pixelated`; pixel tetap tajam pada zoom layar berapa pun. |
| **Performa Horde** | Simulasi `200` musuh + `50` proyektil + `120` XP gem berjalan `< 4ms/tick` pada benchmark core Node (`< 6ms/frame` total termasuk render) dan stabil `60 FPS` di Desktop. |
| **Complete Run Loop** | Sesi dapat diselesaikan dari Pilih Karakter → Naik Level & Upgrade → Boss Genderuwo Muncul → Layar Victory / Game Over → Main Lagi. |
| **Build & Test Hygiene** | `npx tsc --noEmit`, `npm run test`, dan `npm run build` lulus 100% tanpa error. |

---

## 5. Daftar Keputusan Default (*Design Calls*)

- **Semua 3 karakter starter langsung terbuka** di v1 agar pemain bisa langsung merasakan variasi gaya main sejak sesi pertama tanpa *grinding*.
- **Overtime saat Boss muncul:** Jika waktu melewati `05:00` namun Boss Genderuwo masih hidup, permainan berlanjut (*overtime*) hingga Boss tumbang (Victory) atau HP pemain habis (Game Over) — tidak ada kalah mendadak hanya karena waktu habis.
- **Auto-attack penuh (tanpa tombol tembak manual):** Memastikan permainan sama nyamannya di HP (1 ibu jari di joystick) maupun di PC.
