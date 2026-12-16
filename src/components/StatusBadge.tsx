import type { EscrowStatus } from "../lib/escrow";

interface StatusBadgeProps {
  status: EscrowStatus;
}

const STATUS_STYLE: Record<
  EscrowStatus,
  { pillClass: string; markerClass: string; label: string }
> = {
  Funded: {
    pillClass: "border border-primary bg-primary/15 text-accent",
    markerClass: "bg-primary rounded-full",
    label: "Funded",
  },
  Released: {
    pillClass: "border border-white bg-white text-[#09080C]",
    markerClass: "bg-[#09080C] rounded-[1px]",
    label: "Released",
  },
  Refunded: {
    pillClass: "border border-border-strong/60 bg-surface-alt text-muted",
    markerClass: "border border-muted bg-transparent rounded-full",
    label: "Refunded",
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_STYLE[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] leading-[16px] font-bold uppercase tracking-[0.08em] ${config.pillClass}`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 ${config.markerClass}`}
      />
      <span>{config.label}</span>
    </span>
  );
}
