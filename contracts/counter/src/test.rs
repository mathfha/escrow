#![cfg(test)]

use super::*;
use soroban_sdk::Env;

#[test]
fn counter_starts_at_zero_and_increments() {
    let env = Env::default();
    let contract_id = env.register(CounterContract, ());
    let client = CounterContractClient::new(&env, &contract_id);

    assert_eq!(client.get_count(), 0);
    assert_eq!(client.increment(), 1);
    assert_eq!(client.get_count(), 1);
    assert_eq!(client.increment(), 2);
    assert_eq!(client.get_count(), 2);
}
