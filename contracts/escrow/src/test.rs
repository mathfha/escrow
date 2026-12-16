#![cfg(test)]

extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{
        storage::{Instance as _, Persistent as _},
        Address as _, AuthorizedFunction, AuthorizedInvocation, Events as _, Ledger, MockAuth,
        MockAuthInvoke,
    },
    token::{Client as TokenClient, StellarAssetClient},
    Address, Env, Event as _, IntoVal, Symbol,
};

struct TestFixture<'a> {
    env: &'a Env,
    contract_id: Address,
    client: EscrowContractClient<'a>,
    token_id: Address,
    token: TokenClient<'a>,
    buyer: Address,
    seller: Address,
}

fn setup(env: &Env) -> TestFixture<'_> {
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);

    let contract_id = env.register(EscrowContract, ());
    let client = EscrowContractClient::new(env, &contract_id);

    let token_admin = Address::generate(env);
    let sac = env.register_stellar_asset_contract_v2(token_admin);
    let token_id = sac.address();
    let token = TokenClient::new(env, &token_id);
    let token_admin_client = StellarAssetClient::new(env, &token_id);

    let buyer = Address::generate(env);
    let seller = Address::generate(env);
    token_admin_client.mint(&buyer, &10_000);

    TestFixture {
        env,
        contract_id,
        client,
        token_id,
        token,
        buyer,
        seller,
    }
}

#[test]
fn escrow_types_match_spec() {
    let env = Env::default();
    let buyer = Address::generate(&env);
    let seller = Address::generate(&env);
    let token = Address::generate(&env);

    let escrow = Escrow {
        buyer: buyer.clone(),
        seller: seller.clone(),
        token: token.clone(),
        amount: 1_000_0000,
        deadline: 1_800_000_000,
        status: Status::Funded,
    };

    assert_eq!(escrow.buyer, buyer);
    assert_eq!(escrow.seller, seller);
    assert_eq!(escrow.token, token);
    assert_eq!(escrow.amount, 1_000_0000);
    assert_eq!(escrow.deadline, 1_800_000_000);
    assert_eq!(escrow.status, Status::Funded);
    assert_ne!(Status::Funded, Status::Released);
    assert_ne!(Status::Released, Status::Refunded);
    assert_eq!(DataKey::Escrow(1), DataKey::Escrow(1));
    assert_ne!(DataKey::Counter, DataKey::Escrow(0));
}

#[test]
fn error_codes_match_spec() {
    assert_eq!(Error::NotFound as u32, 1);
    assert_eq!(Error::InvalidAmount as u32, 2);
    assert_eq!(Error::InvalidDeadline as u32, 3);
    assert_eq!(Error::InvalidStatus as u32, 4);
    assert_eq!(Error::NotAuthorized as u32, 5);
    assert_eq!(Error::DeadlineNotReached as u32, 6);
    assert_eq!(Error::SameParty as u32, 7);
}

#[test]
fn create_locks_funds_and_increments_id() {
    let env = Env::default();
    let f = setup(&env);

    let id1 = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);
    let id2 = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &2_500, &3_000);

    assert_eq!(id1, 1);
    assert_eq!(id2, 2);
    assert_eq!(f.token.balance(&f.buyer), 6_000);
    assert_eq!(f.token.balance(&f.contract_id), 4_000);

    let stored: Escrow = f.env.as_contract(&f.contract_id, || {
        f.env
            .storage()
            .persistent()
            .get(&DataKey::Escrow(id1))
            .unwrap()
    });
    assert_eq!(
        stored,
        Escrow {
            buyer: f.buyer.clone(),
            seller: f.seller.clone(),
            token: f.token_id.clone(),
            amount: 1_500,
            deadline: 2_000,
            status: Status::Funded,
        }
    );
}

#[test]
fn create_rejects_zero_or_negative_amount() {
    let env = Env::default();
    let f = setup(&env);

    let zero_res = f
        .client
        .try_create(&f.buyer, &f.seller, &f.token_id, &0, &2_000);
    assert_eq!(zero_res, Err(Ok(Error::InvalidAmount)));

    let neg_res = f
        .client
        .try_create(&f.buyer, &f.seller, &f.token_id, &-50, &2_000);
    assert_eq!(neg_res, Err(Ok(Error::InvalidAmount)));
    assert_eq!(f.token.balance(&f.contract_id), 0);
}

#[test]
fn create_rejects_past_or_current_deadline() {
    let env = Env::default();
    let f = setup(&env);

    let now_res = f
        .client
        .try_create(&f.buyer, &f.seller, &f.token_id, &500, &1_000);
    assert_eq!(now_res, Err(Ok(Error::InvalidDeadline)));

    let past_res = f
        .client
        .try_create(&f.buyer, &f.seller, &f.token_id, &500, &999);
    assert_eq!(past_res, Err(Ok(Error::InvalidDeadline)));
    assert_eq!(f.token.balance(&f.contract_id), 0);
}

#[test]
fn create_rejects_same_party() {
    let env = Env::default();
    let f = setup(&env);

    let res = f
        .client
        .try_create(&f.buyer, &f.buyer, &f.token_id, &500, &2_000);
    assert_eq!(res, Err(Ok(Error::SameParty)));
    assert_eq!(f.token.balance(&f.contract_id), 0);
}

#[test]
fn create_requires_buyer_auth() {
    let env = Env::default();
    let f = setup(&env);

    f.client
        .create(&f.buyer, &f.seller, &f.token_id, &500, &2_000);

    let auths = env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(
        auths.first().unwrap(),
        &(
            f.buyer.clone(),
            AuthorizedInvocation {
                function: AuthorizedFunction::Contract((
                    f.contract_id.clone(),
                    Symbol::new(&env, "create"),
                    (
                        f.buyer.clone(),
                        f.seller.clone(),
                        f.token_id.clone(),
                        500i128,
                        2_000u64,
                    )
                        .into_val(&env),
                )),
                sub_invocations: std::vec![AuthorizedInvocation {
                    function: AuthorizedFunction::Contract((
                        f.token_id.clone(),
                        Symbol::new(&env, "transfer"),
                        (f.buyer.clone(), f.contract_id.clone(), 500i128).into_val(&env),
                    )),
                    sub_invocations: std::vec![],
                }],
            }
        )
    );
}

#[test]
fn get_escrow_returns_stored_data_without_auth() {
    let env = Env::default();
    let f = setup(&env);

    let id = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_250, &2_500);

    let escrow = f.client.get_escrow(&id);
    assert!(env.auths().is_empty());
    assert_eq!(
        escrow,
        Escrow {
            buyer: f.buyer.clone(),
            seller: f.seller.clone(),
            token: f.token_id.clone(),
            amount: 1_250,
            deadline: 2_500,
            status: Status::Funded,
        }
    );
}

#[test]
fn get_escrow_returns_not_found_for_missing_id() {
    let env = Env::default();
    let f = setup(&env);

    let res = f.client.try_get_escrow(&999);
    assert_eq!(res, Err(Ok(Error::NotFound)));
}

#[test]
fn release_transfers_funds_to_seller_and_updates_status() {
    let env = Env::default();
    let f = setup(&env);

    let id = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);

    f.client.release(&id);

    let auths = env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, f.buyer);

    assert_eq!(f.token.balance(&f.seller), 1_500);
    assert_eq!(f.token.balance(&f.contract_id), 0);
    assert_eq!(f.client.get_escrow(&id).status, Status::Released);
}

#[test]
fn release_rejects_missing_id() {
    let env = Env::default();
    let f = setup(&env);

    let res = f.client.try_release(&404);
    assert_eq!(res, Err(Ok(Error::NotFound)));
}

#[test]
fn release_rejects_second_release() {
    let env = Env::default();
    let f = setup(&env);

    let id = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);
    f.client.release(&id);

    let second = f.client.try_release(&id);
    assert_eq!(second, Err(Ok(Error::InvalidStatus)));
    assert_eq!(f.token.balance(&f.seller), 1_500);
}

#[test]
#[should_panic(expected = "Error(Auth, InvalidAction)")]
fn release_fails_when_non_buyer_authorizes() {
    let env = Env::default();
    let f = setup(&env);

    let id = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);

    let attacker = Address::generate(&env);
    env.mock_auths(&[MockAuth {
        address: &attacker,
        invoke: &MockAuthInvoke {
            contract: &f.contract_id,
            fn_name: "release",
            args: (id,).into_val(&env),
            sub_invokes: &[],
        },
    }]);

    f.client.release(&id);
}

#[test]
fn refund_by_seller_returns_funds_to_buyer_before_deadline() {
    let env = Env::default();
    let f = setup(&env);

    let id = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);

    f.client.refund_by_seller(&id);

    let auths = env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, f.seller);

    assert_eq!(f.token.balance(&f.buyer), 10_000);
    assert_eq!(f.token.balance(&f.contract_id), 0);
    assert_eq!(f.client.get_escrow(&id).status, Status::Refunded);
}

#[test]
fn refund_by_seller_rejects_missing_id() {
    let env = Env::default();
    let f = setup(&env);

    let res = f.client.try_refund_by_seller(&404);
    assert_eq!(res, Err(Ok(Error::NotFound)));
}

#[test]
fn refund_and_release_cannot_repeat_after_final_status() {
    let env = Env::default();
    let f = setup(&env);

    let id1 = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_000, &2_000);
    f.client.release(&id1);
    assert_eq!(
        f.client.try_refund_by_seller(&id1),
        Err(Ok(Error::InvalidStatus))
    );

    let id2 = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_000, &2_000);
    f.client.refund_by_seller(&id2);
    assert_eq!(f.client.try_release(&id2), Err(Ok(Error::InvalidStatus)));
    assert_eq!(
        f.client.try_refund_by_seller(&id2),
        Err(Ok(Error::InvalidStatus))
    );
}

#[test]
#[should_panic(expected = "Error(Auth, InvalidAction)")]
fn refund_by_seller_fails_when_non_seller_authorizes() {
    let env = Env::default();
    let f = setup(&env);

    let id = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);

    env.mock_auths(&[MockAuth {
        address: &f.buyer,
        invoke: &MockAuthInvoke {
            contract: &f.contract_id,
            fn_name: "refund_by_seller",
            args: (id,).into_val(&env),
            sub_invokes: &[],
        },
    }]);

    f.client.refund_by_seller(&id);
}

#[test]
fn refund_by_buyer_succeeds_at_or_after_deadline() {
    let env = Env::default();
    let f = setup(&env);

    let id = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);

    env.ledger().set_timestamp(2_000);
    f.client.refund_by_buyer(&id);

    let auths = env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, f.buyer);

    assert_eq!(f.token.balance(&f.buyer), 10_000);
    assert_eq!(f.token.balance(&f.contract_id), 0);
    assert_eq!(f.client.get_escrow(&id).status, Status::Refunded);
}

#[test]
fn refund_by_buyer_rejects_before_deadline() {
    let env = Env::default();
    let f = setup(&env);

    let id = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);

    env.ledger().set_timestamp(1_999);
    let res = f.client.try_refund_by_buyer(&id);
    assert_eq!(res, Err(Ok(Error::DeadlineNotReached)));
    assert_eq!(f.token.balance(&f.contract_id), 1_500);
    assert_eq!(f.client.get_escrow(&id).status, Status::Funded);
}

#[test]
fn refund_by_buyer_rejects_missing_id_and_final_status() {
    let env = Env::default();
    let f = setup(&env);

    assert_eq!(f.client.try_refund_by_buyer(&404), Err(Ok(Error::NotFound)));

    let id = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);
    f.client.release(&id);

    env.ledger().set_timestamp(3_000);
    assert_eq!(
        f.client.try_refund_by_buyer(&id),
        Err(Ok(Error::InvalidStatus))
    );
}

#[test]
#[should_panic(expected = "Error(Auth, InvalidAction)")]
fn refund_by_buyer_fails_when_non_buyer_authorizes() {
    let env = Env::default();
    let f = setup(&env);

    let id = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);

    env.ledger().set_timestamp(2_500);
    env.mock_auths(&[MockAuth {
        address: &f.seller,
        invoke: &MockAuthInvoke {
            contract: &f.contract_id,
            fn_name: "refund_by_buyer",
            args: (id,).into_val(&env),
            sub_invokes: &[],
        },
    }]);

    f.client.refund_by_buyer(&id);
}

#[test]
fn events_are_emitted_for_create_release_and_refund() {
    let env = Env::default();
    let f = setup(&env);

    // 1. Created event
    let id1 = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);
    let expected_created = Created {
        id: id1,
        buyer: f.buyer.clone(),
        seller: f.seller.clone(),
        amount: 1_500,
    }
    .to_xdr(&env, &f.contract_id);
    assert_eq!(
        env.events().all().filter_by_contract(&f.contract_id),
        std::vec![expected_created],
    );

    // 2. Released event
    f.client.release(&id1);
    let expected_released = Released { id: id1 }.to_xdr(&env, &f.contract_id);
    assert_eq!(
        env.events().all().filter_by_contract(&f.contract_id),
        std::vec![expected_released],
    );

    // 3. Refunded event (by seller)
    let id2 = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_000, &2_000);
    f.client.refund_by_seller(&id2);
    let expected_refunded_seller = Refunded { id: id2 }.to_xdr(&env, &f.contract_id);
    assert_eq!(
        env.events().all().filter_by_contract(&f.contract_id),
        std::vec![expected_refunded_seller],
    );

    // 4. Refunded event (by buyer)
    let id3 = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_000, &2_000);
    env.ledger().set_timestamp(2_000);
    f.client.refund_by_buyer(&id3);
    let expected_refunded_buyer = Refunded { id: id3 }.to_xdr(&env, &f.contract_id);
    assert_eq!(
        env.events().all().filter_by_contract(&f.contract_id),
        std::vec![expected_refunded_buyer],
    );
}

#[test]
fn storage_ttl_is_extended_on_create_and_update() {
    let env = Env::default();
    let f = setup(&env);

    let id = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_500, &2_000);

    let (instance_ttl, escrow_ttl) = env.as_contract(&f.contract_id, || {
        (
            env.storage().instance().get_ttl(),
            env.storage().persistent().get_ttl(&DataKey::Escrow(id)),
        )
    });

    assert!(instance_ttl >= storage::INSTANCE_BUMP_THRESHOLD);
    assert!(escrow_ttl >= storage::PERSISTENT_BUMP_THRESHOLD);
}

#[test]
fn two_escrows_do_not_affect_each_other() {
    let env = Env::default();
    let f = setup(&env);

    let seller2 = Address::generate(&env);
    let id1 = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_000, &2_000);
    let id2 = f
        .client
        .create(&f.buyer, &seller2, &f.token_id, &2_500, &3_000);

    f.client.release(&id1);

    assert_eq!(f.client.get_escrow(&id1).status, Status::Released);
    let escrow2 = f.client.get_escrow(&id2);
    assert_eq!(escrow2.status, Status::Funded);
    assert_eq!(escrow2.seller, seller2);
    assert_eq!(escrow2.amount, 2_500);
    assert_eq!(f.token.balance(&f.seller), 1_000);
    assert_eq!(f.token.balance(&seller2), 0);
    assert_eq!(f.token.balance(&f.contract_id), 2_500);
}

#[test]
fn contract_balance_equals_sum_of_funded_escrows() {
    let env = Env::default();
    let f = setup(&env);

    let id1 = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &1_000, &2_000);
    let id2 = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &2_000, &2_500);
    let id3 = f
        .client
        .create(&f.buyer, &f.seller, &f.token_id, &3_000, &3_000);

    // All 3 Funded: 1_000 + 2_000 + 3_000 = 6_000
    assert_eq!(f.token.balance(&f.contract_id), 6_000);

    // Release id1 -> remaining Funded: id2 (2_000) + id3 (3_000) = 5_000
    f.client.release(&id1);
    assert_eq!(f.token.balance(&f.contract_id), 5_000);

    // Refund id2 by seller -> remaining Funded: id3 (3_000)
    f.client.refund_by_seller(&id2);
    assert_eq!(f.token.balance(&f.contract_id), 3_000);

    // Refund id3 by buyer after deadline -> remaining Funded: 0
    env.ledger().set_timestamp(3_000);
    f.client.refund_by_buyer(&id3);
    assert_eq!(f.token.balance(&f.contract_id), 0);
}
