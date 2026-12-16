# Tasks

Berurutan. Satu task selesai dan dites, baru lanjut.

## Fase 0: Setup
- [x] Install Rust + target wasm sesuai dokumentasi terbaru
- [x] Install Stellar CLI
- [x] Buat identity testnet + danai lewat Friendbot
- [x] Init workspace contract
- [x] Catat versi di `PRD.md`

## Fase 1: Warm-up
- [x] Contract counter: simpan dan baca angka, deploy testnet, invoke dari CLI

## Fase 2: Contract escrow
- [x] `types.rs` (Status, Escrow, DataKey, Error)
- [x] `create` + test
- [x] `get_escrow` + test
- [x] `release` + test
- [x] `refund_by_seller` + test
- [x] `refund_by_buyer` + test (manipulasi waktu ledger di test)
- [x] Event dan TTL extend
- [x] Semua test di `CONTRACT_SPEC.md` lolos
- [x] Deploy testnet, coba alur lewat CLI

## Fase 3: Frontend (ikuti `DESIGN.md`)
- [x] Scaffold Vite + React + TS + Tailwind, pasang token dari `DESIGN.md`
- [x] Generate TS bindings dari contract
- [x] Connect Freighter + cek network testnet
- [x] Halaman Create
- [x] Halaman Dashboard
- [x] Halaman Detail + tombol aksi
- [x] Error mapping, loading, empty state

## Fase 4: Penutup
- [x] Tes end-to-end di testnet
- [x] README: cara jalanin dari nol
- [ ] Deploy frontend
- [ ] Screenshot / video demo buat portofolio
