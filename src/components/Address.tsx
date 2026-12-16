import { useEffect, useRef, useState } from "react";
import { truncateAddress } from "../lib/format";

interface AddressProps {
  address: string;
  className?: string;
}

export function Address({ address, className = "" }: AddressProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy(event: React.MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch {
      // Clipboard API dapat ditolak pada konteks non-HTTPS.
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.stopPropagation();
        }
      }}
      title={address}
      aria-label={`Copy address ${address}`}
      className={`group/addr inline-flex items-center gap-1.5 rounded-[4px] font-mono text-[13px] leading-[20px] text-text decoration-border-strong underline-offset-4 hover:underline active:opacity-75 transition-colors duration-[150ms] ease-out ${className}`}
    >
      <span>{truncateAddress(address)}</span>
      {copied ? (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] leading-[16px] font-bold uppercase text-accent">
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="none"
            className="h-3.5 w-3.5 shrink-0"
          >
            <path
              d="M3.5 8.5L6.5 11.5L12.5 4.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Copied
        </span>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className="h-3.5 w-3.5 shrink-0 text-muted opacity-45 transition-opacity duration-[150ms] ease-out group-hover/addr:opacity-100"
        >
          <rect
            x="5.5"
            y="5.5"
            width="8"
            height="8"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4V9A1.5 1.5 0 0 0 4 10.5H5.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      )}
    </button>
  );
}
