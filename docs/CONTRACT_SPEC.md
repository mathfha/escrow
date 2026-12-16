# Contract Spec

Sumber kebenaran buat contract. Kode beda dengan dokumen ini: tanya dulu, jangan diam-diam ubah.

## Tipe data
```rust
#[contracttype]
pub enum Status { Funded, Released, Refunded }

#[contracttype]
pub struct Escrow {
    pub buyer: Address,
    pub seller: Address,
    pub token: Address,
    pub amount: i128,
    pub deadline: u64,   // timestamp ledger (detik)
    pub status: Status,
}

#[contracttype]
pub enum DataKey {
    Counter,       // instance storage
    Escrow(u64),   // persistent storage
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotFound = 1,
    InvalidAmount = 2,
    InvalidDeadline = 3,
    InvalidStatus = 4,
    NotAuthorized = 5,
    DeadlineNotReached = 6,
    SameParty = 7,
}
```

## Fungsi

**`create(buyer, seller, token, amount, deadline) -> u64`**
- `buyer.require_auth()`
- `amount <= 0` → `InvalidAmount`
- `deadline <= timestamp sekarang` → `InvalidDeadline`
- `buyer == seller` → `SameParty`
- Transfer `amount` dari buyer ke address contract via `token::Client`
- Ambil id dari `Counter`, naikkan, simpan Escrow status `Funded`, extend TTL
- Emit `created`, return id

**`release(id)`**
- `NotFound` kalau tidak ada. `escrow.buyer.require_auth()`
- Status harus `Funded`, kalau tidak `InvalidStatus`
- Ubah status dulu, baru transfer ke seller. Emit `released`

**`refund_by_seller(id)`**
- `escrow.seller.require_auth()`. Status harus `Funded`
- Ubah status → `Refunded`, transfer balik ke buyer. Emit `refunded`

**`refund_by_buyer(id)`**
- `escrow.buyer.require_auth()`. Status harus `Funded`
- Timestamp sekarang `>= deadline`, kalau belum `DeadlineNotReached`
- Ubah status → `Refunded`, transfer balik ke buyer. Emit `refunded`

**`get_escrow(id) -> Escrow`**: read-only, tanpa auth, `NotFound` kalau tidak ada.

## Aturan keamanan
1. Setiap fungsi yang mengubah state wajib `require_auth()` ke pihak yang tepat.
2. Cek status sebelum apa pun. `Released` / `Refunded` tidak boleh diproses lagi.
3. Ubah state sebelum transfer keluar.
4. Penerima dana selalu diambil dari data escrow tersimpan, bukan dari parameter.
5. Pakai `checked_*` untuk operasi angka.
6. Tidak ada fungsi debug atau backdoor admin.

## Event
| Event | Data |
|---|---|
| `created` | id, buyer, seller, amount |
| `released` | id |
| `refunded` | id |

## Test
Pakai test framework bawaan Soroban (`Env::default()`, `mock_all_auths()`, stellar asset contract buat token test). Cek dokumentasi buat API terbaru.

Happy path
- [ ] create: dana pindah ke contract, status `Funded`, id naik
- [ ] release: dana sampai ke seller, `Released`
- [ ] refund_by_seller: dana balik ke buyer, `Refunded`
- [ ] refund_by_buyer setelah deadline: dana balik, `Refunded`
- [ ] get_escrow mengembalikan data benar

Validasi
- [ ] amount 0 atau negatif → `InvalidAmount`
- [ ] deadline masa lalu → `InvalidDeadline`
- [ ] buyer == seller → `SameParty`

Skenario jahat
- [ ] Orang lain coba release atau refund → gagal auth
- [ ] release dua kali → `InvalidStatus`
- [ ] refund setelah release, release setelah refund → `InvalidStatus`
- [ ] refund_by_buyer sebelum deadline → `DeadlineNotReached`
- [ ] id tidak ada → `NotFound`
- [ ] Dua escrow tidak saling mempengaruhi
- [ ] Saldo contract = total dana escrow yang masih `Funded`
- [ ] Minimal satu test cek `env.auths()` memastikan auth diminta ke address yang benar
