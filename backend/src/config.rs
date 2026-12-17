use std::collections::HashMap;
use std::env;
use std::fs;
use std::path::Path;

const DEFAULT_RPC_URL: &str = "https://soroban-testnet.stellar.org";
const DEFAULT_DATABASE_PATH: &str = "./escrow-indexer.db";
const DEFAULT_PORT: u16 = 3001;
const DEFAULT_POLL_INTERVAL_SECS: u64 = 10;

#[derive(Clone, Debug)]
pub struct AppConfig {
    pub contract_id: String,
    pub rpc_url: String,
    pub database_path: String,
    pub port: u16,
    pub poll_interval_secs: u64,
}

impl AppConfig {
    /// Memuat konfigurasi dari environment variable, dengan fallback membaca
    /// file `.env.local` atau `.env` di direktori saat ini / parent repo.
    pub fn from_env() -> Result<Self, String> {
        let file_vars = load_env_fallbacks(&[
            Path::new(".env.local"),
            Path::new(".env"),
            Path::new(".env.example"),
            Path::new("../.env.local"),
            Path::new("../.env"),
            Path::new("../.env.example"),
        ]);

        let get_var = |keys: &[&str]| -> Option<String> {
            for key in keys {
                if let Ok(val) = env::var(key) {
                    let trimmed = val.trim();
                    if !trimmed.is_empty() {
                        return Some(trimmed.to_string());
                    }
                }
            }
            for key in keys {
                if let Some(val) = file_vars.get(*key) {
                    let trimmed = val.trim();
                    if !trimmed.is_empty() {
                        return Some(trimmed.to_string());
                    }
                }
            }
            None
        };

        let contract_id = get_var(&["ESCROW_CONTRACT_ID", "VITE_ESCROW_CONTRACT_ID"])
            .ok_or_else(|| {
                "ESCROW_CONTRACT_ID (atau VITE_ESCROW_CONTRACT_ID) belum diset.".to_string()
            })?;

        let rpc_url = get_var(&["STELLAR_RPC_URL", "VITE_STELLAR_RPC_URL"])
            .unwrap_or_else(|| DEFAULT_RPC_URL.to_string());

        let database_path =
            get_var(&["DATABASE_PATH"]).unwrap_or_else(|| DEFAULT_DATABASE_PATH.to_string());

        let port = get_var(&["BACKEND_PORT", "PORT"])
            .and_then(|v| v.parse::<u16>().ok())
            .unwrap_or(DEFAULT_PORT);

        let poll_interval_secs = get_var(&["SYNC_INTERVAL_SECS"])
            .and_then(|v| v.parse::<u64>().ok())
            .filter(|&secs| secs >= 2)
            .unwrap_or(DEFAULT_POLL_INTERVAL_SECS);

        Ok(Self {
            contract_id,
            rpc_url,
            database_path,
            port,
            poll_interval_secs,
        })
    }
}

fn load_env_fallbacks(paths: &[&Path]) -> HashMap<String, String> {
    let mut vars = HashMap::new();
    // Baca dari file prioritas terendah ke tertinggi agar file lebih spesifik menimpa.
    for path in paths.iter().rev() {
        let Ok(contents) = fs::read_to_string(path) else {
            continue;
        };
        for raw_line in contents.lines() {
            let line = raw_line.trim();
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            let Some((key, value)) = line.split_once('=') else {
                continue;
            };
            let clean_val = value.trim().trim_matches('"').trim_matches('\'');
            vars.insert(key.trim().to_string(), clean_val.to_string());
        }
    }
    vars
}
