# DESIGN.md

## Identitas & Arah Visual
Tema **Y2K Hyperpop x Neo-Retro Digital (Pink & Black)** untuk instrumen penyelesaian escrow di Stellar Testnet (Soroban):
- **Mode bawaan (Dark)**: kanvas hitam pekat (`#09080C`) dengan overlay garis CRT horizontal tipis dan dua glow radial pink lembut (`#FF4DA6`, 11–14% opacity); kartu utama matte jet black (`#110E14`) berbingkai `1.5px` neon pink (`#FF4DA6` / `#FF66B2`) dengan glow lembut saat hover/fokus; kartu sorotan (`Dana terkunci`, `Ringkasan escrow`, `Langkah berikutnya`) diblok warna bubblegum pink solid (`#FF4DA6` → `#FF66B2`) dengan teks hitam pekat (`#09080C`) dan badge pil putih bersih (`#FFFFFF`).
- **Mode terang (Toggle)**: kanvas blush putih (`#FFF5FA`), kartu putih berbingkai pink tegas (`#D61F7C`), tombol & kartu sorotan bubblegum pink solid (`#FF4DA6`) berteks hitam pekat (`#09080C`).
- **Alasan antislop (R-01, R-06, R-11, R-13, R-25)**:
  - **Palet 2 warna inti + putih** (Hitam `#09080C`/`#110E14` + Pink `#FF4DA6`/`#FF66B2` + Putih `#FFFFFF`), bebas kuning/hijau lama dan bebas gradien biru-ungu generik.
  - **Glow terukur**: hanya aktif pada hover/fokus `.y2k-card`, kartu sorotan `.y2k-highlight`, dan 2 glow ambient latar belakang.
  - **Kontras terverifikasi WCAG AA**: `#FFFFFF` vs `#09080C` (`19.9:1`), `#09080C` vs `#FF4DA6` (`6.5:1`), `#09080C` vs `#FF66B2` (`7.5:1`), `#FF66B2` vs `#110E14` (`7.1:1`), `#D8B8CC` vs `#110E14` (`10.5:1`).

## Tipografi
- **Display (logo `ESCROW`, judul halaman `DAFTAR ESCROW` / `BUAT ESCROW`, nominal besar `10.00 XLM`)**: `Silkscreen` (chunky pixel/bitmap) berwarna putih dengan offset bayangan pink `2px 2px 0px #FF4DA6` di atas hitam (atau offset putih halus di atas pink).
- **UI, navigasi, badge, alamat wallet, & isi**: `Space Mono` (`tabular-nums`), kapital dengan letter-spacing (`0.06em–0.08em`) pada tautan nav, tab, badge, dan tombol utama.

## Komponen & Bentuk
- Kartu utama: `rounded-2xl` (`16px`), blok dalam: `rounded-xl` (`12px`), input: `rounded-xl`, tombol utama: `rounded-xl` pink solid + teks hitam tebal kapital, tombol sekunder: transparan gelap + border pink `1.5px`.
- Badge pil `rounded-full`: `TESTNET`, `FUNDED`, `RELEASED`, `REFUNDED`, `KAMU BUYER`, `RINGKASAN ESCROW`, dengan aksen sudut pixel-sparkle 4-titik halus pada kartu sorotan.
