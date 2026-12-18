import { describe, expect, it } from "vitest";
import { getCounterparty, getUserRole } from "./escrow";
import {
  formatDeadline,
  formatEscrowAmount,
  formatEscrowId,
  formatRawDecimalInput,
  formatRelativeDeadline,
  formatTokenAmount,
  isDeadlinePassed,
  truncateAddress,
  truncateTxHash,
} from "./format";
import { isTestnetNetwork } from "./wallet";

describe("formatTokenAmount (bigint)", () => {
  it("formats 7-decimal stroops with thousand separators and 2 decimals", () => {
    expect(formatTokenAmount(2_500_000_000n, 7, "USDC")).toBe("250.00 USDC");
    expect(formatTokenAmount(12_000_000_000n, 7, "XLM")).toBe("1,200.00 XLM");
    expect(formatTokenAmount(805_000_000n, 7, "USDC")).toBe("80.50 USDC");
  });

  it("preserves fine fractional digits beyond 2 decimals without precision loss", () => {
    expect(formatTokenAmount(1n, 7, "XLM")).toBe("0.0000001 XLM");
    expect(
      formatTokenAmount(90_071_992_547_409_930_000_000n, 7, "USDC")
    ).toBe("9,007,199,254,740,993.00 USDC");
  });

  it("uses the supplied token precision and refuses unknown precision", () => {
    expect(
      formatEscrowAmount({
        amount: 10_000_000n,
        tokenDecimals: 6,
        tokenSymbol: "SIX",
      })
    ).toBe("10.00 SIX");
    expect(
      formatEscrowAmount({
        amount: 1_000_000_000_000_000_000n,
        tokenDecimals: 18,
        tokenSymbol: "EIGHTEEN",
      })
    ).toBe("1.00 EIGHTEEN");
    expect(
      formatEscrowAmount({
        amount: 10_000_000n,
        tokenDecimals: null,
        tokenSymbol: "Unknown token",
      })
    ).toBe("Amount unavailable (token metadata unavailable)");
  });
});

describe("address, hash, id, and deadline formatting", () => {
  it("formats escrow id with archival ESC prefix padded to 3 digits", () => {
    expect(formatEscrowId(1n)).toBe("ESC-001");
    expect(formatEscrowId(42n)).toBe("ESC-042");
    expect(formatEscrowId(1234n)).toBe("ESC-1234");
  });

  it("truncates Stellar addresses and tx hashes cleanly", () => {
    const addr = "GDR4M2X7Q8L5N3P9V2W6Y4B8C1D5F7H9J2K4M6N8P0Q2R4S6T8U0K9MP";
    expect(truncateAddress(addr)).toBe("GDR4…K9MP");

    const hash =
      "9f3c8b2d7e4a6f1c9b8d5e3a2f7c4b6e8d1a9f3c5b7e2d4a6f8c1b3e5d4a1e2d";
    expect(truncateTxHash(hash)).toBe("9f3c8b…4a1e2d");
  });

  it("formats deadline in English short month format", () => {
    const ts = BigInt(Math.floor(new Date("2026-12-20T14:00:00").getTime() / 1000));
    expect(formatDeadline(ts)).toBe("20 Dec 2026, 14:00");
    expect(isDeadlinePassed(ts, new Date("2026-12-20T14:00:00").getTime())).toBe(
      true
    );
    expect(isDeadlinePassed(ts, new Date("2026-12-20T13:59:59").getTime())).toBe(
      false
    );
  });

  it("formats relative deadlines accurately for future, exact boundary, and past", () => {
    const nowSec = 1_800_000_000n;
    const nowMs = Number(nowSec) * 1000;

    expect(formatRelativeDeadline(nowSec + 30n, nowMs)).toBe("in < 1 min");
    expect(formatRelativeDeadline(nowSec + 900n, nowMs)).toBe("in 15 min");
    expect(formatRelativeDeadline(nowSec + 7_200n, nowMs)).toBe("in 2 hours");
    expect(formatRelativeDeadline(nowSec + 259_200n, nowMs)).toBe("in 3 days");
    expect(formatRelativeDeadline(nowSec, nowMs)).toBe("just expired");
    expect(formatRelativeDeadline(nowSec - 7_200n, nowMs)).toBe(
      "expired 2h ago"
    );
    expect(formatRelativeDeadline(nowSec - 172_800n, nowMs)).toBe(
      "expired 2d ago"
    );
  });

  it("formats raw bigint amount into clean decimal input string", () => {
    expect(formatRawDecimalInput(125_500_000n, 7)).toBe("12.55");
    expect(formatRawDecimalInput(100_000_000n, 7)).toBe("10");
    expect(formatRawDecimalInput(1n, 7)).toBe("0.0000001");
    expect(formatRawDecimalInput(0n, 7)).toBe("0");
  });
});

describe("escrow role and network helpers", () => {
  const buyer = "GBUYER00000000000000000000000000000000000000000000000001";
  const seller = "GSELLER0000000000000000000000000000000000000000000000002";

  it("detects buyer/seller role and counterparty accurately", () => {
    expect(getUserRole({ buyer, seller }, buyer)).toBe("Buyer");
    expect(getCounterparty({ buyer, seller }, buyer)).toBe(seller);

    expect(getUserRole({ buyer, seller }, seller)).toBe("Seller");
    expect(getCounterparty({ buyer, seller }, seller)).toBe(buyer);

    expect(getUserRole({ buyer, seller }, null)).toBe("Viewer");
  });

  it("validates Stellar Testnet network", () => {
    expect(isTestnetNetwork("TESTNET")).toBe(true);
    expect(isTestnetNetwork("PUBLIC")).toBe(false);
    expect(
      isTestnetNetwork("CUSTOM", "Testnet SDF Network ; September 2015")
    ).toBe(true);
  });
});
