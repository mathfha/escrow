/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ESCROW_CONTRACT_ID?: string;
  readonly VITE_STELLAR_RPC_URL?: string;
  readonly VITE_SOROBAN_RPC_URL?: string;
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
