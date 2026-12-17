mod config;
mod db;
mod indexer;
mod models;
mod routes;
mod soroban;

use std::net::SocketAddr;
use std::sync::Arc;

use tokio::sync::Mutex;

use crate::config::AppConfig;
use crate::db::EscrowStore;
use crate::indexer::spawn_indexer_loop;
use crate::routes::{build_router, AppState};
use crate::soroban::SorobanRpcClient;

#[tokio::main]
async fn main() {
    let config = match AppConfig::from_env() {
        Ok(cfg) => cfg,
        Err(err) => {
            eprintln!("Konfigurasi backend gagal: {err}");
            std::process::exit(1);
        }
    };

    let store = match EscrowStore::open(&config.database_path) {
        Ok(s) => s,
        Err(err) => {
            eprintln!("SQLite gagal dibuka: {err}");
            std::process::exit(1);
        }
    };

    let source = match SorobanRpcClient::new(config.rpc_url.clone(), &config.contract_id) {
        Ok(client) => Arc::new(client),
        Err(err) => {
            eprintln!("Soroban client gagal dibuat: {err}");
            std::process::exit(1);
        }
    };

    let sync_lock = Arc::new(Mutex::new(()));

    println!(
        "Escrow indexer backend siap: contract={} rpc={} db={}",
        config.contract_id, config.rpc_url, config.database_path
    );

    spawn_indexer_loop(
        source.clone(),
        store.clone(),
        sync_lock.clone(),
        config.poll_interval_secs,
    );

    let app = build_router(AppState {
        contract_id: config.contract_id,
        rpc_url: config.rpc_url,
        store,
        source,
        sync_lock,
    });

    let addr = SocketAddr::from(([0, 0, 0, 0], config.port));
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("gagal bind port HTTP backend");
    println!("Listening on http://localhost:{}", config.port);

    if let Err(err) = axum::serve(listener, app).await {
        eprintln!("Server error: {err}");
        std::process::exit(1);
    }
}
