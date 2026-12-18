import { describe, expect, it, vi } from "vitest";
import { TESTNET_TOKENS, type EscrowRecord } from "./escrow";
import {
  attachTokenMetadata,
  fetchTokenMetadata,
  mapChainEscrowToRecord,
  mapContractError,
  readTokenMetadata,
  scanEscrowsInBatches,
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

  it("does not assume metadata for an unknown token contract", () => {
    const record = mapChainEscrowToRecord(2n, {
      buyer: "GDMMMU4EOQB6DLEGKZKIP4YMAZREQGIEXKBCLJ6CZTIJOLCJCT3FDMEG",
      seller: "GB2X3GWIBUJ3REPYPFOWQ7XVU2EPDE4K65NZD4E6JHNUXANG7OBSUWBT",
      token: `C${"A".repeat(55)}`,
      amount: 10_000_000n,
      deadline: 2_000_000_000n,
      status: { tag: "Funded", values: undefined },
    });

    expect(record.tokenSymbol).toBe("Unknown token");
    expect(record.tokenDecimals).toBeNull();
  });
});

describe("token metadata", () => {
  it.each([6, 8, 18])("reads SEP-41 symbol and %i decimals", async (decimals) => {
    const readOnlyCall = vi.fn(
      async (_address: string, method: "decimals" | "symbol") =>
        method === "decimals" ? decimals : "CUSTOM"
    );

    await expect(
      readTokenMetadata(`C${"B".repeat(55)}`, readOnlyCall)
    ).resolves.toEqual({
      address: `C${"B".repeat(55)}`,
      symbol: "CUSTOM",
      decimals,
    });
    expect(readOnlyCall).toHaveBeenCalledWith(
      `C${"B".repeat(55)}`,
      "decimals"
    );
    expect(readOnlyCall).toHaveBeenCalledWith(`C${"B".repeat(55)}`, "symbol");
  });

  it("rejects invalid decimals and empty symbols", async () => {
    const address = `C${"C".repeat(55)}`;
    await expect(
      readTokenMetadata(address, async (_address, method) =>
        method === "decimals" ? 39 : "CUSTOM"
      )
    ).rejects.toThrow(/unsupported decimals/i);
    await expect(
      readTokenMetadata(address, async (_address, method) =>
        method === "decimals" ? 7 : "  "
      )
    ).rejects.toThrow(/empty symbol/i);
  });

  it("caches metadata by token address and retries failed metadata reads", async () => {
    const address = `C${"D".repeat(55)}`;
    const readOnlyCall = vi.fn(
      async (_address: string, method: "decimals" | "symbol") =>
        method === "decimals" ? 8 : "CACHED"
    );

    await fetchTokenMetadata(address, readOnlyCall);
    await fetchTokenMetadata(address, vi.fn());
    expect(readOnlyCall).toHaveBeenCalledTimes(2);

    const retryAddress = `C${"E".repeat(55)}`;
    await expect(
      fetchTokenMetadata(retryAddress, async () => {
        throw new Error("temporary RPC error");
      })
    ).rejects.toThrow("temporary RPC error");
    await expect(
      fetchTokenMetadata(retryAddress, async (_address, method) =>
        method === "decimals" ? 18 : "RETRY"
      )
    ).resolves.toMatchObject({ symbol: "RETRY", decimals: 18 });
  });

  it("attaches valid metadata and leaves failed metadata explicitly unknown", async () => {
    const record = mapChainEscrowToRecord(3n, {
      buyer: "GDMMMU4EOQB6DLEGKZKIP4YMAZREQGIEXKBCLJ6CZTIJOLCJCT3FDMEG",
      seller: "GB2X3GWIBUJ3REPYPFOWQ7XVU2EPDE4K65NZD4E6JHNUXANG7OBSUWBT",
      token: `C${"F".repeat(55)}`,
      amount: 1_000_000_000_000_000_000n,
      deadline: 2_000_000_000n,
      status: { tag: "Funded", values: undefined },
    });

    await expect(
      attachTokenMetadata(record, async (address) => ({
        address,
        symbol: "EIGHTEEN",
        decimals: 18,
      }))
    ).resolves.toMatchObject({
      tokenSymbol: "EIGHTEEN",
      tokenDecimals: 18,
    });
    await expect(
      attachTokenMetadata(record, async () => {
        throw new Error("metadata read failed");
      })
    ).resolves.toMatchObject({
      tokenSymbol: "Unknown token",
      tokenDecimals: null,
    });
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
