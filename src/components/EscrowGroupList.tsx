import { useState } from "react";
import { getCounterparty, getUserRole, type EscrowRecord } from "../lib/escrow";
import { groupEscrows } from "../lib/escrowGroups";
import {
  formatDeadline,
  formatEscrowId,
  formatRelativeDeadline,
  formatTokenAmount,
  isDeadlinePassed,
} from "../lib/format";
import { Address } from "./Address";
import { StatusBadge } from "./StatusBadge";

interface EscrowGroupListProps {
  escrows: readonly EscrowRecord[];
  walletAddress: string | null;
  onOpenEscrow: (escrow: EscrowRecord) => void;
}

interface EscrowRowItemProps {
  escrow: EscrowRecord;
  walletAddress: string | null;
  onOpen: (escrow: EscrowRecord) => void;
}

function EscrowRowItem({ escrow, walletAddress, onOpen }: EscrowRowItemProps) {
  const role = getUserRole(escrow, walletAddress);
  const counterparty = getCounterparty(escrow, walletAddress);
  const passed = isDeadlinePassed(escrow.deadline);
  const roleCaption =
    role === "Buyer"
      ? "You're buyer"
      : role === "Seller"
        ? "You're seller"
        : "Viewer";
  const partyPrefix = role === "Seller" ? "from" : "to";

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open escrow ${formatEscrowId(escrow.id)}`}
      onClick={() => onOpen(escrow)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(escrow);
        }
      }}
      className="group flex flex-col gap-3 bg-surface px-5 py-4 hover:bg-surface-hover transition-colors duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] sm:flex-row sm:items-center sm:justify-between sm:gap-4"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[13px] font-bold tabular-nums text-text group-hover:text-accent transition-colors duration-[150ms] ease-out">
            {formatEscrowId(escrow.id)}
          </span>
          <span className="rounded-full border border-primary/55 bg-surface-alt px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-text">
            {roleCaption}
          </span>
          <StatusBadge status={escrow.status} />
          {escrow.status === "Funded" && passed && role === "Buyer" && (
            <span className="y2k-pill-white">Refundable</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[12px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span>{partyPrefix}</span>
            <Address address={counterparty} />
          </span>
          <span aria-hidden="true" className="text-primary/60">
            //
          </span>
          <span title={formatDeadline(escrow.deadline)} className="tabular-nums">
            Deadline {formatRelativeDeadline(escrow.deadline)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <span className="pixel-display text-[15px] font-bold whitespace-nowrap tabular-nums text-text sm:text-[16px]">
          {formatTokenAmount(
            escrow.amount,
            escrow.tokenDecimals,
            escrow.tokenSymbol
          )}
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-accent transition-transform duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5">
          <span>View</span>
          <span aria-hidden="true">→</span>
        </span>
      </div>
    </div>
  );
}

export function EscrowGroupList({
  escrows,
  walletAddress,
  onOpenEscrow,
}: EscrowGroupListProps) {
  const groups = groupEscrows(escrows, walletAddress);
  const hasActive = groups.needsAction.length > 0 || groups.waiting.length > 0;
  const [showDone, setShowDone] = useState(!hasActive);

  return (
    <div className="flex flex-col gap-5">
      {groups.needsAction.length > 0 && (
        <section
          aria-label="Action required"
          className="y2k-card overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-alt/70 px-5 py-3">
            <h2 className="font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-accent">
              Action required ({groups.needsAction.length})
            </h2>
            <span className="font-mono text-[11px] text-muted">
              Release funds or claim refund after deadline
            </span>
          </div>
          <div className="divide-y divide-border">
            {groups.needsAction.map((escrow) => (
              <EscrowRowItem
                key={escrow.id.toString()}
                escrow={escrow}
                walletAddress={walletAddress}
                onOpen={onOpenEscrow}
              />
            ))}
          </div>
        </section>
      )}

      {groups.waiting.length > 0 && (
        <section
          aria-label="Awaiting counterparty"
          className="y2k-card overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-alt/70 px-5 py-3">
            <h2 className="font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-text">
              Awaiting counterparty ({groups.waiting.length})
            </h2>
            <span className="font-mono text-[11px] text-muted">
              Funds locked on-chain
            </span>
          </div>
          <div className="divide-y divide-border">
            {groups.waiting.map((escrow) => (
              <EscrowRowItem
                key={escrow.id.toString()}
                escrow={escrow}
                walletAddress={walletAddress}
                onOpen={onOpenEscrow}
              />
            ))}
          </div>
        </section>
      )}

      {groups.done.length > 0 && (
        <section
          aria-label="Completed escrows"
          className="y2k-card overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-alt/70 px-5 py-3">
            <h2 className="font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-muted">
              Completed ({groups.done.length})
            </h2>
            <button
              type="button"
              aria-expanded={showDone}
              onClick={() => setShowDone((prev) => !prev)}
              className="rounded-full border border-primary/60 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-accent hover:bg-primary/15 transition-colors duration-[150ms] ease-out"
            >
              {showDone ? "Hide" : "Show"}
            </button>
          </div>
          {showDone && (
            <div className="divide-y divide-border">
              {groups.done.map((escrow) => (
                <EscrowRowItem
                  key={escrow.id.toString()}
                  escrow={escrow}
                  walletAddress={walletAddress}
                  onOpen={onOpenEscrow}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
