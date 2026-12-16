# Stellar Escrow dApp (Soroban Testnet)

On-chain token escrow built on **Stellar / Soroban Testnet** with a Rust smart contract (`soroban-sdk` v30) and a React + TypeScript + Tailwind frontend wired to **Freighter** wallet.

A buyer locks SEP-41 / Stellar Asset Contract (SAC) tokens inside the escrow contract. Funds settle to the seller when the buyer releases, or return to the buyer via voluntary seller refund or buyer claim after the deadline expires.

## Live Testnet Contract

- **Network:** Stellar Testnet (`Testnet SDF Network ; September 2015`)
- **Contract ID:** `CBQDLOTSPEVYNKO4STQC7L2DL3YNPDPPA5MFWZI6M4SBWMX2U33PTFO6`
- **Inspector:** [View on Stellar Lab](https://lab.stellar.org/r/testnet/contract/CBQDLOTSPEVYNKO4STQC7L2DL3YNPDPPA5MFWZI6M4SBWMX2U33PTFO6)

## Architecture

```text
Browser (React + TypeScript + Generated Bindings)
   │ connect & signTransaction
Freighter Extension (Testnet)
   │ simulate / sign / send
Soroban RPC (https://soroban-testnet.stellar.org)
   │
Escrow Contract (Rust / WASM) ◄── SEP-41 transfer ──► Token Contract (SAC)
```

## Features

- **Lock on create:** `create(buyer, seller, token, amount, deadline) -> u64` pulls tokens atomically into the contract with status `Funded`.
- **Role-gated settlement:**
  - `release(id)` — buyer releases locked funds to seller anytime.
  - `refund_by_seller(id)` — seller voluntarily refunds buyer anytime while `Funded`.
  - `refund_by_buyer(id)` — buyer claims refund once ledger timestamp `>= deadline`.
- **Public read & shareable detail URL:** `get_escrow(id)` is read-only without auth; every escrow has a shareable `/escrow/:id` page for counterparties.
- **Safety & UX:** Checks-Effects-Interactions state transitions, explicit `require_auth()`, `checked_add` arithmetic, instance + persistent TTL extension, confirmation dialogs before irreversible transfers, 4-stage transaction progress (`Simulating → Sign in Freighter → Submitting → Confirmed`), and `bigint` token math end-to-end.

## Prerequisites

Verified toolchain versions:

- **Rust:** `1.100.1` with target `wasm32v1-none`
- **Stellar CLI:** `30.0.1`
- **soroban-sdk:** `30.0.0` (Protocol 30)
- **Node.js:** `v20.19.2`
- **@stellar/stellar-sdk:** `17.5.0`
- **Browser Wallet:** [Freighter](https://www.freighter.app/) switched to **Testnet**

## Quick Start (Frontend against Existing Testnet Contract)

```bash
# 1. Install frontend dependencies
npm install

# 2. Create local env file from example
cp .env.example .env.local

# 3. Start dev server (http://localhost:5173)
npm run dev
```

In Freighter:
1. Switch network to **Testnet**.
2. Fund your address with free Testnet XLM via Friendbot (`https://friendbot.stellar.org/?addr=<YOUR_G_ADDRESS>`).
3. Click **Connect wallet** → **New escrow** to lock XLM and test **Release funds** or **Claim refund**.

## Run Tests & Builds

```bash
# Smart contract unit tests (25 escrow + 1 warm-up counter)
cargo test

# Build optimized Soroban WASM
stellar contract build --package escrow

# Frontend unit & flow tests (38 tests across 10 files)
npm run test

# TypeScript strict check + production bundle
npm run build
```

## Deploy Your Own Contract Instance (Optional)

```bash
# 1. Generate and fund a Testnet identity
stellar keys generate developer --network testnet --fund

# 2. Build WASM
stellar contract build --package escrow

# 3. Deploy to Stellar Testnet (prints a new Contract ID C...)
stellar contract deploy \
  --wasm target/wasm32v1-none/release/escrow.wasm \
  --source-account developer \
  --network testnet

# 4. Regenerate TypeScript bindings (if contract ABI changed)
stellar contract bindings typescript \
  --wasm target/wasm32v1-none/release/escrow.wasm \
  --output-dir src/bindings/escrow \
  --overwrite
npx tsc -p src/bindings/escrow/tsconfig.json

# 5. Update VITE_ESCROW_CONTRACT_ID in .env.local
```

## CLI Example (Create → Get → Release)

```bash
# Lock 1 XLM (10,000,000 stroops) using Testnet native XLM SAC
stellar contract invoke \
  --id CBQDLOTSPEVYNKO4STQC7L2DL3YNPDPPA5MFWZI6M4SBWMX2U33PTFO6 \
  --source-account developer \
  --network testnet \
  -- create \
  --buyer <BUYER_G_ADDRESS> \
  --seller <SELLER_G_ADDRESS> \
  --token CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC \
  --amount 10000000 \
  --deadline 2000000000

# Read escrow state (read-only simulation, no gas)
stellar contract invoke \
  --id CBQDLOTSPEVYNKO4STQC7L2DL3YNPDPPA5MFWZI6M4SBWMX2U33PTFO6 \
  --source-account developer \
  --network testnet \
  -- get_escrow --id 1

# Release funds to seller (signed by buyer)
stellar contract invoke \
  --id CBQDLOTSPEVYNKO4STQC7L2DL3YNPDPPA5MFWZI6M4SBWMX2U33PTFO6 \
  --source-account developer \
  --network testnet \
  -- release --id 1
```

## Project Structure

```text
escrow/
├── Cargo.toml                  # Rust workspace (soroban-sdk v30)
├── contracts/
│   ├── counter/                # Phase 1 warm-up contract
│   └── escrow/src/
│       ├── lib.rs              # Escrow contract entrypoints
│       ├── types.rs            # Status, Escrow, DataKey, Error, Events
│       ├── storage.rs          # Instance counter, persistent escrows, TTL
│       └── test.rs             # 25 unit & security tests
├── src/
│   ├── bindings/escrow/        # Generated TypeScript contract bindings
│   ├── lib/                    # RPC client, bigint formatting, validation, grouping
│   ├── hooks/                  # Freighter wallet & theme hooks
│   ├── components/             # UI components, confirmation dialog, tx progress
│   └── pages/                  # Dashboard, 3-step Create wizard, /escrow/:id detail
├── docs/                       # PRD, CONTRACT_SPEC, DESIGN, TASKS
└── .env.example                # Testnet contract ID & RPC template
```

## Notes

- **Testnet only:** Do not use mainnet keys or real assets. Stellar Testnet resets periodically; re-run the deploy commands above after a reset.
- **No backend indexer:** Escrow discovery scans sequential contract IDs in parallel batches directly against Soroban RPC.
