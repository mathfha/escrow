import type { ReactNode } from "react";

interface FormFieldProps {
  id: string;
  label: string;
  helper?: string;
  error?: string;
  children: ReactNode;
}

export function getInputClassName(hasError: boolean): string {
  return [
    "w-full min-h-[44px] sm:min-h-[42px] rounded-xl bg-bg/90 px-3.5 py-2 font-mono text-[16px] sm:text-[13px] leading-[20px] text-text placeholder:text-muted/70",
    "transition-[background-color,border-color,box-shadow] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)]",
    "disabled:opacity-60",
    hasError
      ? "border-[1.5px] border-danger focus:border-danger focus:shadow-[0_0_14px_rgba(255,51,102,0.3)]"
      : "border-[1.5px] border-primary/65 hover:border-primary-hover focus:border-primary focus:shadow-[0_0_16px_rgba(255,77,166,0.28)]",
  ].join(" ");
}

export function FormField({
  id,
  label,
  helper,
  error,
  children,
}: FormFieldProps) {
  const descriptionId = `${id}-desc`;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="w-fit font-mono text-[12px] leading-[18px] font-bold uppercase tracking-[0.06em] text-text"
      >
        {label}
      </label>

      {children}

      {error ? (
        <p
          id={descriptionId}
          role="alert"
          className="text-[12px] leading-[18px] font-bold text-danger"
        >
          {error}
        </p>
      ) : helper ? (
        <p
          id={descriptionId}
          className="text-[12px] leading-[18px] text-muted"
        >
          {helper}
        </p>
      ) : null}
    </div>
  );
}
