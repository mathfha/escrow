import {
  formatDeadline,
  parseDatetimeLocalToUnixSec,
  parseTokenAmount,
} from "./format";

const STELLAR_PUBLIC_KEY_RE = /^G[A-Z2-7]{55}$/;
const SOROBAN_CONTRACT_ID_RE = /^C[A-Z2-7]{55}$/;

export function isValidStellarPublicKey(address: string): boolean {
  return STELLAR_PUBLIC_KEY_RE.test(address.trim());
}

export function isValidContractId(address: string): boolean {
  return SOROBAN_CONTRACT_ID_RE.test(address.trim());
}

export interface CreateFormValues {
  seller: string;
  tokenAddress: string;
  tokenDecimals: number;
  amount: string;
  deadline: string;
}

export interface CreateFormErrors {
  seller?: string;
  tokenAddress?: string;
  amount?: string;
  deadline?: string;
}

export interface ValidatedCreateValues {
  seller: string;
  tokenAddress: string;
  amount: bigint;
  deadlineSec: bigint;
}

/**
 * Validasi client-side yang mencerminkan aturan `create(...)` di `docs/CONTRACT_SPEC.md`:
 * - `buyer == seller` -> SameParty
 * - `amount <= 0` -> InvalidAmount
 * - `deadline <= now` -> InvalidDeadline
 */
export function validateCreateForm(
  values: CreateFormValues,
  buyerAddress: string | null,
  nowMs: number = Date.now()
):
  | { valid: true; data: ValidatedCreateValues }
  | { valid: false; errors: CreateFormErrors } {
  const errors: CreateFormErrors = {};

  const seller = values.seller.trim();
  if (!seller) {
    errors.seller =
      "Seller address is required. Enter a Stellar public key (G…).";
  } else if (buyerAddress && seller === buyerAddress) {
    errors.seller =
      "Seller address cannot match your connected wallet. Use a counterparty address.";
  } else if (!isValidStellarPublicKey(seller)) {
    errors.seller =
      "Invalid Stellar address format. Public keys start with G and are 56 characters long.";
  }

  const tokenAddress = values.tokenAddress.trim();
  if (!tokenAddress) {
    errors.tokenAddress =
      "Token contract ID is required. Select a token or enter a Soroban contract ID (C…).";
  } else if (!isValidContractId(tokenAddress)) {
    errors.tokenAddress =
      "Invalid token contract format. Soroban contract IDs start with C and are 56 characters long.";
  }

  const parsedAmount = parseTokenAmount(values.amount, values.tokenDecimals);
  if (!parsedAmount.ok) {
    switch (parsedAmount.reason) {
      case "comma_not_allowed":
        errors.amount =
          "Use a period (.) for decimals instead of a comma. Example: 250.00.";
        break;
      case "too_many_decimals":
        errors.amount = `Use at most ${values.tokenDecimals} decimal places.`;
        break;
      case "invalid":
        errors.amount =
          "Invalid amount format. Enter a positive number using a period for decimals, e.g. 250.00.";
        break;
      case "empty":
      case "non_positive":
        errors.amount =
          "Amount must be greater than 0. Enter the token amount to lock.";
        break;
    }
  }

  const nowSec = BigInt(Math.floor(nowMs / 1000));
  const deadlineSec = parseDatetimeLocalToUnixSec(values.deadline);
  if (deadlineSec === null) {
    errors.deadline =
      "Deadline is required. Pick a date and time in the future.";
  } else if (deadlineSec <= nowSec) {
    errors.deadline = `Deadline has passed. Pick a time after ${formatDeadline(nowSec)}.`;
  }

  if (
    errors.seller ||
    errors.tokenAddress ||
    errors.amount ||
    errors.deadline ||
    !parsedAmount.ok ||
    deadlineSec === null
  ) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      seller,
      tokenAddress,
      amount: parsedAmount.value,
      deadlineSec,
    },
  };
}
