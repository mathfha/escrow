import { useMemo, useState } from "react";
import { Button } from "../components/Button";
import { EscrowGroupList } from "../components/EscrowGroupList";
import { LockedSummaryCard } from "../components/EscrowInspector";
import { EscrowEmptyState, EscrowTableSkeleton } from "../components/EscrowTable";
import { Footer } from "../components/Footer";
import { Header, type ActiveNavRoute } from "../components/Header";
import { TxToast, type TxToastData } from "../components/TxToast";
import { WalletSetupCard } from "../components/WalletSetupCard";
import type { ThemeMode } from "../hooks/useTheme";
import { getUserRole, type EscrowRecord } from "../lib/escrow";
import type { WalletStatus } from "../lib/wallet";

type RoleFilter = "All" | "Buyer" | "Seller";

export interface DashboardPageProps {
  walletAddress: string | null;
  walletStatus: WalletStatus;
  isWrongNetwork: boolean;
  isConnectingWallet: boolean;
  walletError: string | null;
  xlmBalance: bigint | null;
  isDevPreview: boolean;
  theme: ThemeMode;
  escrows: readonly EscrowRecord[];
  isLoading: boolean;
  loadError: string | null;
  toast: TxToastData | null;
  onToggleTheme: () => void;
  onNavigate: (route: ActiveNavRoute) => void;
  onConnectWallet: () => void;
  onDisconnectWallet: () => void;
  onRecheckWallet: () => void;
  onRefresh: () => void;
  onCreateClick: () => void;
  onOpenEscrow: (escrow: EscrowRecord) => void;
  onDismissToast: () => void;
}

export function DashboardPage({
  walletAddress,
  walletStatus,
  isWrongNetwork,
  isConnectingWallet,
  walletError,
  xlmBalance,
  isDevPreview,
  theme,
  escrows,
  isLoading,
  loadError,
  toast,
  onToggleTheme,
  onNavigate,
  onConnectWallet,
  onDisconnectWallet,
  onRecheckWallet,
  onRefresh,
  onCreateClick,
  onOpenEscrow,
  onDismissToast,
}: DashboardPageProps) {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("All");

  const createDisabled = isWrongNetwork || isLoading || !walletAddress;

  const filteredEscrows = useMemo(() => {
    if (roleFilter === "All") return escrows;
    return escrows.filter(
      (item) => getUserRole(item, walletAddress) === roleFilter
    );
  }, [escrows, roleFilter, walletAddress]);

  const subtitle = isLoading
    ? "Syncing your escrows from Stellar Testnet…"
    : !walletAddress
      ? "Connect Freighter on Stellar Testnet to view and settle your escrows."
      : escrows.length === 0
        ? "No escrows linked to your connected wallet yet."
        : `${escrows.length} ${escrows.length === 1 ? "escrow" : "escrows"} linked to your wallet`;

  const showZeroBalance =
    !isDevPreview &&
    !isWrongNetwork &&
    Boolean(walletAddress) &&
    xlmBalance === 0n;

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
        <div className="flex flex-col gap-6 sm:gap-7">
          {isDevPreview && (
            <div className="y2k-card flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 font-mono text-[12px] leading-[18px] text-muted">
              <p>
                <span className="y2k-pill-white mr-2">Preview mode:</span>
                Showing local fixture data until VITE_ESCROW_CONTRACT_ID is set.
              </p>
            </div>
          )}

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

          {showZeroBalance && (
            <WalletSetupCard
              reason="zero-balance"
              walletAddress={walletAddress}
              onRecheck={onRefresh}
            />
          )}

          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-2">
              <h1 className="pixel-display text-[28px] leading-[1.12] font-bold uppercase tracking-[0.02em] text-text sm:text-[40px]">
                Escrows
              </h1>
              <p className="font-mono text-[13px] leading-[1.55] text-muted sm:text-[14px]">
                {subtitle}
              </p>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
              {walletAddress && !isWrongNetwork && (
                <Button
                  variant="secondary"
                  disabled={isLoading}
                  onClick={onRefresh}
                  className="flex-1 sm:flex-none"
                >
                  Refresh
                </Button>
              )}
              <Button
                variant="primary"
                disabled={createDisabled}
                title={
                  !walletAddress
                    ? "Connect Freighter first to create an escrow"
                    : isWrongNetwork
                      ? "Switch Freighter to Stellar Testnet"
                      : undefined
                }
                onClick={onCreateClick}
                className="flex-1 sm:flex-none"
              >
                New escrow
              </Button>
            </div>
          </div>

          {loadError && (
            <div
              role="alert"
              className="y2k-card flex flex-wrap items-center justify-between gap-3 border-danger px-4 py-3 text-[13px] text-danger"
            >
              <span>{loadError}</span>
              <Button variant="secondary" onClick={onRefresh}>
                Try again
              </Button>
            </div>
          )}

          {walletAddress && !isWrongNetwork && (
            <LockedSummaryCard escrows={isLoading ? [] : escrows} />
          )}

          {!isLoading && walletAddress && escrows.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12px] text-muted">
                Open any escrow to inspect timeline, copy seller link, or settle
                funds.
              </p>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="role-filter"
                  className="font-mono text-[12px] uppercase tracking-[0.05em] text-muted"
                >
                  Role
                </label>
                <div className="relative">
                  <select
                    id="role-filter"
                    value={roleFilter}
                    onChange={(event) =>
                      setRoleFilter(event.target.value as RoleFilter)
                    }
                    className="min-h-[44px] appearance-none rounded-xl border-[1.5px] border-primary/70 bg-surface py-1.5 pr-8 pl-3 font-mono text-[12px] font-bold uppercase text-text sm:min-h-[36px]"
                  >
                    <option value="All">All roles</option>
                    <option value="Buyer">Buyer</option>
                    <option value="Seller">Seller</option>
                  </select>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                  >
                    <path
                      d="M4 6L8 10L12 6"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </div>
          )}

          {isLoading ? (
            <section className="y2k-card overflow-hidden">
              <EscrowTableSkeleton rows={3} />
            </section>
          ) : !walletAddress ? (
            <section className="y2k-card overflow-hidden">
              <EscrowEmptyState
                title="Wallet not connected"
                message="Connect Freighter on Stellar Testnet to view and manage your escrows."
                actionLabel="Connect wallet"
                onAction={onConnectWallet}
                actionLoading={isConnectingWallet}
                actionLoadingLabel="Connecting…"
              />
            </section>
          ) : escrows.length === 0 ? (
            <section className="y2k-card overflow-hidden">
              <EscrowEmptyState
                onAction={onCreateClick}
                actionDisabled={createDisabled}
              />
            </section>
          ) : filteredEscrows.length === 0 ? (
            <section className="y2k-card overflow-hidden">
              <EscrowEmptyState
                title="No matching escrows"
                message="Change the role filter or show all your escrows."
                actionLabel="Reset filter"
                actionVariant="secondary"
                onAction={() => setRoleFilter("All")}
              />
            </section>
          ) : (
            <EscrowGroupList
              escrows={filteredEscrows}
              walletAddress={walletAddress}
              onOpenEscrow={onOpenEscrow}
            />
          )}
        </div>
      </main>

      <Footer isDevPreview={isDevPreview} />

      {toast && <TxToast toast={toast} onDismiss={onDismissToast} />}
    </div>
  );
}
