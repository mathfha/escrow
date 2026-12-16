interface NetworkWarningProps {
  message?: string;
}

const DEFAULT_MESSAGE =
  "Wallet is not on Stellar Testnet. Switch Freighter to Testnet to create or settle escrows.";

export function NetworkWarning({
  message = DEFAULT_MESSAGE,
}: NetworkWarningProps) {
  return (
    <div
      role="alert"
      className="y2k-card flex items-start gap-3 border-danger px-4 py-3.5"
    >
      <span className="mt-0.5 shrink-0 rounded-full border border-danger bg-danger px-2 py-0.5 font-mono text-[10px] leading-[14px] font-bold uppercase text-white">
        Warning
      </span>
      <p className="text-[13px] leading-[20px] text-text">{message}</p>
    </div>
  );
}
