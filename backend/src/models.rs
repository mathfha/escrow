use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub enum EscrowStatus {
    Funded,
    Released,
    Refunded,
}

impl EscrowStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Funded => "Funded",
            Self::Released => "Released",
            Self::Refunded => "Refunded",
        }
    }

    pub fn from_str_value(value: &str) -> Result<Self, String> {
        match value {
            "Funded" => Ok(Self::Funded),
            "Released" => Ok(Self::Released),
            "Refunded" => Ok(Self::Refunded),
            other => Err(format!("Status escrow tidak dikenal: {other}")),
        }
    }
}

/// Representasi internal escrow di Rust (menggunakan tipe presisi penuh Soroban).
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct IndexedEscrow {
    pub id: u64,
    pub buyer: String,
    pub seller: String,
    pub token: String,
    pub amount: i128,
    pub deadline: u64,
    pub status: EscrowStatus,
}

/// DTO JSON untuk frontend: `id`, `amount`, dan `deadline` dikirim sebagai string
/// desimal agar frontend mengonversinya ke `bigint` tanpa kehilangan presisi.
#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub struct EscrowDto {
    pub id: String,
    pub buyer: String,
    pub seller: String,
    pub token: String,
    pub amount: String,
    pub deadline: String,
    pub status: EscrowStatus,
}

impl From<&IndexedEscrow> for EscrowDto {
    fn from(item: &IndexedEscrow) -> Self {
        Self {
            id: item.id.to_string(),
            buyer: item.buyer.clone(),
            seller: item.seller.clone(),
            token: item.token.clone(),
            amount: item.amount.to_string(),
            deadline: item.deadline.to_string(),
            status: item.status,
        }
    }
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct SyncSummary {
    pub total_on_chain: u64,
    pub fetched_count: usize,
    pub last_synced_at: i64,
}
