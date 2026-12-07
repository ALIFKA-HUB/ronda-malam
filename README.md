# Ronda Malam! — 2D 16-bit Pixel Art Arena Survivor

Game aksi 2D *top-down pixel art* bergaya *bullet-heaven / roguelite arena survivor* (terinspirasi *Vampire Survivors* & *Brotato*) bertema **Horor-Komedi Pos Ronda Nusantara**. Dirender tajam pada resolusi virtual **`320×180`** (*nearest-neighbor*), sprite 16×16 & 32×32 di-compile dari matriks pixel + audio 8-bit **Web Audio API**, dengan *pure game logic* (`src/core/`) terpisah total dari Canvas 2D.

---

## Ringkasan Cepat

- **Genre:** 2D Pixel Art Arena Survivor (*Tight 5-Minute Run* + Final Boss **Genderuwo**)
- **Tema:** Malam hangat Pos Ronda Nusantara (Pak Hansip, Mbak Jamu, Anak Kos vs Tuyul, Pocong, Kuntilanak, Mini-Boss Pocong Merah & Boss Genderuwo)
- **Build System:** 4 senjata auto-attack (`Pentungan Orbit`, `Aura Garam & Jamu`, `Sandal Terbang Boomerang`, `Senter/Ketapel`) + 4 pasif upgradeable (`Lv 1–5`)
- **Platform & Kontrol:** Desktop (`WASD` / `Arrow`, `1`/`2`/`3` level-up, `P`/`Esc` Pause, `M` Mute) + Mobile (Floating Virtual Joystick & Tap kartu)
- **Tech Stack:** Vite + TypeScript + HTML5 Canvas 2D (`320×180` crisp scaling) + Vitest
- **Penyimpanan:** `localStorage` (`ronda_malam_save_v1`)

---

## Struktur Proyek & Indeks Dokumen

```text
ronda-malam/
├── README.md                          # Dokumen ini
├── docs/
│   ├── 00-STANDARDS.md                # Standar arsitektur, game loop, audio, UI & testing
│   ├── 01-PRD.md                      # Visi produk, 3 karakter starter, scope MVP & non-goals
│   ├── 02-GDD.md                      # Core loop, 4 senjata, 4 pasif, wave 5 menit & Boss
│   ├── 03-ART-AND-UI.md               # Aturan pixel 320x180, palet 16-bit, sprite matrix & UI
│   ├── 04-ARCHITECTURE.md             # Pendekatan teknis, spatial hash grid, state machine & tipe data
│   ├── 05-QA-AND-EDGE-CASES.md        # Matriks edge case, performa 200+ entity & QA plan
│   └── 06-IMPLEMENTATION-PLAN.md      # (Dibuat lewat skill writing-plans sebelum ngoding)
└── src/                               # (Dibangun di fase implementasi)
```

### Indeks Dokumen
0. [00-STANDARDS.md](docs/00-STANDARDS.md)
1. [01-PRD.md](docs/01-PRD.md)
2. [02-GDD.md](docs/02-GDD.md)
3. [03-ART-AND-UI.md](docs/03-ART-AND-UI.md)
4. [04-ARCHITECTURE.md](docs/04-ARCHITECTURE.md)
5. [05-QA-AND-EDGE-CASES.md](docs/05-QA-AND-EDGE-CASES.md)

---

## Langkah Selanjutnya

1. Review dokumen `docs/00..05.md`.
2. Jalankan skill **`writing-plans`** untuk menulis `docs/06-IMPLEMENTATION-PLAN.md`.
3. Bangun proyek Vite + TypeScript + Canvas 2D + Vitest langsung di root folder ini hingga lolos seluruh checklist `05-QA-AND-EDGE-CASES.md`.
