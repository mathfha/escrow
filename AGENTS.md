# AGENTS.md

## Dokumen referensi
- `docs/PRD.md` — tujuan, fitur MVP, arsitektur, tech stack
- `docs/CONTRACT_SPEC.md` — sumber kebenaran contract (tipe data, fungsi, keamanan, event, test)
- `docs/DESIGN.md` — aturan UI/UX, token warna, tipografi, layout
- `docs/TASKS.md` — daftar task berurutan per fase

## Aturan agent
- Baca semua file di `docs/` dulu. Kerjakan satu task dari `TASKS.md` per giliran.
- Spec kurang jelas atau bentrok dengan kode: tanya, jangan nebak. Jangan ubah `CONTRACT_SPEC.md` tanpa persetujuan.
- Jelasin singkat kenapa kodenya begitu, aku mau belajar Rust dan Soroban.
- Tulis test bareng kode. Jangan hapus test gagal biar hijau.
- Jalankan build dan test sebelum bilang "sudah jalan". Kalau belum bisa dijalankan, bilang.
- Jangan ngarang API SDK/CLI. Ragu: cek dokumentasi resmi atau MCP `stellar-docs`.
- Jangan hardcode secret key atau seed phrase. Jangan nambah fitur di luar MVP.
- Frontend: TypeScript strict, angka token pakai `bigint`, pakai generated bindings, testnet saja.
- Bahasa komunikasi: Indonesia santai, langsung ke inti.
