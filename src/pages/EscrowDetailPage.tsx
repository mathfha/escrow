import { useEffect, useRef, useState } from "react";
import { Address } from "../components/Address";
import { Button } from "../components/Button";
import { ConfirmActionDialog } from "../components/ConfirmActionDialog";
import type { EscrowActionKind } from "../components/EscrowInspector";
import { Footer } from "../components/Footer";
import { Header, type ActiveNavRoute } from "../components/Header";
import { PixelSparkle } from "../components/PixelSparkle";
import { StatusBadge } from "../components/StatusBadge";
import { getTxPhaseLabel } from "../components/TxProgress";
import { TxToast, type TxToastData } from "../components/TxToast";
import { WalletSetupCard } from "../components/WalletSetupCard";
import type { ThemeMode } from "../hooks/useTheme";
import { getUserRole, type EscrowRecord, type TxPhase } from "../lib/escrow";
import { getNextStepGuidance } from "../lib/escrowGroups";
import {
  formatDeadline,
  formatEscrowId,
  formatRelativeDeadline,
  formatTokenAmount,
  isDeadlinePassed,
} from "../lib/format";
import type { WalletStatus } from "../lib/wallet";

export interface EscrowDetailPageProps {
  escrowId: bigint;
  escrow: EscrowRecord | null;
  isLoading: boolean;
  walletAddress: string | null;
  walletStatus: WalletStatus;
  isWrongNetwork: boolean;
  isConnectingWallet: boolean;
  walletError: string | null;
  isDevPreview: boolean;
  theme: ThemeMode;
  pendingAction: EscrowActionKind | null;
  txPhase: TxPhase | null;
  actionError: string | null;
  toast: TxToastData | null;
  onToggleTheme: () => void;
  onNavigate: (route: ActiveNavRoute) => void;
  onConnectWallet: () => void;
  onDisconnectWallet: () => void;
  onRecheckWallet: () => void;
  onBack: () => void;
  onRefresh: () => void;
  onEscrowAction: (escrow: EscrowRecord, action: EscrowActionKind) => void;
  onDismissToast: () => void;
}

export function EscrowDetailPage({
  escrowId,
  escrow,
  isLoading,
  walletAddress,
  walletStatus,
  isWrongNetwork,
  isConnectingWallet,
  walletError,
  isDevPreview,
  theme,
  pendingAction,
  txPhase,
  actionError,
  toast,
  onToggleTheme,
  onNavigate,
  onConnectWallet,
  onDisconnectWallet,
  onRecheckWallet,
  onBack,
  onRefresh,
  onEscrowAction,
  onDismissToast,
}: EscrowDetailPageProps) {
  const [confirmAction, setConfirmAction] = useState<EscrowActionKind | null>(
    null
  );
  const [linkCopied, setLinkCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopyShareLink() {
    const shareUrl = `${window.location.origin}/escrow/${escrowId.toString()}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setLinkCopied(false);
      }, 2000);
    } catch {
      // Clipboard API may be blocked in non-HTTPS contexts.
    }
  }

  const role = escrow ? getUserRole(escrow, walletAddress) : "Viewer";
  const deadlinePassed = escrow ? isDeadlinePassed(escrow.deadline) : false;
  const isBusy = pendingAction !== null;
  const actionsDisabled = isWrongNetwork || isBusy || !walletAddress;

  const canRelease = Boolean(
    escrow && escrow.status === "Funded" && role === "Buyer"
  );
  const canRefundBuyer = Boolean(
    escrow && escrow.status === "Funded" && role === "Buyer" && deadlinePassed
  );
  const canRefundSeller = Boolean(
    escrow && escrow.status === "Funded" && role === "Seller"
  );

  const guidance = escrow ? getNextStepGuidance(escrow, walletAddress) : null;
  const busyLabel = getTxPhaseLabel(txPhase);

  return (
    <div className="flex min-h-screen flex-col bg-transparent text-text">
      <Header
        activeRoute="dashboard"
        address={walletAddress}
        isWrongNetwork={isWrongNetwork}
        isConnecting={isConnectingWallet}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onConnect={onConnectWallet}
        onDisconnect={onDisconnectWallet}
        onNavigate={onNavigate}
      />

      <main
        id="main-content"
        className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-7 pb-16 sm:px-6 sm:pt-11 sm:pb-20 lg:px-10"
      >
        <div className="flex flex-col gap-6 sm:gap-8">
          {isWrongNetwork && <WalletSetupCard reason="wrong-network" />}

          {!isWrongNetwork && walletStatus === "not-installed" && (
            <WalletSetupCard
              reason="not-installed"
              onRecheck={onRecheckWallet}
            />
          )}

          {!isWrongNetwork &&
            walletError &&
            walletStatus !== "not-installed" && (
              <WalletSetupCard reason="error" errorMessage={walletError} />
            )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Back navigation">
              <a
                href="/"
                onClick={(event) => {
                  event.preventDefault();
                  onBack();
                }}
                className="group inline-flex min-h-[44px] w-fit items-center gap-1.5 rounded-[6px] pr-2 font-mono text-[12px] leading-none font-bold uppercase tracking-[0.06em] text-muted hover:text-text transition-colors duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] sm:min-h-[34px]"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  fill="none"
                  className="h-4 w-4 shrink-0 transition-transform duration-[150ms] ease-out group-hover:-translate-x-0.5"
                >
                  <path
                    d="M10 12.5L5.5 8L10 3.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Back to escrows</span>
              </a>
            </nav>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={handleCopyShareLink}>
                {linkCopied
                  ? "Link copied"
                  : role === "Buyer"
                    ? "Copy seller link"
                    : "Copy escrow link"}
              </Button>
              <Button
                variant="secondary"
                disabled={isLoading}
                onClick={onRefresh}
              >
                Refresh
              </Button>
            </div>
          </div>

          {isLoading ? (
            <section
              role="status"
              aria-label="Loading escrow details"
              className="y2k-card p-6"
            >
              <p className="text-[13px] text-muted">
                Loading {formatEscrowId(escrowId)} from Stellar Testnet…
              </p>
            </section>
          ) : !escrow ? (
            <section className="y2k-card flex flex-col items-start gap-4 p-6">
              <div>
                <h1 className="pixel-display text-[24px] leading-[1.2] font-bold uppercase text-text">
                  Escrow {formatEscrowId(escrowId)} not found
                </h1>
                <p className="mt-2 text-[13px] leading-[20px] text-muted">
                  Check the escrow ID or return to your escrows list.
                </p>
              </div>
              <Button variant="primary" onClick={onBack}>
                Back to escrows
              </Button>
            </section>
          ) : (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-7">
              <section
                aria-label={`Escrow ${formatEscrowId(escrow.id)} details`}
                className="y2k-card flex flex-col gap-6 p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
                  <div>
                    <p className="font-mono text-[12px] font-bold uppercase tracking-[0.08em] text-accent">
                      {formatEscrowId(escrow.id)}
                    </p>
                    <h1 className="pixel-display mt-2 text-[30px] leading-[1.1] font-bold tabular-nums text-text sm:text-[38px]">
                      {formatTokenAmount(
                        escrow.amount,
                        escrow.tokenDecimals,
                        escrow.tokenSymbol
                      )}
                    </h1>
                    <p className="mt-2 font-mono text-[12px] tabular-nums text-muted">
                      Smallest unit: {escrow.amount.toString()}
                    </p>
                  </div>
                  <StatusBadge status={escrow.status} />
                </div>

                <ol
                  aria-label="Escrow status timeline"
                  className="flex flex-col gap-3 rounded-xl border border-primary/45 bg-surface-hover p-4 font-mono text-[12px] leading-[18px]"
                >
                  <li className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary"
                    />
                    <div>
                      <p className="font-bold text-text">
                        Funds locked in contract
                      </p>
                      <p className="text-muted">
                        Buyer locked{" "}
                        {formatTokenAmount(
                          escrow.amount,
                          escrow.tokenDecimals,
                          escrow.tokenSymbol
                        )}
                        .
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                        escrow.status === "Funded"
                          ? "border-[1.5px] border-primary bg-transparent"
                          : "bg-white border border-primary"
                      }`}
                    />
                    <div>
                      <p className="font-bold text-text">
                        {escrow.status === "Released"
                          ? "Funds released to seller"
                          : escrow.status === "Refunded"
                            ? "Funds refunded to buyer"
                            : "Awaiting settlement"}
                      </p>
                      <p
                        title={formatDeadline(escrow.deadline)}
                        className="text-muted"
                      >
                        Deadline: {formatRelativeDeadline(escrow.deadline)} (
                        {formatDeadline(escrow.deadline)})
                      </p>
                    </div>
                  </li>
                </ol>

                <dl className="divide-y divide-border font-mono text-[12px] leading-[18px]">
                  <div className="flex items-baseline justify-between gap-4 py-3 first:pt-0">
                    <dt className="uppercase tracking-[0.05em] text-muted">
                      Your role
                    </dt>
                    <dd className="font-bold text-text">{role}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="uppercase tracking-[0.05em] text-muted">
                      Buyer
                    </dt>
                    <dd>
                      <Address address={escrow.buyer} />
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="uppercase tracking-[0.05em] text-muted">
                      Seller
                    </dt>
                    <dd>
                      <Address address={escrow.seller} />
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <dt className="uppercase tracking-[0.05em] text-muted">
                      Token SAC
                    </dt>
                    <dd>
                      <Address address={escrow.token} />
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 py-3 last:pb-0">
                    <dt className="uppercase tracking-[0.05em] text-muted">
                      Deadline
                    </dt>
                    <dd
                      title={formatDeadline(escrow.deadline)}
                      className="text-right tabular-nums text-text"
                    >
                      <span className="font-bold">
                        {formatRelativeDeadline(escrow.deadline)}
                      </span>
                      <span className="block text-[11px] text-muted">
                        {formatDeadline(escrow.deadline)}
                      </span>
                    </dd>
                  </div>
                </dl>
              </section>

              <aside
                aria-label="Next step"
                className="y2k-highlight flex flex-col gap-4 p-6 text-[#09080C]"
              >
                <PixelSparkle className="absolute top-3.5 right-3.5 text-[#09080C]/45" />
                <PixelSparkle className="absolute bottom-3.5 left-3.5 text-[#09080C]/30" />

                <div className="flex flex-col items-start gap-2 border-b border-moss-border pb-4 pr-5">
                  <p className="y2k-pill-white">Next step</p>
                  <h2 className="pixel-display-dark mt-1 text-[20px] leading-[1.2] font-bold uppercase text-[#09080C]">
                    {guidance?.title}
                  </h2>
                  <p className="font-mono text-[12px] leading-[20px] font-medium text-[#2B081B]">
                    {guidance?.description}
                  </p>
                </div>

                {actionError && (
                  <div
                    role="alert"
                    className="rounded-xl border-[1.5px] border-[#09080C] bg-white px-3.5 py-2.5 font-mono text-[12px] leading-[18px] font-bold text-[#B80F48]"
                  >
                    {actionError}
                  </div>
                )}

                {!walletAddress && escrow.status === "Funded" && (
                  <Button
                    variant="ink"
                    onClick={onConnectWallet}
                    loading={isConnectingWallet}
                    loadingLabel="Connecting…"
                    className="w-full"
                  >
                    Connect wallet to settle
                  </Button>
                )}

                {escrow.status === "Funded" && walletAddress && (
                  <div className="flex flex-col gap-2.5">
                    {canRelease && (
                      <Button
                        variant="ink"
                        disabled={actionsDisabled}
                        loading={pendingAction === "release"}
                        loadingLabel={busyLabel}
                        onClick={() => setConfirmAction("release")}
                        className="w-full"
                      >
                        Release funds
                      </Button>
                    )}

                    {canRefundBuyer && (
                      <Button
                        variant="ink"
                        disabled={actionsDisabled}
                        loading={pendingAction === "refund_buyer"}
                        loadingLabel={busyLabel}
                        onClick={() => setConfirmAction("refund_buyer")}
                        className="w-full bg-white text-[#09080C] border-[#09080C] hover:bg-[#FFE4F1]"
                      >
                        Claim refund
                      </Button>
                    )}

                    {canRefundSeller && (
                      <Button
                        variant="ink"
                        disabled={actionsDisabled}
                        loading={pendingAction === "refund_seller"}
                        loadingLabel={busyLabel}
                        onClick={() => setConfirmAction("refund_seller")}
                        className="w-full"
                      >
                        Refund buyer
                      </Button>
                    )}
                  </div>
                )}
              </aside>
            </div>
          )}
        </div>
      </main>

      <ConfirmActionDialog
        open={confirmAction !== null}
        escrow={escrow}
        action={confirmAction}
        isBusy={isBusy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (escrow && confirmAction) {
            const actionToRun = confirmAction;
            setConfirmAction(null);
            onEscrowAction(escrow, actionToRun);
          }
        }}
      />

      <Footer isDevPreview={isDevPreview} />

      {toast && <TxToast toast={toast} onDismiss={onDismissToast} />}
    </div>
  );
}
