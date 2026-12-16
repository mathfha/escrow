import {
  getAddress,
  getNetwork,
  isConnected,
  requestAccess,
  WatchWalletChanges,
} from "@stellar/freighter-api";

export const TESTNET_NETWORK = "TESTNET";
export const TESTNET_PASSPHRASE = "Testnet SDF Network ; September 2015";

export interface WalletSession {
  address: string;
  network: string;
  networkPassphrase: string;
}

export function isTestnetNetwork(
  network: string | null,
  networkPassphrase?: string | null
): boolean {
  if (!network && !networkPassphrase) return true;
  if (network && network.toUpperCase() === TESTNET_NETWORK) return true;
  if (networkPassphrase === TESTNET_PASSPHRASE) return true;
  return false;
}

export type WalletStatus =
  | "not-installed"
  | "disconnected"
  | "wrong-network"
  | "ready";

export interface ExistingWalletCheck {
  installed: boolean;
  session: WalletSession | null;
}

/**
 * Mengecek apakah Freighter sudah terpasang dan sebelumnya sudah memberi akses
 * tanpa memicu popup tanda tangan/izin saat halaman dibuka.
 */
export async function checkExistingWallet(): Promise<ExistingWalletCheck> {
  const connected = await isConnected();
  if (connected.error || !connected.isConnected) {
    return { installed: false, session: null };
  }

  const addr = await getAddress();
  if (addr.error || !addr.address) {
    return { installed: true, session: null };
  }

  const net = await getNetwork();
  if (net.error) {
    return {
      installed: true,
      session: {
        address: addr.address,
        network: "",
        networkPassphrase: "",
      },
    };
  }

  return {
    installed: true,
    session: {
      address: addr.address,
      network: net.network,
      networkPassphrase: net.networkPassphrase,
    },
  };
}

export async function getExistingWalletSession(): Promise<WalletSession | null> {
  const result = await checkExistingWallet();
  return result.session;
}

/**
 * Meminta izin akses wallet ke ekstensi Freighter dan membaca jaringan aktif.
 */
export async function connectFreighterWallet(): Promise<WalletSession> {
  const connected = await isConnected();
  if (connected.error || !connected.isConnected) {
    throw new Error(
      "Freighter extension is not installed. Install Freighter in your browser and try again."
    );
  }

  const access = await requestAccess();
  if (access.error) {
    throw new Error(
      "Connection request was rejected in Freighter. Approve access to continue."
    );
  }
  if (!access.address) {
    throw new Error(
      "No wallet address returned by Freighter. Unlock Freighter and try again."
    );
  }

  const net = await getNetwork();
  if (net.error) {
    throw new Error(
      "Failed to read active network from Freighter. Make sure the extension is unlocked and try again."
    );
  }

  return {
    address: access.address,
    network: net.network,
    networkPassphrase: net.networkPassphrase,
  };
}

export function watchFreighterChanges(
  onChange: (session: WalletSession | null) => void
): () => void {
  const watcher = new WatchWalletChanges(2000);
  watcher.watch(({ address, network, networkPassphrase, error }) => {
    if (error) return;
    if (!address) {
      onChange(null);
      return;
    }
    onChange({ address, network, networkPassphrase });
  });

  return () => {
    watcher.stop();
  };
}
