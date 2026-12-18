# Tasks

## Fix metadata token custom

- [x] Tambahkan pembacaan metadata token custom di `src/lib/escrowClient.ts`:
  - Simulasikan pemanggilan read-only `decimals()` dan `symbol()` pada kontrak token.
  - Validasi nilai hasil RPC; propagasikan error jika kontrak tidak menyediakan metadata valid.
  - Jangan gunakan nilai default `7` desimal atau `"TOKEN"` saat metadata gagal dibaca.
- [x] Integrasikan metadata ke alur token custom di `CreateEscrowPage.tsx`:
  - Muat metadata saat alamat token custom berubah dan tampilkan status loading/error.
  - Pastikan respons dari alamat token sebelumnya tidak menimpa pilihan terbaru.
  - Gunakan desimal aktual untuk parsing, validasi saldo, preview, dan jumlah `bigint` yang dikirim.
  - Cegah submit selama metadata belum berhasil dimuat atau tidak valid.
- [x] Pastikan metadata tersedia untuk escrow yang baru dibuat dan escrow yang dimuat ulang:
  - Gunakan metadata token preset yang sudah diketahui.
  - Ambil metadata untuk token lain dan cache berdasarkan alamat token agar nominal dashboard/detail tidak salah skala.
  - Jika metadata tidak tersedia, jangan tampilkan nominal dengan asumsi desimal tertentu; tampilkan kondisi tidak diketahui dengan jelas.
- [x] Tambahkan test untuk pembacaan metadata, error/hasil tidak valid, token dengan 6/8/18 desimal, perubahan token saat fetch berlangsung, dan tampilan escrow custom.
- [x] Verifikasi dengan `npm run test` dan `npm run build`.

## 3. Jaga data escrow sampai deadline

- [ ] Tentukan kebijakan masa escrow yang didukung:
  - Pilih batas maksimum deadline yang lebih pendek dari TTL persistent beserta safety buffer; atau
  - Perpanjang TTL entry escrow setidaknya sampai deadline ditambah safety buffer, dengan batas maksimum TTL jaringan.
- [ ] Implementasikan kebijakan di `contracts/escrow/src/lib.rs` dan `contracts/escrow/src/storage.rs`:
  - Validasi deadline saat `create()` agar escrow tidak bisa dibuat dengan masa aktif data yang tidak terjamin.
  - Jika TTL dinamis dipilih, perpanjang TTL saat entry dibuat dan saat dibaca/digunakan, termasuk jalur `get_escrow`, release, dan refund.
  - Tambahkan error contract yang sesuai dan jaga error code yang sudah ada tetap stabil.
- [ ] Tambahkan test batas deadline, deadline maksimum yang diterima/ditolak, serta kelangsungan baca dan klaim refund setelah waktu berlalu mendekati deadline.
- [ ] Jalankan `cargo test` dan `stellar contract build --package escrow`; bila ABI/error berubah, regenerasi bindings dan dokumentasikan kebutuhan deploy contract baru.

## 4. Tolak token dengan transfer tidak tepat

- [ ] Di `contracts/escrow/src/lib.rs`, baca saldo token contract sebelum dan sesudah `transfer()` pada `create()`.
- [ ] Pastikan delta saldo tepat sama dengan `amount`; jika tidak, kembalikan error contract baru tanpa menyimpan escrow atau menaikkan counter.
- [ ] Pastikan kegagalan/mismatch membatalkan seluruh transaksi secara atomik sehingga transfer parsial tidak tertinggal.
- [ ] Tambahkan test token fee-on-transfer yang menerima transfer tetapi mengkreditkan kurang dari nominal, serta test token standar dengan transfer 1:1 tetap berhasil.
- [ ] Jalankan `cargo test` dan `stellar contract build --package escrow`; regenerasi bindings bila ABI/error berubah dan rencanakan deploy contract baru.

## 5. Rapikan kode lama, deadline picker, dan setup lokal

- [ ] Verifikasi referensi `EscrowTable`, `EscrowInspector`, dan `NetworkWarning` sebelum menghapus komponen yang benar-benar tidak dipakai; jangan hapus `LockedSummaryCard` atau ekspor lain yang masih digunakan.
- [ ] Samakan bahasa UI yang masih berbahasa Indonesia dengan bahasa Inggris di halaman aktif, atau pastikan komponen yang tidak terpakai dihapus setelah referensinya diverifikasi.
- [ ] Perbaiki pemilihan tanggal hari ini di `DeadlinePicker.tsx`: default jam harus tetap berada di masa depan saat waktu sekarang 23:xx, tidak berputar ke 00:xx hari yang sama.
- [ ] Tambahkan test untuk memilih hari ini pada jam 23:xx dan pastikan deadline hasilnya tidak lewat; pertahankan perilaku saat memilih tanggal mendatang dan saat mengubah jam/menit.
- [ ] Verifikasi setup lokal dari checkout bersih: pasang dependency jika belum tersedia, salin `.env.example` ke `.env.local`, lalu pastikan contract ID/RPC Testnet terbaca dan `npm run dev` berjalan pada mode yang dimaksud.
- [ ] Perjelas bahwa tanpa `VITE_ESCROW_CONTRACT_ID`, aplikasi memakai fixture Preview; README sudah memiliki langkah setup dasar, jadi perbarui hanya bagian yang terbukti kurang atau tidak akurat.
- [ ] Selesaikan ketidaksesuaian dokumentasi: `AGENTS.md` merujuk dokumen `docs/` yang tidak tersedia. Pulihkan dokumen yang benar-benar diperlukan dari sumber otoritatif atau perbarui rujukannya; jangan mengarang spec contract.
- [ ] Jangan commit `node_modules/` atau `.env.local`; verifikasi setup dengan `npm run test` dan `npm run build`, lalu jalankan `npm run dev` dengan konfigurasi lokal Testnet yang benar.
