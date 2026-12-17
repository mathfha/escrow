use std::sync::Arc;

use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use tokio::sync::Mutex;
use tower_http::cors::CorsLayer;

use crate::db::EscrowStore;
use crate::indexer::sync_once;
use crate::models::{EscrowDto, SyncSummary};
use crate::soroban::EscrowChainSource;

#[derive(Clone)]
pub struct AppState {
    pub contract_id: String,
    pub rpc_url: String,
    pub store: EscrowStore,
    pub source: Arc<dyn EscrowChainSource>,
    pub sync_lock: Arc<Mutex<()>>,
}

pub fn build_router(state: AppState) -> Router {
    Router::new()
        .route("/api/health", get(health_handler))
        .route("/api/escrows", get(list_escrows_handler))
        .route("/api/escrows/sync", post(sync_handler))
        .route("/api/escrows/{id}", get(get_escrow_handler))
        .layer(CorsLayer::permissive())
        .with_state(state)
}

#[derive(Serialize)]
struct HealthResponse {
    status: &'static str,
    contract_id: String,
    rpc_url: String,
    total_on_chain: u64,
    indexed_count: u64,
    last_synced_at: Option<i64>,
}

async fn health_handler(State(state): State<AppState>) -> Result<Json<HealthResponse>, ApiError> {
    let (total_on_chain, indexed_count, last_synced_at) =
        state.store.get_health_stats().await.map_err(ApiError::internal)?;

    Ok(Json(HealthResponse {
        status: "ok",
        contract_id: state.contract_id,
        rpc_url: state.rpc_url,
        total_on_chain,
        indexed_count,
        last_synced_at,
    }))
}

#[derive(Deserialize)]
pub struct ListEscrowsQuery {
    pub wallet: Option<String>,
    pub limit: Option<usize>,
    pub offset: Option<usize>,
}

#[derive(Serialize)]
struct ListEscrowsResponse {
    escrows: Vec<EscrowDto>,
    total: u64,
    last_synced_at: Option<i64>,
}

async fn list_escrows_handler(
    State(state): State<AppState>,
    Query(query): Query<ListEscrowsQuery>,
) -> Result<Json<ListEscrowsResponse>, ApiError> {
    let wallet = query
        .wallet
        .map(|w| w.trim().to_string())
        .filter(|w| !w.is_empty());
    let limit = query.limit.unwrap_or(100).clamp(1, 200);
    let offset = query.offset.unwrap_or(0);

    let (items, total) = state
        .store
        .list_escrows(wallet, limit, offset)
        .await
        .map_err(ApiError::internal)?;
    let (_, _, last_synced_at) = state
        .store
        .get_health_stats()
        .await
        .map_err(ApiError::internal)?;

    let escrows = items.iter().map(EscrowDto::from).collect();
    Ok(Json(ListEscrowsResponse {
        escrows,
        total,
        last_synced_at,
    }))
}

async fn get_escrow_handler(
    State(state): State<AppState>,
    Path(id): Path<u64>,
) -> Result<Json<EscrowDto>, ApiError> {
    if let Some(cached) = state.store.get_by_id(id).await.map_err(ApiError::internal)? {
        return Ok(Json(EscrowDto::from(&cached)));
    }

    // Fallback: coba ambil langsung dari RPC bila escrow baru saja dibuat & belum sempat ter-poll.
    let fetched = state
        .source
        .fetch_escrows_by_ids(&[id])
        .await
        .map_err(ApiError::bad_gateway)?;

    if let Some(item) = fetched.into_iter().next() {
        let dto = EscrowDto::from(&item);
        state
            .store
            .upsert_escrows(vec![item])
            .await
            .map_err(ApiError::internal)?;
        return Ok(Json(dto));
    }

    Err(ApiError::not_found(format!("Escrow #{id} tidak ditemukan")))
}

async fn sync_handler(State(state): State<AppState>) -> Result<Json<SyncSummary>, ApiError> {
    let summary = sync_once(state.source.as_ref(), &state.store, &state.sync_lock)
        .await
        .map_err(ApiError::bad_gateway)?;
    Ok(Json(summary))
}

#[derive(Serialize)]
struct ErrorBody {
    error: String,
}

struct ApiError {
    status: StatusCode,
    message: String,
}

impl ApiError {
    fn not_found(message: String) -> Self {
        Self {
            status: StatusCode::NOT_FOUND,
            message,
        }
    }

    fn internal(message: String) -> Self {
        Self {
            status: StatusCode::INTERNAL_SERVER_ERROR,
            message,
        }
    }

    fn bad_gateway(message: String) -> Self {
        Self {
            status: StatusCode::BAD_GATEWAY,
            message,
        }
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.status, Json(ErrorBody { error: self.message })).into_response()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{EscrowStatus, IndexedEscrow};
    use crate::soroban::BoxFuture;
    use axum::body::Body;
    use axum::http::Request;
    use tower::ServiceExt;

    struct StubSource;

    impl EscrowChainSource for StubSource {
        fn fetch_counter(&self) -> BoxFuture<'_, Result<u64, String>> {
            Box::pin(async { Ok(1) })
        }

        fn fetch_escrows_by_ids<'a>(
            &'a self,
            ids: &'a [u64],
        ) -> BoxFuture<'a, Result<Vec<IndexedEscrow>, String>> {
            let out = if ids.contains(&1) {
                vec![IndexedEscrow {
                    id: 1,
                    buyer: "GABC2X7Q4L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2AX7QD".to_string(),
                    seller: "GDR4M2X7Q5L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2K7MP".to_string(),
                    token: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC".to_string(),
                    amount: 50_000_000,
                    deadline: 2_000_000_000,
                    status: EscrowStatus::Funded,
                }]
            } else {
                Vec::new()
            };
            Box::pin(async move { Ok(out) })
        }
    }

    #[tokio::test]
    async fn health_sync_list_and_detail_endpoints_work() {
        let store = EscrowStore::open_in_memory().unwrap();
        let app = build_router(AppState {
            contract_id: "CBQDLOTSPEVYNKO4STQC7L2DL3YNPDPPA5MFWZI6M4SBWMX2U33PTFO6".to_string(),
            rpc_url: "https://soroban-testnet.stellar.org".to_string(),
            store,
            source: Arc::new(StubSource),
            sync_lock: Arc::new(Mutex::new(())),
        });

        let sync_res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/escrows/sync")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(sync_res.status(), StatusCode::OK);

        let list_res = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/api/escrows?wallet=GABC2X7Q4L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2AX7QD")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(list_res.status(), StatusCode::OK);

        let body_bytes = axum::body::to_bytes(list_res.into_body(), usize::MAX)
            .await
            .unwrap();
        let json: serde_json::Value = serde_json::from_slice(&body_bytes).unwrap();
        assert_eq!(json["total"], 1);
        assert_eq!(json["escrows"][0]["id"], "1");
        assert_eq!(json["escrows"][0]["amount"], "50000000");

        let not_found_res = app
            .oneshot(
                Request::builder()
                    .uri("/api/escrows/999")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(not_found_res.status(), StatusCode::NOT_FOUND);
    }
}
