# 05 — QA, Edge Cases & Verification Plan: **Ronda Malam!**

Dokumen ini mendefinisikan matriks *edge case*, strategi unit test otomatis (Vitest), target performa horde, dan checklist verifikasi visual sebelum **Ronda Malam!** dinyatakan selesai (MVP Lock).

---

## 1. Matriks Edge Cases & Penanganannya

| Kategori | Skenario Edge Case | Perilaku yang Diharapkan | Modul Penanggung Jawab |
| --- | --- | --- | --- |
| **Combat Fairness** | Pemain dikerubungi 10 Tuyul sekaligus | Setelah 1 hit masuk, `invulnTimer = 0.50s` aktif sehingga 9 Tuyul lain tidak mengurangi HP dalam frame yang sama | `core/gameEngine.ts` |
| **Enemy Stacking** | 30 Tuyul mengejar dari arah sama sehingga menumpuk jadi 1 sprite | *Soft separation push* via `spatialHash.query()` mendorong musuh yang tumpang tindih sedikit menjauh sehingga gerombolan terlihat masif & terbaca | `core/gameEngine.ts` |
| **Spawn Safety** | Musuh muncul tepat di atas kepala pemain (termasuk saat pemain berada di pojok arena) | `waveDirector` menggunakan **angle rejection/resampling** pada cincin `190–230 px` hingga mendapatkan koordinat yang berada di dalam batas `[16, 1584] × [16, 1184]` sekaligus berjarak `>= 180 px` dari pemain (tidak boleh *blind-clamp* ke sudut) | `core/waveDirector.ts` |
| **Pos Ronda Collision** | Pemain atau musuh terdorong masuk ke dalam bangunan Pos Ronda | Resolusi lingkaran-vs-AABB mendorong entitas keluar sepanjang sumbu penetrasi terpendek | `core/gameEngine.ts` |
| **Multi Level-Up** | Pemain mengambil Peti Ronda (`50 XP`) dan langsung cukup naik 2 level sekaligus | `xp -= xpToNext` mempertahankan sisa XP; setelah pemain memilih kartu Level N, tick berikutnya langsung memicu Modal Level N+1 tanpa kehilangan XP | `core/upgradeSystem.ts` |
| **All Max Upgrades** | Semua 4 senjata & 4 pasif sudah Level 5 di menit ke-4 | Generator kartu tidak crash atau menampilkan modal kosong; 3 slot otomatis diisi opsi unik `Kopi Panas (+35% HP)`, `Semangat Ronda (+10% Dmg)`, dan `Jamu Kuat (+15 Max HP & Heal)` | `core/upgradeSystem.ts` |
| **Boss Overtime** | Waktu mencapai `05:00` tapi HP Boss Genderuwo tersisa 20% | Timer lanjut menghitung (*overtime*), tidak memaksa Game Over; **Victory** terpicu murni ketika `boss.hp <= 0` | `core/gameEngine.ts` |
| **Horde Gem Flood** | Ratusan hantu mati meninggalkan 200+ XP Gem | Saat `gems.length > 120`, 20 gem tertua di luar radius magnet pemain digabung menjadi 1 Gem Emas dengan total nilai XP tetap 100% akurat | `core/gameEngine.ts` |
| **Mobile Joystick** | Jari keluar dari area browser atau dua jari menyentuh layar saat Level-Up muncul | State `LEVEL_UP` / `PAUSED` langsung me-reset vektor input ke `(0, 0)` dan melacak hanya `activePointerId` pertama | `ui/inputController.ts` |
| **Tab Switch / Lag** | User pindah tab saat Boss sedang *Charge* | `visibilitychange` memindah state `PLAYING -> PAUSED` + `dt` di-clamp `<= 0.05s` | `main.ts` + `core/gameEngine.ts` |
| **Safari OffscreenCanvas** | Browser lama belum mendukung `OffscreenCanvas` penuh | `spriteCompiler.ts` memakai `document.createElement('canvas')` sebagai fallback universal yang bekerja di semua browser | `render/spriteCompiler.ts` |
| **Storage Rusak** | `ronda_malam_save_v1` rusak/diblokir | Fallback aman ke rekor kosong tanpa menghentikan permainan | `core/saveStore.ts` |

---

## 2. Rencana Pengujian Otomatis (`Vitest`)

Seluruh test berjalan di Node tanpa browser (`npm run test`):

1. **`spatialHash.test.ts`:**
   - Insert `250` entitas acak, verifikasi `query(x, y, radius)` mengembalikan 100% entitas yang masuk radius (dibandingkan dengan brute-force) tanpa kehilangan satu pun.
2. **`waveDirector.test.ts`:**
   - Uji progresi timestamp `0s`, `65s`, `130s`, `210s` (Mini-Boss Pocong Merah muncul tepat 1 kali), dan `270s` (Boss Genderuwo muncul tepat 1 kali + memancarkan `BOSS_SPAWN` event).
   - Pastikan seluruh posisi spawn selalu berjarak `>= 180px` dari pemain dan berada di dalam `[16, 1584] × [16, 1184]`.
3. **`upgradeSystem.test.ts`:**
   - Verifikasi selalu menghasilkan 3 kartu unik selama item `< Lv5` masih tersedia.
   - Verifikasi level item tidak pernah melebihi `5`.
   - Verifikasi fallback 3 kartu unik (`CONSUMABLE_HEAL`, `CONSUMABLE_DAMAGE`, `CONSUMABLE_MAX_HP`) saat semua item sudah Max Level.
   - Verifikasi sisa XP berlebih (*carry-over*) dari Peti Ronda memicu level-up berturut-turut dengan benar.
4. **`gameEngine.test.ts`:**
   - Uji `i-frames` (2 tabrakan dalam `0.1s` hanya mengurangi HP sekali).
   - Uji ke-4 senjata (`pentungan`, `aura_garam`, `sandal`, `ketapel`) mengurangi HP musuh & menghasilkan event `HIT_ENEMY` / `ENEMY_KILLED`.
   - Uji **Gem Merging**: spawn 150 gem bernilai `2 XP` (total `300 XP`) -> pastikan jumlah gem turun `<= 120` namun total sum XP tetap tepat `300`.
   - Uji **Victory Flow**: bunuh Boss Genderuwo -> state berubah ke `VICTORY`, `totalWins` bertambah `1`.
   - Uji **Performance Sanity:** jalankan 600 tick simulasi dengan 200 musuh + 4 senjata aktif dan pastikan waktu rata-rata simulasi core `< 4ms/tick` (menjaga budget `< 6ms/frame` termasuk render di browser).
5. **`saveStore.test.ts`:**
   - Uji update `bestSurvivalSeconds`, `totalWins`, `bestKills`, serta fallback saat JSON korup atau `localStorage` throw error.

---

## 3. Checklist Verifikasi Browser (Manual / Automated UI Check)

- [ ] **Pixel Crispness Check:** Periksa di Desktop (`1280x720`) dan Mobile (`390x844`): sprite 16×16 & 32×32 terlihat tajam bergerigi (*nearest-neighbor*), tanpa efek blur atau tepi bergetar saat kamera bergerak.
- [ ] **3 Starter Characters:** Coba mulai sesi dengan Pak Hansip, Mbak Jamu, dan Anak Kos — verifikasi sprite, HP awal, dan senjata awal masing-masing sesuai spec.
- [ ] **Level-Up Flow:** Kumpulkan XP sampai naik level; pastikan game benar-benar berhenti (musuh & timer diam), kartu bisa dipilih via klik maupun tombol `1/2/3`, dan efek upgrade langsung terasa.
- [ ] **Mobile Virtual Joystick:** Simulasi touch drag di viewport mobile; verifikasi joystick muncul di titik jari, karakter bergerak halus 360°, dan tidak memicu scroll browser.
- [ ] **Boss Genderuwo & Victory:** Verifikasi bunyi kentongan & HP Bar Boss muncul di menit `04:30`, telegraph serangan merah terlihat jelas, dan mengalahkan Boss memunculkan layar **VICTORY** + menyimpan `totalWins`.
- [ ] **Audio & Mute:** Verifikasi pitch blip XP naik saat mengambil banyak gem beruntun, SFX tidak pecah (*clipping*), dan Mute persisten setelah reload.
