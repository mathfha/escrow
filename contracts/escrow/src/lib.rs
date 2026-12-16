#![no_std]

mod storage;
pub mod types;

use soroban_sdk::{contract, contractimpl, token, Address, Env};
pub use types::{Created, DataKey, Error, Escrow, Refunded, Released, Status};

#[contract]
pub struct EscrowContract;

#[contractimpl]
impl EscrowContract {
    pub fn create(
        env: Env,
        buyer: Address,
        seller: Address,
        token: Address,
        amount: i128,
        deadline: u64,
    ) -> Result<u64, Error> {
        buyer.require_auth();

        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }

        if deadline <= env.ledger().timestamp() {
            return Err(Error::InvalidDeadline);
        }

        if buyer == seller {
            return Err(Error::SameParty);
        }

        let token_client = token::Client::new(&env, &token);
        token_client.transfer(&buyer, &env.current_contract_address(), &amount);

        let id = storage::next_escrow_id(&env);
        let escrow = Escrow {
            buyer: buyer.clone(),
            seller: seller.clone(),
            token,
            amount,
            deadline,
            status: Status::Funded,
        };
        storage::save_escrow(&env, id, &escrow);

        Created {
            id,
            buyer,
            seller,
            amount,
        }
        .publish(&env);

        Ok(id)
    }

    pub fn get_escrow(env: Env, id: u64) -> Result<Escrow, Error> {
        storage::load_escrow(&env, id).ok_or(Error::NotFound)
    }

    pub fn release(env: Env, id: u64) -> Result<(), Error> {
        let mut escrow = storage::load_escrow(&env, id).ok_or(Error::NotFound)?;
        escrow.buyer.require_auth();

        if escrow.status != Status::Funded {
            return Err(Error::InvalidStatus);
        }

        escrow.status = Status::Released;
        storage::save_escrow(&env, id, &escrow);

        let token_client = token::Client::new(&env, &escrow.token);
        token_client.transfer(&env.current_contract_address(), &escrow.seller, &escrow.amount);

        Released { id }.publish(&env);

        Ok(())
    }

    pub fn refund_by_seller(env: Env, id: u64) -> Result<(), Error> {
        let mut escrow = storage::load_escrow(&env, id).ok_or(Error::NotFound)?;
        escrow.seller.require_auth();

        if escrow.status != Status::Funded {
            return Err(Error::InvalidStatus);
        }

        escrow.status = Status::Refunded;
        storage::save_escrow(&env, id, &escrow);

        let token_client = token::Client::new(&env, &escrow.token);
        token_client.transfer(&env.current_contract_address(), &escrow.buyer, &escrow.amount);

        Refunded { id }.publish(&env);

        Ok(())
    }

    pub fn refund_by_buyer(env: Env, id: u64) -> Result<(), Error> {
        let mut escrow = storage::load_escrow(&env, id).ok_or(Error::NotFound)?;
        escrow.buyer.require_auth();

        if escrow.status != Status::Funded {
            return Err(Error::InvalidStatus);
        }

        if env.ledger().timestamp() < escrow.deadline {
            return Err(Error::DeadlineNotReached);
        }

        escrow.status = Status::Refunded;
        storage::save_escrow(&env, id, &escrow);

        let token_client = token::Client::new(&env, &escrow.token);
        token_client.transfer(&env.current_contract_address(), &escrow.buyer, &escrow.amount);

        Refunded { id }.publish(&env);

        Ok(())
    }
}

mod test;
