import { describe, expect, it, vi } from "vitest";
import { TESTNET_TOKENS, type EscrowRecord } from "./escrow";
import {
  fetchEscrowByIdFromApi,
  fetchEscrowsFromApi,
  mapApiEscrowToRecord,
  mapChainEscrowToRecord,
  mapContractError,
  scanEscrowsInBatches,
  triggerBackendSync,
} from "./escrowClient";

describe("mapContractError", () => {
  it("maps numeric contract error codes 1..7 to clear Web3 English messages", () => {
    expect(mapContractError(1)).toMatch(/not found/i);
    expect(mapContractError(2)).toMatch(/greater than 0/i);
    expect(mapContractError(3)).toMatch(/in the future/i);
    expect(mapContractError(4)).toMatch(/already finalized/i);
    expect(mapContractError(5)).toMatch(/not authorized/i);
    expect(mapContractError(6)).toMatch(/Deadline has not been reached/i);
    expect(mapContractError(7)).toMatch(/cannot be the same/i);
  });

  it("maps bindings error objects and HostError strings", () => {
    expect(mapContractError({ message: "DeadlineNotReached" })).toMatch(
      /Deadline has not been reached/i
    );
    expect(
      mapContractError(new Error("HostError: Error(Contract, #4)"))
    ).toMatch(/already finalized/i);
    expect(mapContractError(new Error("User declined access"))).toMatch(
      /rejected in Freighter/i
    );
    expect(mapContractError(new Error("insufficient balance"))).toMatch(
      /Insufficient token balance/i
    );
  });
});

describe("mapChainEscrowToRecord", () => {
  it("maps Soroban bindings Escrow struct to frontend EscrowRecord with token metadata", () => {
    const xlm = TESTNET_TOKENS.find((t) => t.symbol === "XLM")!;
    const record = mapChainEscrowToRecord(1n, {
      buyer: "GDMMMU4EOQB6DLEGKZKIP4YMAZREQGIEXKBCLJ6CZTIJOLCJCT3FDMEG",
      seller: "GB2X3GWIBUJ3REPYPFOWQ7XVU2EPDE4K65NZD4E6JHNUXANG7OBSUWBT",
      token: xlm.address,
      amount: 10_000_000n,
      deadline: 2_000_000_000n,
      status: { tag: "Funded", values: undefined },
    });

    expect(record.id).toBe(1n);
    expect(record.tokenSymbol).toBe("XLM");
    expect(record.tokenDecimals).toBe(7);
    expect(record.amount).toBe(10_000_000n);
    expect(record.status).toBe("Funded");
  });
});

describe("scanEscrowsInBatches", () => {
  const MY_WALLET = "GABC2X7Q4L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2AX7QD";
  const OTHER_A = "GDR4M2X7Q5L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2K7MP";
  const OTHER_B = "GB7Q3L7N5P2V7W4Y6B2C7D3F5H7J7K2M4N6P7Q2R2S4T6U7W2X3AN2VT";

  it("filters escrows to only buyer/seller matches and stops scanning at NotFound", async () => {
    const store = new Map<bigint, EscrowRecord>([
      [
        1n,
        {
          id: 1n,
          buyer: MY_WALLET,
          seller: OTHER_A,
          token: TESTNET_TOKENS[0]!.address,
          tokenSymbol: "XLM",
          tokenDecimals: 7,
          amount: 10_000_000n,
          deadline: 2_000_000_000n,
          status: "Funded",
        },
      ],
      [
        2n,
        {
          id: 2n,
          buyer: OTHER_A,
          seller: OTHER_B,
          token: TESTNET_TOKENS[0]!.address,
          tokenSymbol: "XLM",
          tokenDecimals: 7,
          amount: 20_000_000n,
          deadline: 2_000_000_000n,
          status: "Funded",
        },
      ],
      [
        3n,
        {
          id: 3n,
          buyer: OTHER_A,
          seller: MY_WALLET,
          token: TESTNET_TOKENS[0]!.address,
          tokenSymbol: "XLM",
          tokenDecimals: 7,
          amount: 30_000_000n,
          deadline: 2_000_000_000n,
          status: "Released",
        },
      ],
    ]);

    const loadById = vi.fn(async (id: bigint) => store.get(id) ?? null);
    const result = await scanEscrowsInBatches(loadById, MY_WALLET, {
      batchSize: 2,
      maxScan: 20n,
    });

    // Should return newest-first and exclude id 2n (belongs to OTHER_A/OTHER_B)
    expect(result.map((r) => r.id)).toEqual([3n, 1n]);
    // Batch 1: [1n, 2n], Batch 2: [3n, 4n (null -> stop)] -> only 4 calls, not 20
    expect(loadById).toHaveBeenCalledTimes(4);
  });
});

describe("backend indexer REST client", () => {
  const BUYER = "GABC2X7Q4L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2AX7QD";
  const SELLER = "GDR4M2X7Q5L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2K7MP";

  it("maps API string numbers into exact bigint without precision loss", () => {
    const xlm = TESTNET_TOKENS.find((t) => t.symbol === "XLM")!;
    const record = mapApiEscrowToRecord({
      id: "105",
      buyer: BUYER,
      seller: SELLER,
      token: xlm.address,
      amount: "90071992547409930000000",
      deadline: "2000000000",
      status: "Funded",
    });

    expect(record.id).toBe(105n);
    expect(record.amount).toBe(90_071_992_547_409_930_000_000n);
    expect(record.deadline).toBe(2_000_000_000n);
    expect(record.tokenSymbol).toBe("XLM");
  });

  it("fetches wallet escrows, single escrow (including 404), and triggers sync", async () => {
    const xlm = TESTNET_TOKENS.find((t) => t.symbol === "XLM")!;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/escrows/sync") && init?.method === "POST") {
        return new Response(JSON.stringify({ total_on_chain: 105 }), { status: 200 });
      }
      if (url.includes("/api/escrows?wallet=")) {
        return new Response(
          JSON.stringify({
            escrows: [
              {
                id: "105",
                buyer: BUYER,
                seller: SELLER,
                token: xlm.address,
                amount: "10000000",
                deadline: "2000000000",
                status: "Funded",
              },
            ],
            total: 1,
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/api/escrows/999")) {
        return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
      }
      return new Response("unexpected", { status: 500 });
    });

    const escrows = await fetchEscrowsFromApi(BUYER, {
      baseUrl: "http://localhost:3001",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(escrows).toHaveLength(1);
    expect(escrows[0]!.id).toBe(105n);

    const missing = await fetchEscrowByIdFromApi(999n, {
      baseUrl: "http://localhost:3001",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(missing).toBeNull();

    const synced = await triggerBackendSync({
      baseUrl: "http://localhost:3001",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(synced).toBe(true);
  });
});
