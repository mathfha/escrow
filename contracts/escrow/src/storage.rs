use soroban_sdk::Env;

use crate::types::{DataKey, Escrow};

const DAY_IN_LEDGERS: u32 = 17_280;
pub const INSTANCE_BUMP_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
pub const INSTANCE_BUMP_TO: u32 = 120 * DAY_IN_LEDGERS;
pub const PERSISTENT_BUMP_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
pub const PERSISTENT_BUMP_TO: u32 = 120 * DAY_IN_LEDGERS;

pub fn extend_instance_ttl(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_BUMP_THRESHOLD, INSTANCE_BUMP_TO);
}

pub fn next_escrow_id(env: &Env) -> u64 {
    let current: u64 = env.storage().instance().get(&DataKey::Counter).unwrap_or(0);
    let next = current.checked_add(1).expect("escrow counter overflow");
    env.storage().instance().set(&DataKey::Counter, &next);
    extend_instance_ttl(env);
    next
}

pub fn save_escrow(env: &Env, id: u64, escrow: &Escrow) {
    let key = DataKey::Escrow(id);
    env.storage().persistent().set(&key, escrow);
    env.storage()
        .persistent()
        .extend_ttl(&key, PERSISTENT_BUMP_THRESHOLD, PERSISTENT_BUMP_TO);
    extend_instance_ttl(env);
}

pub fn load_escrow(env: &Env, id: u64) -> Option<Escrow> {
    env.storage().persistent().get(&DataKey::Escrow(id))
}
