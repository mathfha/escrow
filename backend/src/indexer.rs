use std::collections::BTreeSet;
use std::sync::Arc;
use std::time::Duration;

use tokio::sync::Mutex;

use crate::db::{unix_now_secs, EscrowStore};
use crate::models::SyncSummary;
use crate::soroban::EscrowChainSource;

/// Menentukan ID mana yang harus diambil dari Soroban RPC:
/// 1. Semua ID dari `1..=total_on_chain` yang belum tersimpan di SQLite (termasuk yang > 100).
/// 2. Semua ID yang masih berstatus `Funded` di SQLite, karena statusnya masih bisa berubah
///    menjadi `Released` atau `Refunded`.
pub fn build_target_ids(
    total_on_chain: u64,
    existing_ids: &[u64],
    active_funded_ids: &[u64],
) -> Vec<u64> {
    let existing_set: BTreeSet<u64> = existing_ids.iter().copied().collect();
    let mut targets = BTreeSet::new();

    for id in 1..=total_on_chain {
        if !existing_set.contains(&id) {
            targets.insert(id);
        }
    }

    for &id in active_funded_ids {
        if id >= 1 && id <= total_on_chain {
            targets.insert(id);
        }
    }

    targets.into_iter().collect()
}

pub async fn sync_once(
    source: &dyn EscrowChainSource,
    store: &EscrowStore,
    sync_lock: &Mutex<()>,
) -> Result<SyncSummary, String> {
    let _guard = sync_lock.lock().await;

    let total_on_chain = source.fetch_counter().await?;
    let (existing_ids, active_ids) = store.get_sync_plan_state().await?;
    let target_ids = build_target_ids(total_on_chain, &existing_ids, &active_ids);

    let fetched = if target_ids.is_empty() {
        Vec::new()
    } else {
        source.fetch_escrows_by_ids(&target_ids).await?
    };

    let fetched_count = fetched.len();
    store.upsert_escrows(fetched).await?;

    let now = unix_now_secs();
    store.set_sync_meta(total_on_chain, now).await?;

    Ok(SyncSummary {
        total_on_chain,
        fetched_count,
        last_synced_at: now,
    })
}

pub fn spawn_indexer_loop(
    source: Arc<dyn EscrowChainSource>,
    store: EscrowStore,
    sync_lock: Arc<Mutex<()>>,
    interval_secs: u64,
) {
    tokio::spawn(async move {
        let mut ticker = tokio::time::interval(Duration::from_secs(interval_secs));
        loop {
            ticker.tick().await;
            match sync_once(source.as_ref(), &store, &sync_lock).await {
                Ok(summary) => {
                    if summary.fetched_count > 0 {
                        println!(
                            "[indexer] synced {} escrow(s); total_on_chain={}",
                            summary.fetched_count, summary.total_on_chain
                        );
                    }
                }
                Err(err) => {
                    eprintln!("[indexer] sync error: {err}");
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{EscrowStatus, IndexedEscrow};
    use crate::soroban::BoxFuture;
    use std::collections::HashMap;
    use std::sync::Mutex as StdMutex;

    struct MockChain {
        counter: StdMutex<u64>,
        escrows: StdMutex<HashMap<u64, IndexedEscrow>>,
        requested_batches: StdMutex<Vec<Vec<u64>>>,
    }

    impl EscrowChainSource for MockChain {
        fn fetch_counter(&self) -> BoxFuture<'_, Result<u64, String>> {
            let val = *self.counter.lock().unwrap();
            Box::pin(async move { Ok(val) })
        }

        fn fetch_escrows_by_ids<'a>(
            &'a self,
            ids: &'a [u64],
        ) -> BoxFuture<'a, Result<Vec<IndexedEscrow>, String>> {
            self.requested_batches.lock().unwrap().push(ids.to_vec());
            let map = self.escrows.lock().unwrap();
            let items = ids
                .iter()
                .filter_map(|id| map.get(id).cloned())
                .collect::<Vec<_>>();
            Box::pin(async move { Ok(items) })
        }
    }

    fn make_escrow(id: u64, status: EscrowStatus) -> IndexedEscrow {
        IndexedEscrow {
            id,
            buyer: "GABC2X7Q4L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2AX7QD".to_string(),
            seller: "GDR4M2X7Q5L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2K7MP".to_string(),
            token: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC".to_string(),
            amount: 10_000_000,
            deadline: 2_000_000_000,
            status,
        }
    }

    #[tokio::test]
    async fn syncs_beyond_100_skips_gaps_and_only_rechecks_funded() {
        let mut map = HashMap::new();
        // Simulasikan gap (ID 2 tidak ada / expired) dan total 105 escrow
        for id in 1..=105 {
            if id == 2 {
                continue;
            }
            let status = if id <= 100 {
                EscrowStatus::Released
            } else {
                EscrowStatus::Funded
            };
            map.insert(id, make_escrow(id, status));
        }

        let chain = MockChain {
            counter: StdMutex::new(105),
            escrows: StdMutex::new(map),
            requested_batches: StdMutex::new(Vec::new()),
        };
        let store = EscrowStore::open_in_memory().unwrap();
        let lock = Mutex::new(());

        // Sync #1: ambil semua 1..=105
        let first = sync_once(&chain, &store, &lock).await.unwrap();
        assert_eq!(first.total_on_chain, 105);
        assert_eq!(first.fetched_count, 104); // ID 2 skipped tanpa menghentikan ID 3..105

        let escrow_105 = store.get_by_id(105).await.unwrap().unwrap();
        assert_eq!(escrow_105.status, EscrowStatus::Funded);

        // Ubah status #105 jadi Released di on-chain
        chain
            .escrows
            .lock()
            .unwrap()
            .insert(105, make_escrow(105, EscrowStatus::Released));

        // Sync #2: ID final (Released) tidak di-fetch ulang; hanya ID 2 (gap) + 101..=105 (Funded)
        let second = sync_once(&chain, &store, &lock).await.unwrap();
        assert_eq!(second.fetched_count, 5);
        let batches = chain.requested_batches.lock().unwrap();
        assert_eq!(batches[1], vec![2, 101, 102, 103, 104, 105]);

        let updated_105 = store.get_by_id(105).await.unwrap().unwrap();
        assert_eq!(updated_105.status, EscrowStatus::Released);
    }
}
