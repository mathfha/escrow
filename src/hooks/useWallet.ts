import { useCallback, useEffect, useState } from "react";
import {
  checkExistingWallet,
  connectFreighterWallet,
  isTestnetNetwork,
  watchFreighterChanges,
  type WalletSession,
  type WalletStatus,
} from "../lib/wallet";

export interface UseWalletResult {
  address: string | null;
  network: string | null;
  status: WalletStatus;
  isWrongNetwork: boolean;
  isConnecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  recheck: () => Promise<void>;
  clearError: () => void;
}

export function useWallet(fallbackAddress: string | null = null): UseWalletResult {
  const [installed, setInstalled] = useState<boolean>(true);
  const [session, setSession] = useState<WalletSession | null>(null);
  const [disconnectedManually, setDisconnectedManually] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recheck = useCallback(async () => {
    try {
      const check = await checkExistingWallet();
      setInstalled(check.installed);
      if (check.session) {
        setSession(check.session);
      }
    } catch {
      // Abaikan error pasif saat pengecekan awal
    }
  }, []);

  useEffect(() => {
    let active = true;

    checkExistingWallet()
      .then((check) => {
        if (!active) return;
        setInstalled(check.installed);
        if (check.session) {
          setSession(check.session);
        }
      })
      .catch(() => {
        // Abaikan error pasif saat pengecekan awal
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session) return;

    const stop = watchFreighterChanges((next) => {
      if (!next) {
        setSession(null);
        return;
      }
      setSession(next);
    });

    return stop;
  }, [session !== null]);

  const connect = useCallback(async () => {
    setIsConnecting(true);
    setError(null);
    try {
      const next = await connectFreighterWallet();
      setInstalled(true);
      setDisconnectedManually(false);
      setSession(next);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to connect Freighter wallet.";
      if (message.toLowerCase().includes("not installed")) {
        setInstalled(false);
      }
      setError(message);
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setSession(null);
    setDisconnectedManually(true);
    setError(null);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const effectiveAddress = session
    ? session.address
    : disconnectedManually
      ? null
      : fallbackAddress;

  const isWrongNetwork = session
    ? !isTestnetNetwork(session.network, session.networkPassphrase)
    : false;

  const status: WalletStatus = isWrongNetwork
    ? "wrong-network"
    : effectiveAddress
      ? "ready"
      : !installed && !fallbackAddress
        ? "not-installed"
        : "disconnected";

  return {
    address: effectiveAddress,
    network: session?.network ?? (effectiveAddress ? "TESTNET" : null),
    status,
    isWrongNetwork,
    isConnecting,
    error,
    connect,
    disconnect,
    recheck,
    clearError,
  };
}
