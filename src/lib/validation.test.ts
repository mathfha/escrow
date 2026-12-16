import { describe, expect, it } from "vitest";
import { parseTokenAmount } from "./format";
import { validateCreateForm } from "./validation";

const BUYER = "GABC2X7Q8L5N3P9V2W6Y4B8C1D5F7H9J2K4M6N8P0Q2R4S6T8U0X7QD";
const SELLER = "GDR4M2X7Q8L5N3P9V2W6Y4B8C1D5F7H9J2K4M6N8P0Q2R4S6T8U0K9MP";
const TOKEN = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";

// Catatan: Stellar StrKey base32 memakai A-Z dan 2-7 (tanpa 0, 1, 8, 9), panjang 56 karakter.
const VALID_BUYER = "GABC2X7Q4L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2AX7QD";
const VALID_SELLER = "GDR4M2X7Q5L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2K7MP";

describe("parseTokenAmount", () => {
  it("parses valid decimal amounts to bigint stroops without floating point", () => {
    expect(parseTokenAmount("250.00", 7)).toEqual({
      ok: true,
      value: 2_500_000_000n,
    });
    expect(parseTokenAmount("0.0000001", 7)).toEqual({ ok: true, value: 1n });
    expect(parseTokenAmount("1200", 7)).toEqual({
      ok: true,
      value: 12_000_000_000n,
    });
  });

  it("rejects zero, negative, comma, invalid text, and excess decimals", () => {
    expect(parseTokenAmount("0", 7)).toEqual({
      ok: false,
      reason: "non_positive",
    });
    expect(parseTokenAmount("-5", 7)).toEqual({
      ok: false,
      reason: "non_positive",
    });
    expect(parseTokenAmount("250,50", 7)).toEqual({
      ok: false,
      reason: "comma_not_allowed",
    });
    expect(parseTokenAmount("1.12345678", 7)).toEqual({
      ok: false,
      reason: "too_many_decimals",
    });
    expect(parseTokenAmount("abc", 7)).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("validateCreateForm", () => {
  const fixedNowMs = new Date("2026-12-15T20:55:00").getTime();

  it("rejects SameParty, non-positive amount, and past deadline", () => {
    const res = validateCreateForm(
      {
        seller: VALID_BUYER,
        tokenAddress: TOKEN,
        tokenDecimals: 7,
        amount: "0",
        deadline: "2026-12-10T10:00",
      },
      VALID_BUYER,
      fixedNowMs
    );

    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.errors.seller).toMatch(/cannot match your connected wallet/i);
      expect(res.errors.amount).toMatch(/greater than 0/i);
      expect(res.errors.deadline).toMatch(/Deadline has passed/i);
    }
  });

  it("rejects invalid Stellar public key and contract ID", () => {
    const res = validateCreateForm(
      {
        seller: SELLER, // mengandung digit '0'/'8'/'9' yang bukan base32 StrKey
        tokenAddress: "INVALID_CONTRACT",
        tokenDecimals: 7,
        amount: "10",
        deadline: "2026-12-20T14:00",
      },
      BUYER,
      fixedNowMs
    );

    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.errors.seller).toMatch(/Invalid Stellar address format/i);
      expect(res.errors.tokenAddress).toMatch(
        /Invalid token contract format/i
      );
    }
  });

  it("accepts valid form and returns exact bigint amount and deadline", () => {
    const res = validateCreateForm(
      {
        seller: VALID_SELLER,
        tokenAddress: TOKEN,
        tokenDecimals: 7,
        amount: "250.00",
        deadline: "2026-12-20T14:00",
      },
      VALID_BUYER,
      fixedNowMs
    );

    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.data.seller).toBe(VALID_SELLER);
      expect(res.data.tokenAddress).toBe(TOKEN);
      expect(res.data.amount).toBe(2_500_000_000n);
      expect(res.data.deadlineSec).toBe(
        BigInt(Math.floor(new Date("2026-12-20T14:00").getTime() / 1000))
      );
    }
  });
});
