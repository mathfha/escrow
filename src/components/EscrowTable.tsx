import { getCounterparty, getUserRole, type EscrowRecord } from "../lib/escrow";
import {
  formatDeadline,
  formatEscrowId,
  formatTokenAmount,
} from "../lib/format";
import { Address } from "./Address";
import { Button } from "./Button";
import { StatusBadge } from "./StatusBadge";

const DESKTOP_GRID_COLS =
  "md:grid-cols-[minmax(72px,0.72fr)_minmax(54px,0.55fr)_minmax(96px,1.02fr)_minmax(112px,1.15fr)_minmax(142px,1.42fr)_minmax(108px,1.06fr)]";

interface EscrowTableProps {
  escrows: readonly EscrowRecord[];
  walletAddress: string | null;
  selectedEscrowId: bigint | null;
  onSelectEscrow: (escrow: EscrowRecord) => void;
}

export function EscrowTable({
  escrows,
  walletAddress,
  selectedEscrowId,
  onSelectEscrow,
}: EscrowTableProps) {
  return (
    <div role="table" aria-label="Daftar escrow" className="w-full">
      <div
        role="rowgroup"
        className="hidden border-b border-border bg-surface-hover md:block"
      >
        <div
          role="row"
          className={`grid items-center px-5 py-3 md:gap-x-4 ${DESKTOP_GRID_COLS}`}
        >
          <div
            role="columnheader"
            className="text-[12px] leading-[16px] font-medium text-muted"
          >
            ID
          </div>
          <div
            role="columnheader"
            className="text-[12px] leading-[16px] font-medium text-muted"
          >
            Peran
          </div>
          <div
            role="columnheader"
            className="text-[12px] leading-[16px] font-medium text-muted"
          >
            Pihak terkait
          </div>
          <div
            role="columnheader"
            className="text-right text-[12px] leading-[16px] font-medium text-muted"
          >
            Jumlah
          </div>
          <div
            role="columnheader"
            className="text-[12px] leading-[16px] font-medium text-muted"
          >
            Deadline
          </div>
          <div
            role="columnheader"
            className="text-[12px] leading-[16px] font-medium text-muted"
          >
            Status
          </div>
        </div>
      </div>

      <div role="rowgroup" className="divide-y divide-border">
        {escrows.map((escrow) => {
          const role = getUserRole(escrow, walletAddress);
          const counterparty = getCounterparty(escrow, walletAddress);
          const isSelected = selectedEscrowId === escrow.id;

          return (
            <div
              key={escrow.id.toString()}
              role="row"
              tabIndex={0}
              aria-selected={isSelected}
              onClick={() => onSelectEscrow(escrow)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectEscrow(escrow);
                }
              }}
              aria-label={`Pilih escrow ${formatEscrowId(escrow.id)}`}
              className={`group relative grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 px-5 py-4 transition-colors duration-[150ms] ease-out md:items-center md:gap-x-4 md:gap-y-0 ${DESKTOP_GRID_COLS} ${
                isSelected
                  ? "bg-surface-hover"
                  : "bg-surface hover:bg-surface-hover active:bg-surface-hover"
              }`}
            >
              {isSelected && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-accent"
                />
              )}
              <div className="flex items-center gap-2 md:contents">
                <div
                  role="cell"
                  className={`font-mono text-[13px] leading-[20px] font-medium tabular-nums md:order-1 ${
                    isSelected
                      ? "text-accent"
                      : "text-muted group-hover:text-text"
                  }`}
                >
                  {formatEscrowId(escrow.id)}
                </div>
                <div
                  role="cell"
                  className="text-[14px] leading-[20px] text-text md:order-2"
                >
                  {role}
                </div>
              </div>

              <div
                role="cell"
                className="flex items-center justify-end gap-2 whitespace-nowrap md:order-6 md:justify-between"
              >
                <StatusBadge status={escrow.status} />
                <span
                  aria-hidden="true"
                  className={`hidden text-[14px] text-accent transition-transform duration-[150ms] ease-out md:inline ${
                    isSelected
                      ? "translate-x-0.5 opacity-100"
                      : "opacity-0 group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100"
                  }`}
                >
                  →
                </span>
              </div>

              <div
                role="cell"
                className="col-span-2 pt-0.5 font-mono text-[16px] leading-[22px] font-medium whitespace-nowrap tabular-nums text-text md:order-4 md:col-span-1 md:pt-0 md:text-right md:text-[14px] md:leading-[20px]"
              >
                {formatTokenAmount(
                  escrow.amount,
                  escrow.tokenDecimals,
                  escrow.tokenSymbol
                )}
              </div>

              <div role="cell" className="min-w-0 md:order-3">
                <Address address={counterparty} />
              </div>

              <div
                role="cell"
                className="justify-self-end font-mono text-[13px] leading-[20px] whitespace-nowrap tabular-nums text-muted md:order-5 md:justify-self-start"
              >
                {formatDeadline(escrow.deadline)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EscrowTableSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading escrows"
      className="w-full"
    >
      <div className="border-b border-border bg-surface-hover px-5 py-3 text-[13px] text-muted">
        Loading escrows from Stellar Testnet…
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className={`grid grid-cols-[1fr_auto] gap-x-3 gap-y-2.5 px-5 py-4 md:items-center md:gap-x-4 md:gap-y-0 ${DESKTOP_GRID_COLS}`}
          >
            <div className="flex items-center gap-2 md:contents">
              <span className="block h-3.5 w-14 rounded-[6px] bg-surface-alt md:order-1" />
              <span className="block h-3.5 w-12 rounded-[6px] bg-surface-alt md:order-2" />
            </div>
            <span className="block h-3.5 w-20 justify-self-end rounded-[6px] bg-surface-alt md:order-6 md:justify-self-start" />
            <span className="col-span-2 block h-4 w-28 rounded-[6px] bg-surface-alt md:order-4 md:col-span-1 md:ml-auto md:h-3.5 md:w-24" />
            <span className="block h-3.5 w-24 rounded-[6px] bg-surface-alt md:order-3" />
            <span className="block h-3.5 w-28 justify-self-end rounded-[6px] bg-surface-alt md:order-5 md:justify-self-start" />
          </div>
        ))}
      </div>
    </div>
  );
}

interface EscrowEmptyStateProps {
  title?: string;
  message?: string;
  actionLabel?: string;
  actionVariant?: "primary" | "secondary";
  onAction: () => void;
  actionDisabled?: boolean;
  actionLoading?: boolean;
  actionLoadingLabel?: string;
}

export function EscrowEmptyState({
  title = "No escrows yet",
  message = "Create your first escrow to lock tokens on-chain until both parties settle.",
  actionLabel = "New escrow",
  actionVariant = "primary",
  onAction,
  actionDisabled = false,
  actionLoading = false,
  actionLoadingLabel,
}: EscrowEmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-4 px-5 py-9 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-1">
        <p className="text-[15px] leading-[22px] font-medium text-text">
          {title}
        </p>
        <p className="text-[14px] leading-[20px] text-muted">{message}</p>
      </div>
      <Button
        variant={actionVariant}
        onClick={onAction}
        disabled={actionDisabled}
        loading={actionLoading}
        loadingLabel={actionLoadingLabel}
        className="w-full sm:w-auto"
      >
        {actionLabel}
      </Button>
    </div>
  );
}
