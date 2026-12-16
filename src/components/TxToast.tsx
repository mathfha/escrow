import { useEffect, useRef, useState } from "react";
import type { TxPhase } from "../lib/escrow";
import { explorerTxUrl, truncateTxHash } from "../lib/format";
import { TxProgress } from "./TxProgress";

export type ToastStatus = "pending" | "success" | "error";

export interface TxToastData {
  status: ToastStatus;
  title: string;
  txHash?: string;
  subtitle?: string;
  phase?: TxPhase;
}

interface TxToastProps {
  toast: TxToastData;
  onDismiss: () => void;
}

const STATUS_META: Record<
  ToastStatus,
  { markerClass: string; label: string }
> = {
  pending: { markerClass: "bg-primary", label: "Pending" },
  success: { markerClass: "bg-white border border-primary", label: "Confirmed" },
  error: { markerClass: "bg-danger", label: "Failed" },
};

const AUTO_DISMISS_MS = 6_000;

export function TxToast({ toast, onDismiss }: TxToastProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (toast.status !== "success") return;
    const autoTimer = window.setTimeout(() => {
      onDismiss();
    }, AUTO_DISMISS_MS);
    return () => window.clearTimeout(autoTimer);
  }, [toast.status, toast.title, toast.txHash, onDismiss]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopyHash() {
    if (!toast.txHash) return;
    try {
      await navigator.clipboard.writeText(toast.txHash);
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch {
      // Abaikan jika browser memblokir clipboard.
    }
  }

  const meta = STATUS_META[toast.status];

  return (
    <aside
      role="status"
      aria-live="polite"
      className="y2k-card fixed right-4 bottom-4 left-4 z-50 flex flex-col gap-2 px-4 py-3.5 shadow-[0_12px_32px_-4px_rgba(0,0,0,0.65),0_0_24px_rgba(255,77,166,0.28)] sm:right-6 sm:bottom-6 sm:left-auto sm:w-[370px]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${meta.markerClass}`}
          />
          <span className="sr-only">{meta.label}:</span>
          <p className="truncate text-[13px] leading-[18px] font-medium text-text">
            {toast.title}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[16px] leading-none text-muted hover:bg-surface-alt hover:text-text transition-colors duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)]"
        >
          ×
        </button>
      </div>

      {toast.status === "pending" && toast.phase ? (
        <TxProgress phase={toast.phase} />
      ) : toast.txHash ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            title={toast.txHash}
            className="font-mono text-[12px] leading-[18px] text-muted"
          >
            tx {truncateTxHash(toast.txHash)}
          </span>
          <div className="flex items-center gap-3">
            <a
              href={explorerTxUrl(toast.txHash)}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-[4px] text-[12px] leading-[18px] font-medium text-accent underline-offset-4 hover:underline"
            >
              View on explorer ↗
            </a>
            <button
              type="button"
              onClick={handleCopyHash}
              className="shrink-0 rounded-[4px] text-[12px] leading-[18px] font-medium text-muted underline-offset-4 hover:text-text hover:underline transition-colors duration-[150ms] ease-out"
            >
              {copied ? "Copied" : "Copy hash"}
            </button>
          </div>
        </div>
      ) : toast.subtitle ? (
        <p className="text-[13px] leading-[18px] text-muted">
          {toast.subtitle}
        </p>
      ) : null}
    </aside>
  );
}
