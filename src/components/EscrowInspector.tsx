import { getUserRole, type EscrowRecord } from "../lib/escrow";
import {
  formatDeadline,
  formatEscrowAmount,
  formatEscrowId,
  isDeadlinePassed,
} from "../lib/format";
import { Address } from "./Address";
import { Button } from "./Button";
import { PixelSparkle } from "./PixelSparkle";
import { StatusBadge } from "./StatusBadge";

export type EscrowActionKind = "release" | "refund_buyer" | "refund_seller";

interface EscrowInspectorProps {
  escrow: EscrowRecord | null;
  walletAddress: string | null;
  isWrongNetwork: boolean;
  pendingAction: EscrowActionKind | null;
  onAction: (escrow: EscrowRecord, action: EscrowActionKind) => void;
}

export function EscrowInspector({
  escrow,
  walletAddress,
  isWrongNetwork,
  pendingAction,
  onAction,
}: EscrowInspectorProps) {
  if (!escrow) {
    return (
      <section
        aria-label="Detail escrow"
        className="rounded-[12px] border border-border bg-surface p-6"
      >
        <h2 className="font-serif text-[22px] leading-[1.1] font-light tracking-[-0.02em] text-text">
          Detail escrow
        </h2>
        <p className="mt-2.5 text-[14px] leading-[20px] text-muted">
          Pilih salah satu baris untuk melihat pihak terkait, deadline, dan
          tombol aksi.
        </p>
      </section>
    );
  }

  const role = getUserRole(escrow, walletAddress);
  const deadlinePassed = isDeadlinePassed(escrow.deadline);
  const isBusy = pendingAction !== null;
  const actionsDisabled = isWrongNetwork || isBusy;

  const canRelease = escrow.status === "Funded" && role === "Buyer";
  const canRefundBuyer =
    escrow.status === "Funded" && role === "Buyer" && deadlinePassed;
  const canRefundSeller = escrow.status === "Funded" && role === "Seller";

  return (
    <section
      aria-label={`Detail escrow ${formatEscrowId(escrow.id)}`}
      className="flex flex-col gap-5 rounded-[12px] border border-border bg-surface p-6"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="font-mono text-[12px] leading-[16px] text-muted">
            {formatEscrowId(escrow.id)}
          </p>
          <p className="mt-1.5 font-serif text-[30px] leading-[1.05] font-light tracking-[-0.02em] tabular-nums text-text">
            {formatEscrowAmount(escrow)}
          </p>
          <p className="mt-1 font-mono text-[12px] leading-[16px] tabular-nums text-muted">
            Unit terkecil: {escrow.amount.toString()}
          </p>
        </div>
        <StatusBadge status={escrow.status} />
      </div>

      <div
        aria-label="Tahap penyelesaian"
        className="flex items-center gap-2 rounded-[8px] border border-border bg-surface-hover px-3.5 py-2.5 text-[12px] text-muted"
      >
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full bg-accent"
        />
        <span className="font-medium text-text">Dana dikunci</span>
        <span aria-hidden="true" className="text-border-strong">
          →
        </span>
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${
            escrow.status === "Funded"
              ? "border border-border-strong bg-transparent"
              : "bg-accent"
          }`}
        />
        <span
          className={
            escrow.status === "Funded" ? "text-muted" : "font-medium text-text"
          }
        >
          {escrow.status === "Released"
            ? "Dilepas ke seller"
            : escrow.status === "Refunded"
              ? "Dikembalikan ke buyer"
              : "Menunggu penyelesaian"}
        </span>
      </div>

      <dl className="divide-y divide-border text-[13px] leading-[18px]">
        <div className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0">
          <dt className="text-muted">Peran kamu</dt>
          <dd className="font-medium text-text">{role}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="text-muted">Buyer</dt>
          <dd>
            <Address address={escrow.buyer} />
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="text-muted">Seller</dt>
          <dd>
            <Address address={escrow.seller} />
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="text-muted">Token SAC</dt>
          <dd>
            <Address address={escrow.token} />
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-2.5 last:pb-0">
          <dt className="text-muted">Deadline</dt>
          <dd className="text-right font-mono tabular-nums text-text">
            {formatDeadline(escrow.deadline)}
          </dd>
        </div>
      </dl>

      <div className="flex flex-col gap-2.5 border-t border-border pt-4">
        {escrow.status === "Funded" ? (
          <>
            {canRelease && (
              <Button
                variant="primary"
                disabled={actionsDisabled}
                loading={pendingAction === "release"}
                loadingLabel="Menunggu tanda tangan…"
                onClick={() => onAction(escrow, "release")}
                className="w-full"
              >
                Lepas dana
              </Button>
            )}

            {canRefundBuyer && (
              <Button
                variant="secondary"
                disabled={actionsDisabled}
                loading={pendingAction === "refund_buyer"}
                loadingLabel="Menunggu tanda tangan…"
                onClick={() => onAction(escrow, "refund_buyer")}
                className="w-full"
              >
                Tarik dana
              </Button>
            )}

            {canRefundSeller && (
              <Button
                variant="secondary"
                disabled={actionsDisabled}
                loading={pendingAction === "refund_seller"}
                loadingLabel="Menunggu tanda tangan…"
                onClick={() => onAction(escrow, "refund_seller")}
                className="w-full"
              >
                Kembalikan dana
              </Button>
            )}

            {role === "Buyer" && !deadlinePassed && (
              <p className="text-[13px] leading-[18px] text-muted">
                Deadline belum lewat. Tarik dana tersedia setelah{" "}
                {formatDeadline(escrow.deadline)}.
              </p>
            )}

            {role === "Viewer" && (
              <p className="text-[13px] leading-[18px] text-muted">
                Hanya buyer atau seller terdaftar yang dapat memproses escrow
                ini.
              </p>
            )}
          </>
        ) : escrow.status === "Released" ? (
          <p className="text-[13px] leading-[18px] text-muted">
            Dana telah dilepas ke alamat seller. Escrow ini sudah selesai.
          </p>
        ) : (
          <p className="text-[13px] leading-[18px] text-muted">
            Dana telah dikembalikan ke alamat buyer. Escrow ini sudah ditutup.
          </p>
        )}
      </div>
    </section>
  );
}

interface LockedSummaryCardProps {
  escrows: readonly EscrowRecord[];
}

export function LockedSummaryCard({ escrows }: LockedSummaryCardProps) {
  const fundedEscrows = escrows.filter((item) => item.status === "Funded");

  // Hitung total terkunci murni dari baris berstatus Funded menggunakan bigint.
  const totalsByToken = new Map<
    string,
    {
      token: string;
      symbol: string;
      decimals: number | null;
      amount: bigint;
      count: number;
    }
  >();

  for (const item of fundedEscrows) {
    const existing = totalsByToken.get(item.token);
    if (existing) {
      existing.amount += item.amount;
      existing.count += 1;
    } else {
      totalsByToken.set(item.token, {
        token: item.token,
        symbol: item.tokenSymbol,
        decimals: item.tokenDecimals,
        amount: item.amount,
        count: 1,
      });
    }
  }

  const entries = Array.from(totalsByToken.values());

  return (
    <section
      aria-label="Locked funds summary"
      className="y2k-highlight flex flex-col gap-4 p-6 text-moss-ink"
    >
      <PixelSparkle className="absolute top-3.5 right-3.5 text-[#09080C]/45" />
      <PixelSparkle className="absolute bottom-3.5 left-3.5 text-[#09080C]/30" />

      <div className="flex flex-wrap items-center justify-between gap-2 pr-5">
        <h2 className="y2k-pill-white">Locked funds</h2>
        <span className="y2k-pill-white">{fundedEscrows.length} active</span>
      </div>

      {entries.length === 0 ? (
        <p className="font-mono text-[13px] leading-[20px] font-bold text-[#09080C]">
          No funds currently locked.
        </p>
      ) : (
        <ul className="divide-y divide-moss-border">
          {entries.map((entry) => (
            <li
              key={entry.token}
              className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0"
            >
              <span className="pixel-display-dark text-[28px] leading-[1.1] font-bold tabular-nums text-[#09080C] sm:text-[32px]">
                {formatEscrowAmount({
                  amount: entry.amount,
                  tokenDecimals: entry.decimals,
                  tokenSymbol: entry.symbol,
                })}
              </span>
              <span className="font-mono text-[12px] leading-[18px] font-bold uppercase tracking-[0.05em] text-[#2B081B]">
                {entry.count} active {entry.symbol}{" "}
                {entry.count === 1 ? "escrow" : "escrows"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
