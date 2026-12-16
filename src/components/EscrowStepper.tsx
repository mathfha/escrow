export interface StepperItem {
  step: number;
  label: string;
  caption: string;
  valuePreview?: string | null;
}

interface EscrowStepperProps {
  steps: readonly StepperItem[];
  currentStep: number;
  disabled?: boolean;
  onSelectStep: (step: number) => void;
}

/**
 * Vertical Web3 milestone rail (Safe / Sablier pattern):
 * shows a connected vertical progress line, active/completed node states,
 * and the committed input preview directly beneath each completed step.
 */
export function EscrowStepper({
  steps,
  currentStep,
  disabled = false,
  onSelectStep,
}: EscrowStepperProps) {
  return (
    <nav
      aria-label="Escrow creation steps"
      className="y2k-card p-5"
    >
      <p className="mb-4 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
        Progress · {currentStep}/{steps.length}
      </p>

      <ol className="flex flex-col">
        {steps.map((item, idx) => {
          const isCurrent = item.step === currentStep;
          const isCompleted = item.step < currentStep;
          const isLast = idx === steps.length - 1;
          const canClick = isCompleted && !disabled;

          return (
            <li key={item.step} className="relative flex gap-3.5">
              {/* Vertical node + connector column */}
              <div className="flex flex-col items-center">
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold tabular-nums transition-[background-color,border-color,color,box-shadow] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] ${
                    isCurrent
                      ? "border-[1.5px] border-primary bg-primary text-[#09080C] shadow-[0_0_14px_rgba(255,77,166,0.5)]"
                      : isCompleted
                        ? "border-[1.5px] border-white bg-white text-[#09080C]"
                        : "border-[1.5px] border-border bg-bg text-muted"
                  }`}
                >
                  {isCompleted ? "✓" : item.step}
                </span>

                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`my-1 w-[1.5px] flex-1 min-h-[24px] transition-colors duration-[150ms] ease-out ${
                      isCompleted ? "bg-primary" : "bg-border"
                    }`}
                  />
                )}
              </div>

              {/* Step content */}
              <div className={`min-w-0 flex-1 ${isLast ? "pb-0" : "pb-5"}`}>
                <button
                  type="button"
                  disabled={!canClick}
                  aria-current={isCurrent ? "step" : undefined}
                  onClick={() => {
                    if (canClick) onSelectStep(item.step);
                  }}
                  className={`group flex w-full flex-col items-start text-left rounded-lg transition-colors duration-[150ms] ease-out ${
                    canClick ? "hover:text-accent" : ""
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[12px] leading-[18px] font-bold uppercase tracking-[0.06em] ${
                        isCurrent
                          ? "text-text"
                          : isCompleted
                            ? "text-text group-hover:text-accent"
                            : "text-muted"
                      }`}
                    >
                      {item.label}
                    </span>
                    {canClick && (
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-accent opacity-80 group-hover:opacity-100">
                        Edit
                      </span>
                    )}
                  </div>

                  {isCompleted && item.valuePreview ? (
                    <span className="mt-0.5 max-w-full truncate font-mono text-[12px] leading-[16px] text-accent">
                      {item.valuePreview}
                    </span>
                  ) : (
                    <span className="mt-0.5 font-mono text-[11px] leading-[16px] text-muted">
                      {item.caption}
                    </span>
                  )}
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
