import type { EscrowRecord } from "./escrow";

export const DEV_PREVIEW_WALLET =
  "GABC2X7Q4L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2AX7QD";

const USDC_TESTNET_SAC =
  "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const XLM_TESTNET_SAC =
  "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

function toUnixSec(isoLocal: string): bigint {
  return BigInt(Math.floor(new Date(isoLocal).getTime() / 1000));
}

/**
 * Data contoh khusus mode dev lokal sebelum contract testnet ter-deploy
 * (`VITE_ESCROW_CONTRACT_ID` belum diset). Urutan dan nilainya mengikuti
 * desain halaman Dashboard Escrow di FigCraft.
 */
export const DEV_SAMPLE_ESCROWS: readonly EscrowRecord[] = [
  {
    id: 5n,
    buyer: DEV_PREVIEW_WALLET,
    seller: "GDR4M2X7Q5L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2K7MP",
    token: USDC_TESTNET_SAC,
    tokenSymbol: "USDC",
    tokenDecimals: 7,
    amount: 2_500_000_000n, // 250.00 USDC
    deadline: toUnixSec("2026-12-20T14:00:00"),
    status: "Funded",
  },
  {
    id: 4n,
    buyer: "GB7Q3L7N5P2V7W4Y6B2C7D3F5H7J7K2M4N6P7Q2R2S4T6U7W2X3AN2VT",
    seller: DEV_PREVIEW_WALLET,
    token: XLM_TESTNET_SAC,
    tokenSymbol: "XLM",
    tokenDecimals: 7,
    amount: 12_000_000_000n, // 1,200.00 XLM
    deadline: toUnixSec("2026-12-24T09:00:00"),
    status: "Funded",
  },
  {
    id: 3n,
    buyer: DEV_PREVIEW_WALLET,
    seller: "GCX74M2Q7L5N7P3V6W2Y7B4C2D7F5H7J3K6M2N7P4Q7R2S5T7U3AP4LA",
    token: USDC_TESTNET_SAC,
    tokenSymbol: "USDC",
    tokenDecimals: 7,
    amount: 805_000_000n, // 80.50 USDC
    deadline: toUnixSec("2026-12-12T18:00:00"),
    status: "Funded",
  },
  {
    id: 2n,
    buyer: DEV_PREVIEW_WALLET,
    seller: "GDF27N5Q3L7M4P6V7W2Y5B7C4D2F7H3J6K7M2N5P7Q4R7S2T3U6AW7RK",
    token: USDC_TESTNET_SAC,
    tokenSymbol: "USDC",
    tokenDecimals: 7,
    amount: 4_000_000_000n, // 400.00 USDC
    deadline: toUnixSec("2026-12-05T12:00:00"),
    status: "Released",
  },
  {
    id: 1n,
    buyer: "GA7M6P2Q7L4N7R3V5W7Y2B6C7D4F2H7J2K5M7N3P6Q7R4S2T7U5AT5YC",
    seller: DEV_PREVIEW_WALLET,
    token: XLM_TESTNET_SAC,
    tokenSymbol: "XLM",
    tokenDecimals: 7,
    amount: 5_000_000_000n, // 500.00 XLM
    deadline: toUnixSec("2026-11-28T20:00:00"),
    status: "Refunded",
  },
];

export const DEV_SAMPLE_TX_HASH =
  "9f3c8b2d7e4a6f1c9b8d5e3a2f7c4b6e8d1a9f3c5b7e2d4a6f8c1b3e5d4a1e2d";
