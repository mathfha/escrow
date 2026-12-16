import { friendbotUrl } from "../lib/format";
import { Button } from "./Button";

export type WalletSetupReason =
  | "not-installed"
  | "disconnected"
  | "wrong-network"
  | "zero-balance"
  | "error";

interface WalletSetupCardProps {
  reason: WalletSetupReason;
  walletAddress?: string | null;
  errorMessage?: string | null;
  isConnecting?: boolean;
  onConnect?: () => void;
  onRecheck?: () => void;
}

export function WalletSetupCard({
  reason,
  walletAddress,
  errorMessage,
  isConnecting = false,
  onConnect,
  onRecheck,
}: WalletSetupCardProps) {
  if (reason === "not-installed") {
    return (
      <section
        role="alert"
        aria-label="Freighter extension not installed"
        className="y2k-card flex flex-col gap-3 border-danger p-5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-danger bg-danger px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-white">
            Setup required
          </span>
          <h2 className="text-[14px] leading-[22px] font-bold text-text">
            Freighter wallet not detected
          </h2>
        </div>
        <p className="text-[13px] leading-[20px] text-muted">
          This dApp uses Freighter to sign Soroban transactions on Stellar
          Testnet. Install the browser extension, then recheck.
        </p>
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <a
            href="https://www.freighter.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-[1.5px] border-primary bg-primary px-4 py-2 font-mono text-[13px] font-bold uppercase tracking-[0.06em] text-primary-ink hover:bg-primary-hover active:scale-[0.96] transition-[background-color,transform] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] sm:min-h-[40px]"
          >
            Install Freighter ↗
          </a>
          {onRecheck && (
            <Button variant="secondary" onClick={onRecheck}>
              Recheck
            </Button>
          )}
        </div>
      </section>
    );
  }

  if (reason === "wrong-network") {
    return (
      <section
        role="alert"
        aria-label="Wrong wallet network"
        className="y2k-card flex flex-col gap-3 border-danger p-5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-danger bg-danger px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-white">
            Wrong network
          </span>
          <h2 className="text-[14px] leading-[22px] font-bold text-text">
            Switch Freighter to Stellar Testnet
          </h2>
        </div>
        <p className="text-[13px] leading-[20px] text-muted">
          This escrow contract runs on Testnet only. Switch networks in
          Freighter to create or settle escrows safely without real funds:
        </p>
        <ol className="list-decimal space-y-1 pl-5 text-[13px] leading-[18px] text-text">
          <li>Open the Freighter extension in your browser toolbar.</li>
          <li>Click the network selector at the top of the Freighter popup.</li>
          <li>
            Select <span className="font-mono font-bold">Testnet</span>. This
            page updates automatically.
          </li>
        </ol>
      </section>
    );
  }

  if (reason === "zero-balance" && walletAddress) {
    return (
      <section
        role="status"
        aria-label="Zero Testnet XLM balance"
        className="y2k-card flex flex-col gap-3 p-5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="y2k-pill-white">Empty balance</span>
          <h2 className="text-[14px] leading-[22px] font-bold text-text">
            Your Testnet XLM balance is 0
          </h2>
        </div>
        <p className="text-[13px] leading-[20px] text-muted">
          You need free Testnet XLM to lock funds and cover network fees. Fund
          your wallet via Friendbot, then refresh your balance.
        </p>
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <a
            href={friendbotUrl(walletAddress)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-[1.5px] border-primary bg-primary px-4 py-2 font-mono text-[13px] font-bold uppercase tracking-[0.06em] text-primary-ink hover:bg-primary-hover active:scale-[0.96] transition-[background-color,transform] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] sm:min-h-[40px]"
          >
            Fund via Friendbot ↗
          </a>
          {onRecheck && (
            <Button variant="secondary" onClick={onRecheck}>
              Refresh balance
            </Button>
          )}
        </div>
      </section>
    );
  }

  if (reason === "disconnected") {
    return (
      <section
        aria-label="Wallet not connected"
        className="y2k-card flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-col gap-1">
          <h2 className="text-[14px] leading-[22px] font-bold text-text">
            Wallet not connected
          </h2>
          <p className="text-[13px] leading-[20px] text-muted">
            Connect Freighter on Stellar Testnet to create and manage your
            escrows.
          </p>
        </div>
        {onConnect && (
          <Button
            variant="primary"
            onClick={onConnect}
            loading={isConnecting}
            loadingLabel="Connecting…"
            className="w-full shrink-0 sm:w-auto"
          >
            Connect wallet
          </Button>
        )}
      </section>
    );
  }

  return (
    <section
      role="alert"
      className="y2k-card flex items-start gap-3 border-danger px-4 py-3.5"
    >
      <span className="mt-0.5 shrink-0 rounded-full border border-danger bg-danger px-2 py-0.5 font-mono text-[10px] leading-[14px] font-bold uppercase text-white">
        Warning
      </span>
      <p className="text-[13px] leading-[20px] text-text">
        {errorMessage || "Wallet connection error in Freighter."}
      </p>
    </section>
  );
}
