use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{params, Connection, OptionalExtension};

use crate::models::{EscrowStatus, IndexedEscrow};

const META_TOTAL_ON_CHAIN: &str = "total_on_chain";
const META_LAST_SYNCED_AT: &str = "last_synced_at";

#[derive(Clone)]
pub struct EscrowStore {
    conn: Arc<Mutex<Connection>>,
}

impl EscrowStore {
    pub fn open<P: AsRef<Path>>(path: P) -> Result<Self, String> {
        let conn = Connection::open(path).map_err(|e| format!("Gagal membuka SQLite: {e}"))?;
        conn.execute_batch("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;")
            .map_err(|e| format!("Gagal set PRAGMA SQLite: {e}"))?;
        let store = Self {
            conn: Arc::new(Mutex::new(conn)),
        };
        store.init_schema()?;
        Ok(store)
    }

    #[cfg(test)]
    pub fn open_in_memory() -> Result<Self, String> {
        let conn = Connection::open_in_memory()
            .map_err(|e| format!("Gagal membuka SQLite in-memory: {e}"))?;
        let store = Self {
            conn: Arc::new(Mutex::new(conn)),
        };
        store.init_schema()?;
        Ok(store)
    }

    fn init_schema(&self) -> Result<(), String> {
        let conn = self
            .conn
            .lock()
            .map_err(|_| "Lock SQLite rusak".to_string())?;
        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS escrows (
                id INTEGER PRIMARY KEY,
                buyer TEXT NOT NULL,
                seller TEXT NOT NULL,
                token TEXT NOT NULL,
                amount TEXT NOT NULL,
                deadline TEXT NOT NULL,
                status TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_escrows_buyer ON escrows (buyer, id DESC);
            CREATE INDEX IF NOT EXISTS idx_escrows_seller ON escrows (seller, id DESC);
            CREATE INDEX IF NOT EXISTS idx_escrows_status ON escrows (status);

            CREATE TABLE IF NOT EXISTS sync_meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            ",
        )
        .map_err(|e| format!("Gagal inisialisasi schema SQLite: {e}"))
    }

    pub async fn upsert_escrows(&self, items: Vec<IndexedEscrow>) -> Result<(), String> {
        if items.is_empty() {
            return Ok(());
        }
        let store = self.clone();
        tokio::task::spawn_blocking(move || {
            let mut conn = store
                .conn
                .lock()
                .map_err(|_| "Lock SQLite rusak".to_string())?;
            let tx = conn
                .transaction()
                .map_err(|e| format!("Gagal mulai transaksi SQLite: {e}"))?;
            let now = unix_now_secs();

            {
                let mut stmt = tx
                    .prepare(
                        "
                        INSERT INTO escrows (id, buyer, seller, token, amount, deadline, status, updated_at)
                        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                        ON CONFLICT(id) DO UPDATE SET
                            buyer = excluded.buyer,
                            seller = excluded.seller,
                            token = excluded.token,
                            amount = excluded.amount,
                            deadline = excluded.deadline,
                            status = excluded.status,
                            updated_at = excluded.updated_at
                        ",
                    )
                    .map_err(|e| format!("Gagal prepare upsert escrow: {e}"))?;

                for item in &items {
                    let id_i64 = i64::try_from(item.id)
                        .map_err(|_| format!("Escrow id terlalu besar untuk SQLite: {}", item.id))?;
                    stmt.execute(params![
                        id_i64,
                        item.buyer,
                        item.seller,
                        item.token,
                        item.amount.to_string(),
                        item.deadline.to_string(),
                        item.status.as_str(),
                        now,
                    ])
                    .map_err(|e| format!("Gagal menyimpan escrow #{}: {e}", item.id))?;
                }
            }

            tx.commit()
                .map_err(|e| format!("Gagal commit transaksi SQLite: {e}"))
        })
        .await
        .map_err(|e| format!("Task SQLite gagal: {e}"))?
    }

    pub async fn list_escrows(
        &self,
        wallet: Option<String>,
        limit: usize,
        offset: usize,
    ) -> Result<(Vec<IndexedEscrow>, u64), String> {
        let store = self.clone();
        tokio::task::spawn_blocking(move || {
            let conn = store
                .conn
                .lock()
                .map_err(|_| "Lock SQLite rusak".to_string())?;

            let limit_i64 = i64::try_from(limit).unwrap_or(100);
            let offset_i64 = i64::try_from(offset).unwrap_or(0);

            match wallet {
                Some(addr) => {
                    let total: i64 = conn
                        .query_row(
                            "SELECT COUNT(*) FROM escrows WHERE buyer = ?1 OR seller = ?1",
                            params![addr],
                            |row| row.get(0),
                        )
                        .map_err(|e| format!("Gagal hitung escrow wallet: {e}"))?;

                    let mut stmt = conn
                        .prepare(
                            "
                            SELECT id, buyer, seller, token, amount, deadline, status
                            FROM escrows
                            WHERE buyer = ?1 OR seller = ?1
                            ORDER BY id DESC
                            LIMIT ?2 OFFSET ?3
                            ",
                        )
                        .map_err(|e| format!("Gagal query escrow wallet: {e}"))?;

                    let rows = stmt
                        .query_map(params![addr, limit_i64, offset_i64], parse_escrow_row)
                        .map_err(|e| format!("Gagal baca baris escrow: {e}"))?;

                    let mut items = Vec::new();
                    for row in rows {
                        items.push(row.map_err(|e| format!("Gagal decode baris: {e}"))?);
                    }
                    Ok((items, total.max(0) as u64))
                }
                None => {
                    let total: i64 = conn
                        .query_row("SELECT COUNT(*) FROM escrows", [], |row| row.get(0))
                        .map_err(|e| format!("Gagal hitung total escrow: {e}"))?;

                    let mut stmt = conn
                        .prepare(
                            "
                            SELECT id, buyer, seller, token, amount, deadline, status
                            FROM escrows
                            ORDER BY id DESC
                            LIMIT ?1 OFFSET ?2
                            ",
                        )
                        .map_err(|e| format!("Gagal query semua escrow: {e}"))?;

                    let rows = stmt
                        .query_map(params![limit_i64, offset_i64], parse_escrow_row)
                        .map_err(|e| format!("Gagal baca baris escrow: {e}"))?;

                    let mut items = Vec::new();
                    for row in rows {
                        items.push(row.map_err(|e| format!("Gagal decode baris: {e}"))?);
                    }
                    Ok((items, total.max(0) as u64))
                }
            }
        })
        .await
        .map_err(|e| format!("Task SQLite gagal: {e}"))?
    }

    pub async fn get_by_id(&self, id: u64) -> Result<Option<IndexedEscrow>, String> {
        let store = self.clone();
        tokio::task::spawn_blocking(move || {
            let conn = store
                .conn
                .lock()
                .map_err(|_| "Lock SQLite rusak".to_string())?;
            let id_i64 = i64::try_from(id).map_err(|_| "ID terlalu besar".to_string())?;
            conn.query_row(
                "SELECT id, buyer, seller, token, amount, deadline, status FROM escrows WHERE id = ?1",
                params![id_i64],
                parse_escrow_row,
            )
            .optional()
            .map_err(|e| format!("Gagal ambil escrow #{id}: {e}"))
        })
        .await
        .map_err(|e| format!("Task SQLite gagal: {e}"))?
    }

    /// Mengembalikan semua ID yang sudah ada di SQLite (untuk melompati ID final yang
    /// tidak perlu di-polling lagi) dan ID yang masih berstatus `Funded`.
    pub async fn get_sync_plan_state(&self) -> Result<(Vec<u64>, Vec<u64>), String> {
        let store = self.clone();
        tokio::task::spawn_blocking(move || {
            let conn = store
                .conn
                .lock()
                .map_err(|_| "Lock SQLite rusak".to_string())?;
            let mut stmt = conn
                .prepare("SELECT id, status FROM escrows ORDER BY id ASC")
                .map_err(|e| format!("Gagal query sync state: {e}"))?;

            let rows = stmt
                .query_map([], |row| {
                    let id: i64 = row.get(0)?;
                    let status: String = row.get(1)?;
                    Ok((id as u64, status))
                })
                .map_err(|e| format!("Gagal iterasi sync state: {e}"))?;

            let mut existing = Vec::new();
            let mut active = Vec::new();
            for row in rows {
                let (id, status) = row.map_err(|e| format!("Gagal baca sync state: {e}"))?;
                existing.push(id);
                if status == EscrowStatus::Funded.as_str() {
                    active.push(id);
                }
            }
            Ok((existing, active))
        })
        .await
        .map_err(|e| format!("Task SQLite gagal: {e}"))?
    }

    pub async fn set_sync_meta(&self, total_on_chain: u64, last_synced_at: i64) -> Result<(), String> {
        let store = self.clone();
        tokio::task::spawn_blocking(move || {
            let conn = store
                .conn
                .lock()
                .map_err(|_| "Lock SQLite rusak".to_string())?;
            conn.execute(
                "INSERT INTO sync_meta (key, value) VALUES (?1, ?2)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                params![META_TOTAL_ON_CHAIN, total_on_chain.to_string()],
            )
            .map_err(|e| format!("Gagal simpan meta total_on_chain: {e}"))?;
            conn.execute(
                "INSERT INTO sync_meta (key, value) VALUES (?1, ?2)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                params![META_LAST_SYNCED_AT, last_synced_at.to_string()],
            )
            .map_err(|e| format!("Gagal simpan meta last_synced_at: {e}"))?;
            Ok(())
        })
        .await
        .map_err(|e| format!("Task SQLite gagal: {e}"))?
    }

    pub async fn get_health_stats(&self) -> Result<(u64, u64, Option<i64>), String> {
        let store = self.clone();
        tokio::task::spawn_blocking(move || {
            let conn = store
                .conn
                .lock()
                .map_err(|_| "Lock SQLite rusak".to_string())?;
            let indexed_count: i64 = conn
                .query_row("SELECT COUNT(*) FROM escrows", [], |row| row.get(0))
                .map_err(|e| format!("Gagal hitung indexed_count: {e}"))?;

            let total_on_chain: Option<String> = conn
                .query_row(
                    "SELECT value FROM sync_meta WHERE key = ?1",
                    params![META_TOTAL_ON_CHAIN],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|e| format!("Gagal baca total_on_chain: {e}"))?;

            let last_synced_at: Option<String> = conn
                .query_row(
                    "SELECT value FROM sync_meta WHERE key = ?1",
                    params![META_LAST_SYNCED_AT],
                    |row| row.get(0),
                )
                .optional()
                .map_err(|e| format!("Gagal baca last_synced_at: {e}"))?;

            Ok((
                total_on_chain.and_then(|v| v.parse::<u64>().ok()).unwrap_or(0),
                indexed_count.max(0) as u64,
                last_synced_at.and_then(|v| v.parse::<i64>().ok()),
            ))
        })
        .await
        .map_err(|e| format!("Task SQLite gagal: {e}"))?
    }
}

fn parse_escrow_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<IndexedEscrow> {
    let id_i64: i64 = row.get(0)?;
    let buyer: String = row.get(1)?;
    let seller: String = row.get(2)?;
    let token: String = row.get(3)?;
    let amount_str: String = row.get(4)?;
    let deadline_str: String = row.get(5)?;
    let status_str: String = row.get(6)?;

    let amount = amount_str.parse::<i128>().map_err(|err| {
        rusqlite::Error::FromSqlConversionFailure(4, rusqlite::types::Type::Text, Box::new(err))
    })?;
    let deadline = deadline_str.parse::<u64>().map_err(|err| {
        rusqlite::Error::FromSqlConversionFailure(5, rusqlite::types::Type::Text, Box::new(err))
    })?;
    let status = EscrowStatus::from_str_value(&status_str).map_err(|msg| {
        rusqlite::Error::FromSqlConversionFailure(
            6,
            rusqlite::types::Type::Text,
            std::io::Error::new(std::io::ErrorKind::InvalidData, msg).into(),
        )
    })?;

    Ok(IndexedEscrow {
        id: id_i64 as u64,
        buyer,
        seller,
        token,
        amount,
        deadline,
        status,
    })
}

pub fn unix_now_secs() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(id: u64, buyer: &str, seller: &str, status: EscrowStatus) -> IndexedEscrow {
        IndexedEscrow {
            id,
            buyer: buyer.to_string(),
            seller: seller.to_string(),
            token: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC".to_string(),
            amount: 100_000_000_000_000_000_000_000_i128, // melebihi i64::MAX untuk uji presisi i128
            deadline: 2_000_000_000,
            status,
        }
    }

    #[tokio::test]
    async fn upserts_queries_by_wallet_and_updates_status() {
        let store = EscrowStore::open_in_memory().expect("open memory db");
        let buyer = "GABC2X7Q4L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2AX7QD";
        let seller = "GDR4M2X7Q5L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2K7MP";
        let other = "GB7Q3L7N5P2V7W4Y6B2C7D3F5H7J7K2M4N6P7Q2R2S4T6U7W2X3AN2VT";

        store
            .upsert_escrows(vec![
                sample(1, buyer, seller, EscrowStatus::Funded),
                sample(2, other, seller, EscrowStatus::Released),
                sample(3, other, other, EscrowStatus::Funded),
            ])
            .await
            .unwrap();

        let (buyer_rows, buyer_total) = store
            .list_escrows(Some(buyer.to_string()), 50, 0)
            .await
            .unwrap();
        assert_eq!(buyer_total, 1);
        assert_eq!(buyer_rows[0].id, 1);
        assert_eq!(
            buyer_rows[0].amount,
            100_000_000_000_000_000_000_000_i128
        );

        let (seller_rows, seller_total) = store
            .list_escrows(Some(seller.to_string()), 50, 0)
            .await
            .unwrap();
        assert_eq!(seller_total, 2);
        assert_eq!(seller_rows.iter().map(|e| e.id).collect::<Vec<_>>(), vec![2, 1]);

        // Update status id 1 ke Released lewat upsert
        store
            .upsert_escrows(vec![sample(1, buyer, seller, EscrowStatus::Released)])
            .await
            .unwrap();
        let updated = store.get_by_id(1).await.unwrap().unwrap();
        assert_eq!(updated.status, EscrowStatus::Released);

        let (existing, active) = store.get_sync_plan_state().await.unwrap();
        assert_eq!(existing, vec![1, 2, 3]);
        assert_eq!(active, vec![3]);
    }
}
