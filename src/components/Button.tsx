import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "ink";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  loadingLabel?: string;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-ink border-[1.5px] border-primary font-bold uppercase tracking-[0.06em] px-4 py-2 hover:bg-primary-hover hover:border-primary-hover hover:shadow-[0_0_18px_rgba(255,77,166,0.45)] active:scale-[0.96] disabled:bg-surface-alt disabled:text-muted disabled:border-border disabled:shadow-none disabled:active:scale-100",
  secondary:
    "bg-transparent text-text border-[1.5px] border-primary/80 font-bold uppercase tracking-[0.05em] px-4 py-2 hover:bg-primary/15 hover:border-primary-hover active:scale-[0.96] disabled:opacity-50 disabled:border-border disabled:active:scale-100",
  ink:
    "bg-[#09080C] text-[#FFFFFF] border-[1.5px] border-[#09080C] font-bold uppercase tracking-[0.06em] px-4 py-2 hover:bg-[#1C1522] active:scale-[0.96] disabled:opacity-55 disabled:active:scale-100",
};

export function Button({
  variant = "primary",
  loading = false,
  loadingLabel,
  disabled,
  className = "",
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl font-mono text-[13px] leading-[18px] whitespace-nowrap transition-[background-color,border-color,color,box-shadow,transform] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] sm:min-h-[40px] ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {loading && (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className="h-3.5 w-3.5 shrink-0 animate-spin motion-reduce:animate-none"
        >
          <circle
            cx="8"
            cy="8"
            r="6"
            stroke="currentColor"
            strokeOpacity="0.25"
            strokeWidth="1.75"
          />
          <path
            d="M14 8a6 6 0 0 0-6-6"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      )}
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  );
}
