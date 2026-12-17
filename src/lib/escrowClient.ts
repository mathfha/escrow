import { signTransaction as freighterSignTransaction } from "@stellar/freighter-api";
import {
  Account,
  Address,
  Contract,
  Networks,
  TransactionBuilder,
  rpc as StellarRpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import type { AssembledTransaction } from "@stellar/stellar-sdk/contract";
import {
  Client as EscrowBindingsClient,
  type Escrow as ChainEscrow,
} from "../bindings/escrow/dist/index.js";
import type { EscrowActionKind } from "../components/EscrowInspector";
import {
  TESTNET_TOKENS,
  type CreateEscrowInput,
  type EscrowRecord,
  type EscrowStatus,
  type TxPhase,
} from "./escrow";

export const TESTNET_RPC_URL =
  import.meta.env.VITE_STELLAR_RPC_URL || "https://soroban-testnet.stellar.org";

export const ESCROW_CONTRACT_ID =
  import.meta.env.VITE_ESCROW_CONTRACT_ID || "";

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || ""
).replace(/\/+$/, "");

const MAX_ESCROW_SCAN = 100n;
const SCAN_BATCH_SIZE = 10;
const DUMMY_SOURCE_ACCOUNT =
  "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

const CONTRACT_ERROR_MESSAGES: Readonly<Record<number, string>> = {
  1: "Escrow not found on-chain.",
  2: "Amount must be greater than 0.",
  3: "Deadline must be in the future.",
  4: "This escrow is already finalized and cannot be modified.",
  5: "This wallet is not authorized for that action.",
  6: "Deadline has not been reached yet. Buyer can claim a refund once it expires.",
  7: "Buyer and seller addresses cannot be the same.",
};

const CONTRACT_ERROR_NAMES: Readonly<Record<string, number>> = {
  NotFound: 1,
  InvalidAmount: 2,
  InvalidDeadline: 3,
  InvalidStatus: 4,
  NotAuthorized: 5,
  DeadlineNotReached: 6,
  SameParty: 7,
};

export function mapContractError(error: unknown): string {
  if (typeof error === "number" && error in CONTRACT_ERROR_MESSAGES) {
    return CONTRACT_ERROR_MESSAGES[error]!;
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    const rawMsg = String((error as { message: unknown }).message);
    if (rawMsg in CONTRACT_ERROR_NAMES) {
      return CONTRACT_ERROR_MESSAGES[CONTRACT_ERROR_NAMES[rawMsg]!]!;
    }
  }

  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Transaction failed.";

  const contractCodeMatch = raw.match(/Error\(Contract,\s*#(\d+)\)/i);
  if (contractCodeMatch?.[1]) {
    const code = Number(contractCodeMatch[1]);
    if (code in CONTRACT_ERROR_MESSAGES) {
      return CONTRACT_ERROR_MESSAGES[code]!;
    }
  }

  for (const [name, code] of Object.entries(CONTRACT_ERROR_NAMES)) {
    if (raw.includes(name)) {
      return CONTRACT_ERROR_MESSAGES[code]!;
    }
  }

  const lower = raw.toLowerCase();
  if (
    lower.includes("declined") ||
    lower.includes("rejected") ||
    lower.includes("cancel")
  ) {
    return "Transaction rejected in Freighter.";
  }

  if (lower.includes("auth, invalidaction") || lower.includes("not authorized")) {
    return CONTRACT_ERROR_MESSAGES[5]!;
  }

  if (lower.includes("balance") || lower.includes("insufficient")) {
    return "Insufficient token balance in your wallet for this transaction.";
  }

  if (lower.includes("failed to fetch") || lower.includes("networkerror")) {
    return "Could not reach Stellar Testnet RPC. Check your connection and try again.";
  }

  return raw || "Transaction failed.";
}

export interface ApiEscrowDto {
  id: string;
  buyer: string;
  seller: string;
  token: string;
  amount: string;
  deadline: string;
  status: EscrowStatus;
}

function buildRecordFromFields(fields: {
  id: bigint;
  buyer: string;
  seller: string;
  token: string;
  amount: bigint;
  deadline: bigint;
  status: EscrowStatus;
}): EscrowRecord {
  const tokenMeta = TESTNET_TOKENS.find((item) => item.address === fields.token);

  return {
    id: fields.id,
    buyer: fields.buyer,
    seller: fields.seller,
    token: fields.token,
    tokenSymbol: tokenMeta?.symbol ?? "TOKEN",
    tokenDecimals: tokenMeta?.decimals ?? 7,
    amount: fields.amount,
    deadline: fields.deadline,
    status: fields.status,
  };
}

export function mapChainEscrowToRecord(
  id: bigint,
  chain: ChainEscrow
): EscrowRecord {
  return buildRecordFromFields({
    id,
    buyer: chain.buyer,
    seller: chain.seller,
    token: chain.token,
    amount: chain.amount,
    deadline: chain.deadline,
    status: chain.status.tag,
  });
}

export function mapApiEscrowToRecord(dto: ApiEscrowDto): EscrowRecord {
  return buildRecordFromFields({
    id: BigInt(dto.id),
    buyer: dto.buyer,
    seller: dto.seller,
    token: dto.token,
    amount: BigInt(dto.amount),
    deadline: BigInt(dto.deadline),
    status: dto.status,
  });
}

function resolveApiBaseUrl(explicitBaseUrl?: string): string | null {
  if (explicitBaseUrl !== undefined) {
    return explicitBaseUrl.replace(/\/+$/, "");
  }
  if (API_BASE_URL) return API_BASE_URL;
  if (import.meta.env.DEV && import.meta.env.MODE !== "test") return "";
  return null;
}

export async function fetchEscrowsFromApi(
  walletAddress: string,
  options: { baseUrl?: string; fetchImpl?: typeof fetch; limit?: number } = {}
): Promise<EscrowRecord[]> {
  const baseUrl = resolveApiBaseUrl(options.baseUrl);
  if (baseUrl === null) {
    throw new Error("Backend API is not configured.");
  }
  const fetchFn = options.fetchImpl ?? fetch;
  const limit = options.limit ?? 200;
  const url = `${baseUrl}/api/escrows?wallet=${encodeURIComponent(walletAddress)}&limit=${limit}`;

  const res = await fetchFn(url);
  if (!res.ok) {
    throw new Error(`Indexer API returned HTTP ${res.status}`);
  }
  const payload = (await res.json()) as { escrows?: ApiEscrowDto[] };
  if (!Array.isArray(payload.escrows)) {
    throw new Error("Unexpected indexer API response.");
  }
  return payload.escrows.map(mapApiEscrowToRecord);
}

export async function fetchEscrowByIdFromApi(
  id: bigint,
  options: { baseUrl?: string; fetchImpl?: typeof fetch } = {}
): Promise<EscrowRecord | null> {
  const baseUrl = resolveApiBaseUrl(options.baseUrl);
  if (baseUrl === null) {
    throw new Error("Backend API is not configured.");
  }
  const fetchFn = options.fetchImpl ?? fetch;
  const res = await fetchFn(`${baseUrl}/api/escrows/${id.toString()}`);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Indexer API returned HTTP ${res.status}`);
  }
  const dto = (await res.json()) as ApiEscrowDto;
  return mapApiEscrowToRecord(dto);
}

export async function triggerBackendSync(
  options: { baseUrl?: string; fetchImpl?: typeof fetch } = {}
): Promise<boolean> {
  const baseUrl = resolveApiBaseUrl(options.baseUrl);
  if (baseUrl === null) return false;
  const fetchFn = options.fetchImpl ?? fetch;
  try {
    const res = await fetchFn(`${baseUrl}/api/escrows/sync`, { method: "POST" });
    return res.ok;
  } catch {
    return false;
  }
}

function createBindingsClient(publicKey?: string): EscrowBindingsClient {
  if (!ESCROW_CONTRACT_ID) {
    throw new Error(
      "Escrow contract is not configured. Set VITE_ESCROW_CONTRACT_ID after deploying to Testnet."
    );
  }

  return new EscrowBindingsClient({
    contractId: ESCROW_CONTRACT_ID,
    networkPassphrase: Networks.TESTNET,
    rpcUrl: TESTNET_RPC_URL,
    publicKey,
    signTransaction: async (xdr, opts) => {
      const signed = await freighterSignTransaction(xdr, {
        networkPassphrase: opts?.networkPassphrase ?? Networks.TESTNET,
        address: opts?.address ?? publicKey,
      });

      if (signed.error) {
        const msg =
          typeof signed.error === "string"
            ? signed.error
            : signed.error.message || "Transaction rejected in Freighter.";
        throw new Error(msg);
      }

      return {
        signedTxXdr: signed.signedTxXdr,
        signerAddress: signed.signerAddress,
      };
    },
  });
}

/**
 * Memindai escrow ID berurutan `1..maxScan` dalam batch paralel agar cepat,
 * berhenti pada batch pertama yang menemui `null` (NotFound), dan memfilter
 * hanya escrow milik `walletAddress` (sebagai buyer atau seller).
 */
export async function scanEscrowsInBatches(
  loadById: (id: bigint) => Promise<EscrowRecord | null>,
  walletAddress: string | null,
  options: { batchSize?: number; maxScan?: bigint } = {}
): Promise<EscrowRecord[]> {
  const batchSize = options.batchSize ?? SCAN_BATCH_SIZE;
  const maxScan = options.maxScan ?? MAX_ESCROW_SCAN;
  const collected: EscrowRecord[] = [];

  for (let start = 1n; start <= maxScan; start += BigInt(batchSize)) {
    const ids: bigint[] = [];
    for (
      let offset = 0n;
      offset < BigInt(batchSize) && start + offset <= maxScan;
      offset += 1n
    ) {
      ids.push(start + offset);
    }

    const batch = await Promise.all(ids.map((id) => loadById(id)));
    let hitEnd = false;

    for (const record of batch) {
      if (record === null) {
        hitEnd = true;
        break;
      }
      if (
        !walletAddress ||
        record.buyer === walletAddress ||
        record.seller === walletAddress
      ) {
        collected.push(record);
      }
    }

    if (hitEnd) break;
  }

  return collected.reverse();
}

export async function fetchEscrowById(
  id: bigint,
  publicKey?: string
): Promise<EscrowRecord | null> {
  try {
    return await fetchEscrowByIdFromApi(id);
  } catch {
    // Fallback ke Soroban RPC langsung bila backend indexer belum dijalankan.
  }

  const client = createBindingsClient(publicKey);
  const assembled = await client.get_escrow({ id });
  if (assembled.result.isErr()) {
    return null;
  }
  return mapChainEscrowToRecord(id, assembled.result.unwrap());
}

export async function fetchMyEscrows(
  walletAddress: string
): Promise<EscrowRecord[]> {
  try {
    return await fetchEscrowsFromApi(walletAddress);
  } catch {
    // Fallback ke scan batch RPC langsung bila backend indexer belum dijalankan.
  }

  const client = createBindingsClient(walletAddress);
  return scanEscrowsInBatches(async (id) => {
    const assembled = await client.get_escrow({ id });
    if (assembled.result.isErr()) return null;
    return mapChainEscrowToRecord(id, assembled.result.unwrap());
  }, walletAddress);
}

/**
 * Membaca saldo token standar Soroban (SAC / SEP-41) melalui simulasi `balance(id)`.
 * Mengembalikan `0n` bila akun belum ada di ledger atau belum memiliki saldo token.
 */
export async function fetchTokenBalance(
  tokenAddress: string,
  ownerAddress: string
): Promise<bigint | null> {
  try {
    const server = new StellarRpc.Server(TESTNET_RPC_URL);
    const source = new Account(DUMMY_SOURCE_ACCOUNT, "0");
    const contract = new Contract(tokenAddress);
    const tx = new TransactionBuilder(source, {
      fee: "100",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        contract.call("balance", Address.fromString(ownerAddress).toScVal())
      )
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (!StellarRpc.Api.isSimulationSuccess(sim) || !sim.result) {
      return 0n;
    }

    const nativeVal = scValToNative(sim.result.retval);
    if (typeof nativeVal === "bigint") return nativeVal;
    if (typeof nativeVal === "number") return BigInt(nativeVal);
    if (typeof nativeVal === "string") return BigInt(nativeVal);
    return 0n;
  } catch {
    return null;
  }
}

async function signAndSendWithPhases<T>(
  assembled: AssembledTransaction<T>,
  onPhase?: (phase: TxPhase) => void
) {
  onPhase?.("signing");
  await assembled.sign();
  onPhase?.("sending");
  const sent = await assembled.send();
  onPhase?.("done");
  return sent;
}

export async function submitCreateEscrow(
  buyer: string,
  input: CreateEscrowInput,
  onPhase?: (phase: TxPhase) => void
): Promise<{ id: bigint; txHash: string }> {
  onPhase?.("simulating");
  const client = createBindingsClient(buyer);
  const assembled = await client.create({
    buyer,
    seller: input.seller,
    token: input.token,
    amount: input.amount,
    deadline: input.deadline,
  });

  if (assembled.result.isErr()) {
    throw new Error(mapContractError(assembled.result.unwrapErr()));
  }

  const sent = await signAndSendWithPhases(assembled, onPhase);
  if (sent.result.isErr()) {
    throw new Error(mapContractError(sent.result.unwrapErr()));
  }

  const id = sent.result.unwrap();
  const txHash = sent.sendTransactionResponse?.hash ?? "";
  return { id, txHash };
}

export async function submitEscrowAction(
  walletAddress: string,
  id: bigint,
  action: EscrowActionKind,
  onPhase?: (phase: TxPhase) => void
): Promise<{ txHash: string }> {
  onPhase?.("simulating");
  const client = createBindingsClient(walletAddress);

  const assembled =
    action === "release"
      ? await client.release({ id })
      : action === "refund_seller"
        ? await client.refund_by_seller({ id })
        : await client.refund_by_buyer({ id });

  if (assembled.result.isErr()) {
    throw new Error(mapContractError(assembled.result.unwrapErr()));
  }

  const sent = await signAndSendWithPhases(assembled, onPhase);
  if (sent.result.isErr()) {
    throw new Error(mapContractError(sent.result.unwrapErr()));
  }

  const txHash = sent.sendTransactionResponse?.hash ?? "";
  return { txHash };
}
