import { describe, expect, it } from "vitest";
import type { EscrowRecord } from "./escrow";
import { getNextStepGuidance, groupEscrows } from "./escrowGroups";

const WALLET = "GABC2X7Q4L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2AX7QD";
const OTHER = "GDR4M2X7Q5L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2K7MP";
const TOKEN = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

function makeEscrow(overrides: Partial<EscrowRecord>): EscrowRecord {
  return {
    id: 1n,
    buyer: WALLET,
    seller: OTHER,
    token: TOKEN,
    tokenSymbol: "XLM",
    tokenDecimals: 7,
    amount: 10_000_000n,
    deadline: 2_000_000_000n,
    status: "Funded",
    ...overrides,
  };
}

describe("groupEscrows", () => {
  it("groups buyer Funded into needsAction, seller Funded into waiting, and final into done", () => {
    const eBuyerFunded = makeEscrow({ id: 5n, buyer: WALLET, seller: OTHER, status: "Funded" });
    const eSellerFunded = makeEscrow({ id: 4n, buyer: OTHER, seller: WALLET, status: "Funded" });
    const eReleased = makeEscrow({ id: 3n, buyer: WALLET, seller: OTHER, status: "Released" });
    const eRefunded = makeEscrow({ id: 2n, buyer: OTHER, seller: WALLET, status: "Refunded" });

    const groups = groupEscrows(
      [eBuyerFunded, eSellerFunded, eReleased, eRefunded],
      WALLET
    );

    expect(groups.needsAction.map((e) => e.id)).toEqual([5n]);
    expect(groups.waiting.map((e) => e.id)).toEqual([4n]);
    expect(groups.done.map((e) => e.id)).toEqual([3n, 2n]);
  });

  it("puts viewer Funded escrows into waiting", () => {
    const eViewer = makeEscrow({ id: 1n, buyer: OTHER, seller: OTHER, status: "Funded" });
    const groups = groupEscrows([eViewer], WALLET);
    expect(groups.needsAction).toHaveLength(0);
    expect(groups.waiting).toHaveLength(1);
  });
});

describe("getNextStepGuidance", () => {
  const NOW_MS = 1_800_000_000 * 1000;

  it("guides buyer before and after deadline", () => {
    const before = getNextStepGuidance(
      makeEscrow({ deadline: 1_800_086_400n }),
      WALLET,
      NOW_MS
    );
    expect(before.title).toMatch(/Awaiting your confirmation/i);
    expect(before.description).toMatch(/in 1 day/i);

    const after = getNextStepGuidance(
      makeEscrow({ deadline: 1_799_990_000n }),
      WALLET,
      NOW_MS
    );
    expect(after.title).toMatch(/Deadline passed/i);
    expect(after.description).toMatch(/claim a refund/i);
  });

  it("guides seller, viewer, Released, and Refunded states", () => {
    const seller = getNextStepGuidance(
      makeEscrow({ buyer: OTHER, seller: WALLET, deadline: 1_800_086_400n }),
      WALLET,
      NOW_MS
    );
    expect(seller.title).toMatch(/Awaiting buyer release/i);

    const viewer = getNextStepGuidance(
      makeEscrow({ buyer: OTHER, seller: OTHER }),
      null,
      NOW_MS
    );
    expect(viewer.title).toMatch(/View-only mode/i);

    expect(
      getNextStepGuidance(makeEscrow({ status: "Released" }), WALLET, NOW_MS).title
    ).toMatch(/settled/i);
    expect(
      getNextStepGuidance(makeEscrow({ status: "Refunded" }), WALLET, NOW_MS).title
    ).toMatch(/refunded/i);
  });
});
