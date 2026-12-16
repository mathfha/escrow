# PRD: Escrow dApp (Stellar / Soroban)

Project belajar: escrow on-chain di Stellar testnet + frontend yang connect ke Freighter. Tujuannya paham Soroban end-to-end dan punya bahan portofolio, bukan produk production.

## Cara main
Buyer mengunci dana di contract. Dana cair ke seller kalau buyer konfirmasi, atau balik ke buyer kalau seller mengembalikan atau deadline lewat.

## Pengguna
- **Buyer**: buat escrow, release, refund setelah deadline.
- **Seller**: terima dana, bisa refund sukarela ke buyer.

## Fitur MVP
1. Buat escrow: seller, token, jumlah, deadline. Dana langsung terkunci.
2. Release: buyer melepas dana ke seller.
3. Refund oleh seller: kapan saja selama status Funded.
4. Refund oleh buyer: hanya setelah deadline lewat.
5. Siapa pun bisa lihat detail dan status escrow.
6. UI: connect Freighter, form buat escrow, daftar escrow saya, tombol aksi sesuai peran dan status.

## Di luar MVP
Arbiter/sengketa, milestone, indexer riwayat, notifikasi, mainnet.

## Kriteria selesai
- Semua test di `CONTRACT_SPEC.md` lolos
- Ter-deploy di testnet
- Alur create → release dan create → refund jalan dari UI
- README berisi cara menjalankan dari nol

## Batasan
Testnet saja. Satu token per escrow (token contract standar Soroban). Tanpa backend server.

## Tech stack
| Lapisan | Pilihan |
|---|---|
| Contract | Rust + `soroban-sdk` (`no_std`) |
| CLI | Stellar CLI (build, deploy, invoke, generate bindings) |
| Network | Stellar Testnet + Friendbot |
| Frontend | Vite + React + TypeScript + Tailwind |
| Wallet | Freighter (`@stellar/freighter-api`) |
| Client | `@stellar/stellar-sdk` + generated TS bindings |
| Hosting | Vercel / Netlify (frontend saja) |

Versi library dan cara install: ikuti dokumentasi resmi (developers.stellar.org), jangan tebak. Catat versi final di sini setelah setup:
- Rust: `1.100.1` (target `wasm32v1-none`)
- soroban-sdk: `30.0.0` (sesuai Testnet protocol `30`)
- Stellar CLI: `30.0.1`
- Node: `v20.19.2`
- stellar-sdk: `17.5.0` (`@stellar/stellar-sdk`)

## Arsitektur
```
Browser (React + TS)
   | connect & sign
Freighter
   | transaksi
Soroban RPC (testnet)
   |
Escrow contract <-- transfer --> Token contract
```

Alur:
- **create**: buyer tanda tangan → contract tarik dana ke address contract → simpan escrow, status `Funded`.
- **release**: buyer tanda tangan → cek `Funded` → kirim ke seller → `Released`.
- **refund_by_seller**: seller tanda tangan → cek `Funded` → balik ke buyer → `Refunded`.
- **refund_by_buyer**: buyer tanda tangan → cek `Funded` dan deadline lewat → balik ke buyer → `Refunded`.

Keputusan desain:
- Dana dikunci saat `create`, tidak ada tahap fund terpisah.
- Escrow di persistent storage per id, counter di instance storage.
- Status berupa enum, bukan boolean.

Struktur folder (frontend dan contract digabung di root `escrow/`):
```
escrow/
├── AGENTS.md
├── Cargo.toml
├── package.json
├── index.html
├── docs/
├── contracts/escrow/src/{lib.rs, types.rs, storage.rs, test.rs}
├── src/{bindings, lib, components, pages}
└── scripts/
```

## Aturan agent
- Baca semua file di `docs/` dulu. Kerjakan satu task dari `TASKS.md` per giliran.
- Spec kurang jelas atau bentrok dengan kode: tanya, jangan nebak. Jangan ubah `CONTRACT_SPEC.md` tanpa persetujuan.
- Jelasin singkat kenapa kodenya begitu, aku mau belajar Rust dan Soroban.
- Tulis test bareng kode. Jangan hapus test gagal biar hijau.
- Jalankan build dan test sebelum bilang "sudah jalan". Kalau belum bisa dijalankan, bilang.
- Jangan ngarang API SDK/CLI. Ragu: cek dokumentasi resmi atau MCP stellar-docs.
- Jangan hardcode secret key atau seed phrase. Jangan nambah fitur di luar MVP.
- Frontend: TypeScript strict, angka token pakai `bigint`, pakai generated bindings, testnet saja.
- Bahasa komunikasi: Indonesia santai, langsung ke inti.
