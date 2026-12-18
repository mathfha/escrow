export type EscrowStatus = "Funded" | "Released" | "Refunded";

export type EscrowRole = "Buyer" | "Seller" | "Viewer";

export interface TokenMeta {
  address: string;
  symbol: string;
  decimals: number;
}

export type TxPhase = "simulating" | "signing" | "sending" | "done";

export const XLM_TESTNET_ADDRESS =
  "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

export const USDC_TESTNET_ADDRESS =
  "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

/** Buffer 1 XLM agar akun tidak kehabisan saldo untuk fee & base reserve. */
export const XLM_FEE_RESERVE_STROOPS = 10_000_000n;

export const TESTNET_TOKENS: readonly TokenMeta[] = [
  {
    address: XLM_TESTNET_ADDRESS,
    symbol: "XLM",
    decimals: 7,
  },
  {
    address: USDC_TESTNET_ADDRESS,
    symbol: "USDC",
    decimals: 7,
  },
];

export interface CreateEscrowInput {
  seller: string;
  token: string;
  tokenSymbol: string;
  tokenDecimals: number;
  amount: bigint;
  deadline: bigint; // Unix timestamp (detik)
}

/**
 * Representasi data Escrow di frontend sesuai `docs/CONTRACT_SPEC.md`.
 * Angka on-chain (`id`, `amount`, `deadline`) memakai `bigint` agar aman
 * terhadap tipe `u64` dan `i128` dari Soroban tanpa kehilangan presisi.
 */
export interface EscrowRecord {
  id: bigint;
  buyer: string;
  seller: string;
  token: string;
  tokenSymbol: string;
  tokenDecimals: number | null;
  amount: bigint;
  deadline: bigint; // Unix timestamp (detik)
  status: EscrowStatus;
}

export function getUserRole(
  escrow: Pick<EscrowRecord, "buyer" | "seller">,
  walletAddress: string | null
): EscrowRole {
  if (!walletAddress) return "Viewer";
  if (escrow.buyer === walletAddress) return "Buyer";
  if (escrow.seller === walletAddress) return "Seller";
  return "Viewer";
}

export function getCounterparty(
  escrow: Pick<EscrowRecord, "buyer" | "seller">,
  walletAddress: string | null
): string {
  if (walletAddress && escrow.seller === walletAddress) {
    return escrow.buyer;
  }
  return escrow.seller;
}
