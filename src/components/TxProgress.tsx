import type { TxPhase } from "../lib/escrow";

const STEPS: readonly { key: TxPhase; label: string }[] = [
  { key: "simulating", label: "Simulating" },
  { key: "signing", label: "Sign in Freighter" },
  { key: "sending", label: "Submitting on-chain" },
  { key: "done", label: "Confirmed" },
];

export function getTxPhaseLabel(phase: TxPhase | null): string {
  switch (phase) {
    case "simulating":
      return "Simulating…";
    case "signing":
      return "Sign in Freighter…";
    case "sending":
      return "Submitting…";
    case "done":
      return "Confirmed";
    default:
      return "Processing…";
  }
}

interface TxProgressProps {
  phase: TxPhase;
}

export function TxProgress({ phase }: TxProgressProps) {
  const activeIdx = STEPS.findIndex((s) => s.key === phase);

  return (
    <ol
      aria-label="Transaction progress"
      className="flex flex-col gap-1.5 pt-1 text-[12px] leading-[16px]"
    >
      {STEPS.map((step, index) => {
        const isDone = index < activeIdx || phase === "done";
        const isCurrent = index === activeIdx && phase !== "done";
        return (
          <li key={step.key} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${
                isDone
                  ? "bg-white border border-primary"
                  : isCurrent
                    ? "bg-primary"
                    : "border border-border-strong/50 bg-transparent"
              }`}
            />
            <span
              className={
                isCurrent
                  ? "font-bold text-text"
                  : isDone
                    ? "text-accent"
                    : "text-muted"
              }
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
