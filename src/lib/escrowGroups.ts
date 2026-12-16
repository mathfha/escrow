import { getUserRole, type EscrowRecord } from "./escrow";
import { formatDeadline, formatRelativeDeadline, isDeadlinePassed } from "./format";

export interface EscrowGroups {
  needsAction: EscrowRecord[];
  waiting: EscrowRecord[];
  done: EscrowRecord[];
}

export interface NextStepGuidance {
  title: string;
  description: string;
}

export function groupEscrows(
  escrows: readonly EscrowRecord[],
  walletAddress: string | null
): EscrowGroups {
  const needsAction: EscrowRecord[] = [];
  const waiting: EscrowRecord[] = [];
  const done: EscrowRecord[] = [];

  for (const escrow of escrows) {
    if (escrow.status !== "Funded") {
      done.push(escrow);
      continue;
    }

    const role = getUserRole(escrow, walletAddress);
    if (role === "Buyer") {
      needsAction.push(escrow);
    } else {
      waiting.push(escrow);
    }
  }

  return { needsAction, waiting, done };
}

export function getNextStepGuidance(
  escrow: EscrowRecord,
  walletAddress: string | null,
  nowMs: number = Date.now()
): NextStepGuidance {
  if (escrow.status === "Released") {
    return {
      title: "Escrow settled",
      description:
        "Funds have been permanently released to the seller. No further action is required.",
    };
  }

  if (escrow.status === "Refunded") {
    return {
      title: "Funds refunded",
      description:
        "Funds have been returned to the buyer and this escrow is now closed.",
    };
  }

  const role = getUserRole(escrow, walletAddress);
  const deadlinePassed = isDeadlinePassed(escrow.deadline, nowMs);
  const relative = formatRelativeDeadline(escrow.deadline, nowMs);

  if (role === "Buyer") {
    if (deadlinePassed) {
      return {
        title: "Deadline passed",
        description:
          "You can claim a refund back to your wallet, or still release funds to the seller if terms were met.",
      };
    }

    return {
      title: "Awaiting your confirmation",
      description: `Release funds to the seller once delivery is verified. Refund unlocks after the deadline (${relative}, ${formatDeadline(escrow.deadline)}).`,
    };
  }

  if (role === "Seller") {
    return {
      title: "Awaiting buyer release",
      description: deadlinePassed
        ? "The deadline has passed so the buyer can claim a refund. You can also voluntarily refund the buyer."
        : `Funds are locked on-chain until ${formatDeadline(escrow.deadline)} (${relative}). You can refund the buyer anytime if canceled.`,
    };
  }

  return {
    title: "View-only mode",
    description:
      "Anyone can inspect this escrow on-chain, but only the registered buyer or seller can settle funds.",
  };
}
