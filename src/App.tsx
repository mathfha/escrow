import { useCallback, useEffect, useState } from "react";
import { EscrowBackdrop } from "./components/EscrowBackdrop";
import type { EscrowActionKind } from "./components/EscrowInspector";
import type { ActiveNavRoute } from "./components/Header";
import type { TxToastData } from "./components/TxToast";
import { useTheme } from "./hooks/useTheme";
import { useWallet } from "./hooks/useWallet";
import {
  DEV_PREVIEW_WALLET,
  DEV_SAMPLE_ESCROWS,
  DEV_SAMPLE_TX_HASH,
} from "./lib/devFixtures";
import {
  XLM_TESTNET_ADDRESS,
  type CreateEscrowInput,
  type EscrowRecord,
  type TxPhase,
} from "./lib/escrow";
import {
  ESCROW_CONTRACT_ID,
  fetchEscrowById,
  fetchMyEscrows,
  fetchTokenBalance,
  fetchTokenMetadata,
  mapContractError,
  submitCreateEscrow,
  submitEscrowAction,
} from "./lib/escrowClient";
import { formatEscrowId } from "./lib/format";
import { CreateEscrowPage } from "./pages/CreateEscrowPage";
import { DashboardPage } from "./pages/DashboardPage";
import { EscrowDetailPage } from "./pages/EscrowDetailPage";

type AppRoute =
  | { kind: "dashboard" }
  | { kind: "create" }
  | { kind: "detail"; id: bigint };

type DevPreviewState =
  | "default"
  | "empty"
  | "loading"
  | "wrong-network"
  | "toast"
  | "submitting"
  | "picker";

function parseRouteFromLocation(): AppRoute {
  const path = window.location.pathname;
  if (path === "/create") return { kind: "create" };

  const detailMatch = /^\/escrow\/(\d+)\/?$/.exec(path);
  if (detailMatch?.[1]) {
    try {
      const id = BigInt(detailMatch[1]);
      if (id > 0n) return { kind: "detail", id };
    } catch {
      // Abaikan ID tidak valid, jatuhkan ke dashboard.
    }
  }

  if (
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).get("page") === "create"
  ) {
    return { kind: "create" };
  }

  return { kind: "dashboard" };
}

function getDevPreviewState(): DevPreviewState {
  if (!import.meta.env.DEV) return "default";
  const raw = new URLSearchParams(window.location.search).get("state");
  if (
    raw === "empty" ||
    raw === "loading" ||
    raw === "wrong-network" ||
    raw === "toast" ||
    raw === "submitting" ||
    raw === "picker"
  ) {
    return raw;
  }
  return "default";
}

const HAS_CONTRACT_ID = Boolean(ESCROW_CONTRACT_ID);

export function App() {
  const previewState = getDevPreviewState();
  const useDevFixtures =
    import.meta.env.MODE === "test" || (import.meta.env.DEV && !HAS_CONTRACT_ID);

  const { theme, toggleTheme } = useTheme();
  const [route, setRoute] = useState<AppRoute>(parseRouteFromLocation);
  const wallet = useWallet(useDevFixtures ? DEV_PREVIEW_WALLET : null);

  const [escrows, setEscrows] = useState<EscrowRecord[]>(() =>
    useDevFixtures && previewState !== "empty" ? [...DEV_SAMPLE_ESCROWS] : []
  );
  const [detailEscrow, setDetailEscrow] = useState<EscrowRecord | null>(null);
  const [isFetchingEscrows, setIsFetchingEscrows] = useState(false);
  const [isFetchingDetail, setIsFetchingDetail] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [xlmBalance, setXlmBalance] = useState<bigint | null>(() =>
    useDevFixtures ? 1_000_000_000_000n : null
  );

  const [pendingAction, setPendingAction] = useState<EscrowActionKind | null>(
    null
  );
  const [txPhase, setTxPhase] = useState<TxPhase | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(
    () => previewState === "submitting"
  );

  const [toast, setToast] = useState<TxToastData | null>(() => {
    if (previewState === "toast") {
      return {
        status: "success",
        title: "Escrow ESC-005 created",
        txHash: DEV_SAMPLE_TX_HASH,
      };
    }
    if (previewState === "submitting") {
      return {
        status: "pending",
        title: "Submitting transaction…",
        phase: "sending",
      };
    }
    return null;
  });

  useEffect(() => {
    function handlePopState() {
      setRoute(parseRouteFromLocation());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigateRoute = useCallback((next: AppRoute) => {
    const targetPath =
      next.kind === "create"
        ? "/create"
        : next.kind === "detail"
          ? `/escrow/${next.id.toString()}`
          : "/";
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }
    setSubmitError(null);
    setActionError(null);
    setRoute(next);
  }, []);

  const navigateNav = useCallback(
    (nav: ActiveNavRoute) => {
      navigateRoute(nav === "create" ? { kind: "create" } : { kind: "dashboard" });
    },
    [navigateRoute]
  );

  const isWrongNetwork =
    wallet.isWrongNetwork || previewState === "wrong-network";

  const refreshBalance = useCallback(async () => {
    if (useDevFixtures) {
      setXlmBalance(1_000_000_000_000n);
      return;
    }
    if (!wallet.address || isWrongNetwork) {
      setXlmBalance(null);
      return;
    }
    const bal = await fetchTokenBalance(XLM_TESTNET_ADDRESS, wallet.address);
    setXlmBalance(bal);
  }, [useDevFixtures, wallet.address, isWrongNetwork]);

  const refreshChainEscrows = useCallback(async () => {
    if (useDevFixtures || !wallet.address || isWrongNetwork) return;
    setIsFetchingEscrows(true);
    setLoadError(null);
    try {
      const [records, bal] = await Promise.all([
        fetchMyEscrows(wallet.address),
        fetchTokenBalance(XLM_TESTNET_ADDRESS, wallet.address),
      ]);
      setEscrows(records);
      setXlmBalance(bal);
    } catch (err) {
      setLoadError(mapContractError(err));
    } finally {
      setIsFetchingEscrows(false);
    }
  }, [useDevFixtures, wallet.address, isWrongNetwork]);

  const refreshDetailEscrow = useCallback(
    async (id: bigint) => {
      if (useDevFixtures) {
        setDetailEscrow(escrows.find((item) => item.id === id) ?? null);
        return;
      }
      setIsFetchingDetail(true);
      try {
        const record = await fetchEscrowById(id, wallet.address ?? undefined);
        setDetailEscrow(record);
      } catch (err) {
        setActionError(mapContractError(err));
      } finally {
        setIsFetchingDetail(false);
      }
    },
    [useDevFixtures, escrows, wallet.address]
  );

  useEffect(() => {
    if (useDevFixtures) return;
    if (!wallet.address || isWrongNetwork) {
      setEscrows([]);
      setXlmBalance(null);
      return;
    }
    void refreshChainEscrows();
  }, [useDevFixtures, wallet.address, isWrongNetwork, refreshChainEscrows]);

  useEffect(() => {
    if (route.kind !== "detail") return;
    void refreshDetailEscrow(route.id);
  }, [route, refreshDetailEscrow]);

  useEffect(() => {
    if (useDevFixtures) return;

    function handleVisibilityChange() {
      if (document.visibilityState !== "visible") return;
      if (route.kind === "detail") {
        void refreshDetailEscrow(route.id);
      } else if (wallet.address && !isWrongNetwork) {
        void refreshChainEscrows();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [
    useDevFixtures,
    route,
    wallet.address,
    isWrongNetwork,
    refreshChainEscrows,
    refreshDetailEscrow,
  ]);

  const isLoading = previewState === "loading" || isFetchingEscrows;

  const visibleEscrows: readonly EscrowRecord[] =
    previewState === "empty" || !wallet.address ? [] : escrows;

  async function handleCreateEscrow(input: CreateEscrowInput) {
    if (!wallet.address) return;

    setIsSubmitting(true);
    setSubmitError(null);
    setTxPhase("simulating");
    setToast({
      status: "pending",
      title: "Creating escrow…",
      phase: "simulating",
    });

    const handlePhase = (phase: TxPhase) => {
      setTxPhase(phase);
      if (phase !== "done") {
        setToast({
          status: "pending",
          title: "Creating escrow…",
          phase,
        });
      }
    };

    try {
      if (useDevFixtures) {
        handlePhase("signing");
        await new Promise((resolve) => window.setTimeout(resolve, 120));
        handlePhase("sending");
        await new Promise((resolve) => window.setTimeout(resolve, 120));

        const nextId =
          escrows.reduce((max, item) => (item.id > max ? item.id : max), 0n) +
          1n;

        const created: EscrowRecord = {
          id: nextId,
          buyer: wallet.address,
          seller: input.seller,
          token: input.token,
          tokenSymbol: input.tokenSymbol,
          tokenDecimals: input.tokenDecimals,
          amount: input.amount,
          deadline: input.deadline,
          status: "Funded",
        };

        setEscrows((prev) => [created, ...prev]);
        setDetailEscrow(created);
        navigateRoute({ kind: "detail", id: nextId });
        setToast({
          status: "success",
          title: `Escrow ${formatEscrowId(nextId)} created`,
          txHash: DEV_SAMPLE_TX_HASH,
        });
        return;
      }

      const { id, txHash } = await submitCreateEscrow(
        wallet.address,
        input,
        handlePhase
      );
      await Promise.all([refreshChainEscrows(), refreshDetailEscrow(id)]);
      navigateRoute({ kind: "detail", id });
      setToast({
        status: "success",
        title: `Escrow ${formatEscrowId(id)} created`,
        txHash: txHash || undefined,
      });
    } catch (err) {
      const message = mapContractError(err);
      setSubmitError(message);
      setToast({
        status: "error",
        title: "Failed to create escrow",
        subtitle: message,
      });
    } finally {
      setIsSubmitting(false);
      setTxPhase(null);
    }
  }

  async function handleEscrowAction(
    escrow: EscrowRecord,
    action: EscrowActionKind
  ) {
    if (!wallet.address || pendingAction !== null) return;

    setPendingAction(action);
    setActionError(null);
    setTxPhase("simulating");
    setToast({
      status: "pending",
      title: `Settling ${formatEscrowId(escrow.id)}…`,
      phase: "simulating",
    });

    const handlePhase = (phase: TxPhase) => {
      setTxPhase(phase);
      if (phase !== "done") {
        setToast({
          status: "pending",
          title: `Settling ${formatEscrowId(escrow.id)}…`,
          phase,
        });
      }
    };

    try {
      if (useDevFixtures) {
        handlePhase("signing");
        await new Promise((resolve) => window.setTimeout(resolve, 120));
        handlePhase("sending");
        await new Promise((resolve) => window.setTimeout(resolve, 120));

        const nextStatus = action === "release" ? "Released" : "Refunded";
        const updated: EscrowRecord = { ...escrow, status: nextStatus };

        setEscrows((prev) =>
          prev.map((item) => (item.id === escrow.id ? updated : item))
        );
        setDetailEscrow(updated);
        setToast({
          status: "success",
          title:
            action === "release"
              ? `${formatEscrowId(escrow.id)} released to seller`
              : `${formatEscrowId(escrow.id)} refunded to buyer`,
          txHash: DEV_SAMPLE_TX_HASH,
        });
        return;
      }

      const { txHash } = await submitEscrowAction(
        wallet.address,
        escrow.id,
        action,
        handlePhase
      );
      await Promise.all([
        refreshChainEscrows(),
        refreshDetailEscrow(escrow.id),
      ]);
      setToast({
        status: "success",
        title:
          action === "release"
            ? `${formatEscrowId(escrow.id)} released to seller`
            : `${formatEscrowId(escrow.id)} refunded to buyer`,
        txHash: txHash || undefined,
      });
    } catch (err) {
      const message = mapContractError(err);
      setActionError(message);
      setToast({
        status: "error",
        title: "Escrow action failed",
        subtitle: message,
      });
    } finally {
      setPendingAction(null);
      setTxPhase(null);
    }
  }

  const handleRecheckWallet = useCallback(() => {
    void wallet.recheck();
    void refreshBalance();
  }, [wallet, refreshBalance]);

  const isSparseBackdrop =
    route.kind === "dashboard" &&
    (!wallet.address || (!isLoading && visibleEscrows.length === 0));

  const pageContent =
    route.kind === "create" ? (
      <CreateEscrowPage
        walletAddress={wallet.address}
        walletStatus={wallet.status}
        isWrongNetwork={isWrongNetwork}
        isConnectingWallet={wallet.isConnecting}
        walletError={wallet.error}
        xlmBalance={xlmBalance}
        isDevPreview={useDevFixtures}
        theme={theme}
        isSubmitting={isSubmitting}
        txPhase={txPhase}
        submitError={submitError}
        toast={toast}
        initialDeadlinePickerOpen={previewState === "picker"}
        onFetchTokenBalance={useDevFixtures ? undefined : fetchTokenBalance}
        onFetchTokenMetadata={
          useDevFixtures ? undefined : fetchTokenMetadata
        }
        onToggleTheme={toggleTheme}
        onNavigate={navigateNav}
        onConnectWallet={wallet.connect}
        onDisconnectWallet={wallet.disconnect}
        onRecheckWallet={handleRecheckWallet}
        onBack={() => navigateRoute({ kind: "dashboard" })}
        onSubmitEscrow={handleCreateEscrow}
        onDismissToast={() => setToast(null)}
      />
    ) : route.kind === "detail" ? (
      <EscrowDetailPage
        escrowId={route.id}
        escrow={
          useDevFixtures
            ? (escrows.find((item) => item.id === route.id) ?? detailEscrow)
            : detailEscrow
        }
        isLoading={isFetchingDetail}
        walletAddress={wallet.address}
        walletStatus={wallet.status}
        isWrongNetwork={isWrongNetwork}
        isConnectingWallet={wallet.isConnecting}
        walletError={wallet.error}
        theme={theme}
        pendingAction={pendingAction}
        txPhase={txPhase}
        actionError={actionError}
        toast={toast}
        onToggleTheme={toggleTheme}
        onNavigate={navigateNav}
        onConnectWallet={wallet.connect}
        onDisconnectWallet={wallet.disconnect}
        onRecheckWallet={handleRecheckWallet}
        onBack={() => navigateRoute({ kind: "dashboard" })}
        onRefresh={() => void refreshDetailEscrow(route.id)}
        onEscrowAction={handleEscrowAction}
        onDismissToast={() => setToast(null)}
      />
    ) : (
      <DashboardPage
        walletAddress={wallet.address}
        walletStatus={wallet.status}
        isWrongNetwork={isWrongNetwork}
        isConnectingWallet={wallet.isConnecting}
        walletError={wallet.error}
        xlmBalance={xlmBalance}
        isDevPreview={useDevFixtures}
        theme={theme}
        escrows={visibleEscrows}
        isLoading={isLoading}
        loadError={loadError}
        toast={toast}
        onToggleTheme={toggleTheme}
        onNavigate={navigateNav}
        onConnectWallet={wallet.connect}
        onDisconnectWallet={wallet.disconnect}
        onRecheckWallet={handleRecheckWallet}
        onRefresh={() => void refreshChainEscrows()}
        onCreateClick={() => navigateRoute({ kind: "create" })}
        onOpenEscrow={(escrow) =>
          navigateRoute({ kind: "detail", id: escrow.id })
        }
        onDismissToast={() => setToast(null)}
      />
    );

  return (
    <>
      <EscrowBackdrop theme={theme} prominent={isSparseBackdrop} />
      {pageContent}
    </>
  );
}
