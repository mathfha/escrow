interface FooterProps {
  isDevPreview: boolean;
}

export function Footer({ isDevPreview }: FooterProps) {
  return (
    <footer className="mt-auto px-4 pb-6 sm:px-6 lg:px-10">
      <div className="y2k-card mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-2 px-5 py-4 font-mono text-[12px] leading-[18px] text-muted sm:px-6">
        <p className="uppercase tracking-[0.05em]">
          Stellar Testnet Escrow (Soroban)
        </p>
        <p className="text-[11px] uppercase tracking-[0.06em] text-accent">
          {isDevPreview
            ? "Local preview mode (no Testnet contract configured)"
            : "Network: Stellar Testnet"}
        </p>
      </div>
    </footer>
  );
}
