use std::collections::BTreeMap;
use std::future::Future;
use std::pin::Pin;
use std::str::FromStr;

use reqwest::Client;
use serde::{Deserialize, Serialize};
use stellar_xdr::{
    ContractDataDurability, LedgerEntryData, LedgerKey, LedgerKeyContractData, Limits, ReadXdr,
    ScAddress, ScMap, ScSymbol, ScVal, ScVec, WriteXdr,
};

use crate::models::{EscrowStatus, IndexedEscrow};

const RPC_BATCH_SIZE: usize = 50;

pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// Abstraksi pembaca state on-chain agar `indexer` mudah di-unit-test tanpa RPC live.
pub trait EscrowChainSource: Send + Sync {
    fn fetch_counter(&self) -> BoxFuture<'_, Result<u64, String>>;
    fn fetch_escrows_by_ids<'a>(
        &'a self,
        ids: &'a [u64],
    ) -> BoxFuture<'a, Result<Vec<IndexedEscrow>, String>>;
}

#[derive(Clone)]
pub struct SorobanRpcClient {
    http: Client,
    rpc_url: String,
    contract_address: ScAddress,
}

impl SorobanRpcClient {
    pub fn new(rpc_url: String, contract_id: &str) -> Result<Self, String> {
        let contract_address = ScAddress::from_str(contract_id)
            .map_err(|e| format!("Format contract ID tidak valid ({contract_id}): {e}"))?;
        if !matches!(contract_address, ScAddress::Contract(_)) {
            return Err(format!(
                "ESCROW_CONTRACT_ID harus berupa contract address (C...), bukan: {contract_id}"
            ));
        }

        let http = Client::builder()
            .timeout(std::time::Duration::from_secs(15))
            .build()
            .map_err(|e| format!("Gagal membuat HTTP client: {e}"))?;

        Ok(Self {
            http,
            rpc_url,
            contract_address,
        })
    }

    async fn get_ledger_entries(&self, keys_xdr: Vec<String>) -> Result<Vec<LedgerEntryRpc>, String> {
        if keys_xdr.is_empty() {
            return Ok(Vec::new());
        }

        let body = RpcRequest {
            jsonrpc: "2.0",
            id: 1,
            method: "getLedgerEntries",
            params: GetLedgerEntriesParams { keys: keys_xdr },
        };

        let resp = self
            .http
            .post(&self.rpc_url)
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("Gagal menghubungi Soroban RPC ({}): {e}", self.rpc_url))?;

        if !resp.status().is_success() {
            return Err(format!("Soroban RPC mengembalikan HTTP {}", resp.status()));
        }

        let parsed: RpcResponse<GetLedgerEntriesResult> = resp
            .json()
            .await
            .map_err(|e| format!("Gagal parse JSON Soroban RPC: {e}"))?;

        if let Some(err) = parsed.error {
            return Err(format!("Soroban RPC error {}: {}", err.code, err.message));
        }

        Ok(parsed
            .result
            .and_then(|r| r.entries)
            .unwrap_or_default())
    }
}

impl EscrowChainSource for SorobanRpcClient {
    fn fetch_counter(&self) -> BoxFuture<'_, Result<u64, String>> {
        Box::pin(async move {
            let instance_key = encode_instance_ledger_key(&self.contract_address)?;
            let entries = self.get_ledger_entries(vec![instance_key]).await?;
            let Some(first) = entries.first() else {
                return Ok(0);
            };
            decode_counter_from_entry_xdr(&first.xdr)
        })
    }

    fn fetch_escrows_by_ids<'a>(
        &'a self,
        ids: &'a [u64],
    ) -> BoxFuture<'a, Result<Vec<IndexedEscrow>, String>> {
        Box::pin(async move {
            let mut results = Vec::new();
            for chunk in ids.chunks(RPC_BATCH_SIZE) {
                let mut keys = Vec::with_capacity(chunk.len());
                for &id in chunk {
                    keys.push(encode_escrow_ledger_key(&self.contract_address, id)?);
                }

                let entries = self.get_ledger_entries(keys).await?;
                for entry in entries {
                    if let Some(escrow) = decode_escrow_from_entry_xdr(&entry.xdr)? {
                        results.push(escrow);
                    }
                }
            }
            Ok(results)
        })
    }
}

#[derive(Serialize)]
struct RpcRequest<T> {
    jsonrpc: &'static str,
    id: u64,
    method: &'static str,
    params: T,
}

#[derive(Serialize)]
struct GetLedgerEntriesParams {
    keys: Vec<String>,
}

#[derive(Deserialize)]
struct RpcResponse<T> {
    result: Option<T>,
    error: Option<RpcError>,
}

#[derive(Deserialize)]
struct RpcError {
    code: i64,
    message: String,
}

#[derive(Deserialize)]
struct GetLedgerEntriesResult {
    entries: Option<Vec<LedgerEntryRpc>>,
}

#[derive(Deserialize)]
struct LedgerEntryRpc {
    xdr: String,
}

pub fn encode_instance_ledger_key(contract: &ScAddress) -> Result<String, String> {
    let key = LedgerKey::ContractData(LedgerKeyContractData {
        contract: contract.clone(),
        key: ScVal::LedgerKeyContractInstance,
        durability: ContractDataDurability::Persistent,
    });
    key.to_xdr_base64(Limits::none())
        .map_err(|e| format!("Gagal encode instance LedgerKey XDR: {e}"))
}

pub fn encode_escrow_ledger_key(contract: &ScAddress, id: u64) -> Result<String, String> {
    let sym = ScSymbol::try_from("Escrow")
        .map_err(|_| "Gagal membuat symbol Escrow".to_string())?;
    let vec_key = ScVec(
        vec![ScVal::Symbol(sym), ScVal::U64(id)]
            .try_into()
            .map_err(|_| "Gagal membuat ScVec key".to_string())?,
    );
    let key = LedgerKey::ContractData(LedgerKeyContractData {
        contract: contract.clone(),
        key: ScVal::Vec(Some(vec_key)),
        durability: ContractDataDurability::Persistent,
    });
    key.to_xdr_base64(Limits::none())
        .map_err(|e| format!("Gagal encode escrow #{id} LedgerKey XDR: {e}"))
}

pub fn decode_counter_from_entry_xdr(entry_xdr: &str) -> Result<u64, String> {
    let data = LedgerEntryData::from_xdr_base64(entry_xdr, Limits::none())
        .map_err(|e| format!("Gagal decode LedgerEntryData instance: {e}"))?;

    let LedgerEntryData::ContractData(contract_data) = data else {
        return Err("Entry instance bukan ContractData".to_string());
    };

    let ScVal::ContractInstance(instance) = contract_data.val else {
        return Err("Value instance bukan ScVal::ContractInstance".to_string());
    };

    let Some(storage) = instance.storage else {
        return Ok(0);
    };

    for entry in storage.0.iter() {
        if is_counter_key(&entry.key) {
            if let ScVal::U64(counter) = entry.val {
                return Ok(counter);
            }
        }
    }

    Ok(0)
}

fn is_counter_key(key: &ScVal) -> bool {
    let ScVal::Vec(Some(vec)) = key else {
        return false;
    };
    matches!(vec.0.as_slice(), [ScVal::Symbol(sym)] if sym.to_utf8_string_lossy() == "Counter")
}

pub fn decode_escrow_from_entry_xdr(entry_xdr: &str) -> Result<Option<IndexedEscrow>, String> {
    let data = LedgerEntryData::from_xdr_base64(entry_xdr, Limits::none())
        .map_err(|e| format!("Gagal decode LedgerEntryData escrow: {e}"))?;

    let LedgerEntryData::ContractData(contract_data) = data else {
        return Ok(None);
    };

    let Some(id) = extract_escrow_id_from_key(&contract_data.key) else {
        return Ok(None);
    };

    let ScVal::Map(Some(map)) = contract_data.val else {
        return Err(format!("Escrow #{id} tidak berbentuk ScVal::Map"));
    };

    decode_escrow_map(id, &map).map(Some)
}

fn extract_escrow_id_from_key(key: &ScVal) -> Option<u64> {
    let ScVal::Vec(Some(vec)) = key else {
        return None;
    };
    match vec.0.as_slice() {
        [ScVal::Symbol(sym), ScVal::U64(id)] if sym.to_utf8_string_lossy() == "Escrow" => {
            Some(*id)
        }
        _ => None,
    }
}

fn decode_escrow_map(id: u64, map: &ScMap) -> Result<IndexedEscrow, String> {
    let mut fields: BTreeMap<String, &ScVal> = BTreeMap::new();
    for entry in map.0.iter() {
        if let ScVal::Symbol(sym) = &entry.key {
            fields.insert(sym.to_utf8_string_lossy(), &entry.val);
        }
    }

    let buyer = match fields.get("buyer") {
        Some(ScVal::Address(addr)) => addr.to_string(),
        _ => return Err(format!("Escrow #{id} kekurangan field buyer")),
    };
    let seller = match fields.get("seller") {
        Some(ScVal::Address(addr)) => addr.to_string(),
        _ => return Err(format!("Escrow #{id} kekurangan field seller")),
    };
    let token = match fields.get("token") {
        Some(ScVal::Address(addr)) => addr.to_string(),
        _ => return Err(format!("Escrow #{id} kekurangan field token")),
    };
    let amount = match fields.get("amount") {
        Some(ScVal::I128(parts)) => i128::from(parts),
        _ => return Err(format!("Escrow #{id} kekurangan field amount")),
    };
    let deadline = match fields.get("deadline") {
        Some(ScVal::U64(val)) => *val,
        _ => return Err(format!("Escrow #{id} kekurangan field deadline")),
    };
    let status = match fields.get("status") {
        Some(ScVal::Vec(Some(vec))) => match vec.0.as_slice() {
            [ScVal::Symbol(sym)] => EscrowStatus::from_str_value(&sym.to_utf8_string_lossy())?,
            _ => return Err(format!("Escrow #{id} status enum tidak valid")),
        },
        _ => return Err(format!("Escrow #{id} kekurangan field status")),
    };

    Ok(IndexedEscrow {
        id,
        buyer,
        seller,
        token,
        amount,
        deadline,
        status,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use stellar_xdr::{
        ContractDataEntry, ContractExecutable, ExtensionPoint, Hash, Int128Parts, ScMapEntry,
    };

    #[test]
    fn encodes_and_decodes_counter_and_escrow_xdr_roundtrip() {
        let contract_str = "CBQDLOTSPEVYNKO4STQC7L2DL3YNPDPPA5MFWZI6M4SBWMX2U33PTFO6";
        let contract = ScAddress::from_str(contract_str).unwrap();

        let instance_key_b64 = encode_instance_ledger_key(&contract).unwrap();
        assert!(!instance_key_b64.is_empty());

        let escrow_key_b64 = encode_escrow_ledger_key(&contract, 1).unwrap();
        assert!(!escrow_key_b64.is_empty());

        // Simulasikan ContractInstance XDR berisi Counter = 42
        let counter_key = ScVal::Vec(Some(ScVec(
            vec![ScVal::Symbol(ScSymbol::try_from("Counter").unwrap())]
                .try_into()
                .unwrap(),
        )));
        let instance_entry = LedgerEntryData::ContractData(ContractDataEntry {
            ext: ExtensionPoint::V0,
            contract: contract.clone(),
            key: ScVal::LedgerKeyContractInstance,
            durability: ContractDataDurability::Persistent,
            val: ScVal::ContractInstance(stellar_xdr::ScContractInstance {
                executable: ContractExecutable::Wasm(Hash([0u8; 32])),
                storage: Some(ScMap(
                    vec![ScMapEntry {
                        key: counter_key,
                        val: ScVal::U64(42),
                    }]
                    .try_into()
                    .unwrap(),
                )),
            }),
        });
        let instance_b64 = instance_entry.to_xdr_base64(Limits::none()).unwrap();
        assert_eq!(decode_counter_from_entry_xdr(&instance_b64).unwrap(), 42);

        // Simulasikan Escrow #7 XDR dengan field urut abjad sesuai Soroban #[contracttype]
        let buyer_str = "GDMMMU4EOQB6DLEGKZKIP4YMAZREQGIEXKBCLJ6CZTIJOLCJCT3FDMEG";
        let seller_str = "GB2X3GWIBUJ3REPYPFOWQ7XVU2EPDE4K65NZD4E6JHNUXANG7OBSUWBT";
        let token_str = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

        let escrow_val = ScVal::Map(Some(ScMap(
            vec![
                ScMapEntry {
                    key: ScVal::Symbol(ScSymbol::try_from("amount").unwrap()),
                    val: ScVal::I128(Int128Parts {
                        hi: 0,
                        lo: 250_000_000,
                    }),
                },
                ScMapEntry {
                    key: ScVal::Symbol(ScSymbol::try_from("buyer").unwrap()),
                    val: ScVal::Address(ScAddress::from_str(buyer_str).unwrap()),
                },
                ScMapEntry {
                    key: ScVal::Symbol(ScSymbol::try_from("deadline").unwrap()),
                    val: ScVal::U64(2_000_000_000),
                },
                ScMapEntry {
                    key: ScVal::Symbol(ScSymbol::try_from("seller").unwrap()),
                    val: ScVal::Address(ScAddress::from_str(seller_str).unwrap()),
                },
                ScMapEntry {
                    key: ScVal::Symbol(ScSymbol::try_from("status").unwrap()),
                    val: ScVal::Vec(Some(ScVec(
                        vec![ScVal::Symbol(ScSymbol::try_from("Funded").unwrap())]
                            .try_into()
                            .unwrap(),
                    ))),
                },
                ScMapEntry {
                    key: ScVal::Symbol(ScSymbol::try_from("token").unwrap()),
                    val: ScVal::Address(ScAddress::from_str(token_str).unwrap()),
                },
            ]
            .try_into()
            .unwrap(),
        )));

        let escrow_key = ScVal::Vec(Some(ScVec(
            vec![
                ScVal::Symbol(ScSymbol::try_from("Escrow").unwrap()),
                ScVal::U64(7),
            ]
            .try_into()
            .unwrap(),
        )));

        let escrow_entry = LedgerEntryData::ContractData(ContractDataEntry {
            ext: ExtensionPoint::V0,
            contract,
            key: escrow_key,
            durability: ContractDataDurability::Persistent,
            val: escrow_val,
        });
        let escrow_b64 = escrow_entry.to_xdr_base64(Limits::none()).unwrap();
        let decoded = decode_escrow_from_entry_xdr(&escrow_b64)
            .unwrap()
            .expect("escrow decoded");

        assert_eq!(decoded.id, 7);
        assert_eq!(decoded.buyer, buyer_str);
        assert_eq!(decoded.seller, seller_str);
        assert_eq!(decoded.token, token_str);
        assert_eq!(decoded.amount, 250_000_000);
        assert_eq!(decoded.deadline, 2_000_000_000);
        assert_eq!(decoded.status, EscrowStatus::Funded);
    }
}
