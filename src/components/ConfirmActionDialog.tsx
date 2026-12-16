import { useEffect, useRef } from "react";
import type { EscrowRecord } from "../lib/escrow";
import { formatEscrowId, formatTokenAmount, truncateAddress } from "../lib/format";
import { Button } from "./Button";
import type { EscrowActionKind } from "./EscrowInspector";

interface ConfirmActionDialogProps {
  open: boolean;
  escrow: EscrowRecord | null;
  action: EscrowActionKind | null;
  isBusy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const ACTION_COPY: Record<
  EscrowActionKind,
  {
    title: string;
    recipientLabel: string;
    recipientKey: "buyer" | "seller";
    consequence: string;
    confirmLabel: string;
  }
> = {
  release: {
    title: "Confirm release",
    recipientLabel: "Recipient (Seller)",
    recipientKey: "seller",
    consequence:
      "Funds will be permanently transferred to the seller on-chain. This action cannot be undone.",
    confirmLabel: "Yes, release funds",
  },
  refund_seller: {
    title: "Confirm refund",
    recipientLabel: "Recipient (Buyer)",
    recipientKey: "buyer",
    consequence:
      "Funds will be returned to the buyer and this escrow will be permanently closed.",
    confirmLabel: "Yes, refund buyer",
  },
  refund_buyer: {
    title: "Confirm claim refund",
    recipientLabel: "Recipient (Buyer)",
    recipientKey: "buyer",
    consequence:
      "The deadline has passed. Funds will be reclaimed to your wallet and this escrow will close permanently.",
    confirmLabel: "Yes, claim refund",
  },
};

export function ConfirmActionDialog({
  open,
  escrow,
  action,
  isBusy = false,
  onCancel,
  onConfirm,
}: ConfirmActionDialogProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    cancelBtnRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isBusy) {
        event.preventDefault();
        onCancel();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open, isBusy, onCancel]);

  if (!open || !escrow || !action) return null;

  const copy = ACTION_COPY[action];
  const recipientAddress =
    copy.recipientKey === "seller" ? escrow.seller : escrow.buyer;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isBusy) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-action-title"
        aria-describedby="confirm-action-desc"
        className="y2k-card flex w-full max-w-[440px] flex-col gap-5 p-6 shadow-[0_16px_48px_rgba(0,0,0,0.75),0_0_28px_rgba(255,77,166,0.3)]"
      >
        <div className="flex flex-col gap-1.5">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
            {formatEscrowId(escrow.id)}
          </p>
          <h2
            id="confirm-action-title"
            className="pixel-display text-[20px] leading-[1.2] font-bold uppercase text-text"
          >
            {copy.title}
          </h2>
          <p
            id="confirm-action-desc"
            className="mt-1 text-[14px] leading-[20px] text-muted"
          >
            {copy.consequence}
          </p>
        </div>

        <dl className="divide-y divide-border rounded-[8px] border border-border bg-surface-hover px-4 py-1 text-[13px] leading-[18px]">
          <div className="flex items-baseline justify-between gap-3 py-2.5">
            <dt className="text-muted">Amount</dt>
            <dd className="font-mono font-medium tabular-nums text-text">
              {formatTokenAmount(
                escrow.amount,
                escrow.tokenDecimals,
                escrow.tokenSymbol
              )}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 py-2.5">
            <dt className="text-muted">{copy.recipientLabel}</dt>
            <dd title={recipientAddress} className="font-mono text-text">
              {truncateAddress(recipientAddress, 6, 6)}
            </dd>
          </div>
        </dl>

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border-[1.5px] border-primary/80 bg-transparent px-4 py-2 font-mono text-[13px] font-bold uppercase tracking-[0.05em] text-text hover:bg-primary/15 hover:border-primary-hover active:scale-[0.96] disabled:opacity-55 transition-[background-color,border-color,transform] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] sm:min-h-[40px]"
          >
            Cancel
          </button>
          <Button
            variant="primary"
            disabled={isBusy}
            loading={isBusy}
            loadingLabel="Processing…"
            onClick={onConfirm}
          >
            {copy.confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
