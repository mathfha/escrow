const EN_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatEscrowId(id: bigint): string {
  return `ESC-${id.toString().padStart(3, "0")}`;
}

export function truncateAddress(address: string, head = 4, tail = 4): string {
  if (address.length <= head + tail + 1) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

export function truncateTxHash(hash: string, head = 6, tail = 6): string {
  if (hash.length <= head + tail + 1) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

/**
 * Format jumlah token dari satuan terkecil (`bigint`, misal stroops 7 desimal)
 * ke string tampilan dengan pemisah ribuan dan minimal 2 digit desimal.
 * Tidak memakai `Number` supaya tidak kehilangan presisi pada `i128`.
 */
export function formatTokenAmount(
  rawAmount: bigint,
  decimals: number,
  symbol?: string
): string {
  const negative = rawAmount < 0n;
  const abs = negative ? -rawAmount : rawAmount;
  const factor = 10n ** BigInt(decimals);
  const whole = abs / factor;
  const frac = abs % factor;

  const wholeFormatted = whole
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  let formatted = wholeFormatted;
  if (decimals > 0) {
    const fracPadded = frac.toString().padStart(decimals, "0");
    const trimmed = fracPadded.replace(/0+$/, "");
    const fracDisplay =
      trimmed.length < 2 ? fracPadded.slice(0, Math.min(2, decimals)) : trimmed;
    formatted = `${wholeFormatted}.${fracDisplay}`;
  }

  const signed = negative ? `-${formatted}` : formatted;
  return symbol ? `${signed} ${symbol}` : signed;
}

export function formatEscrowAmount(escrow: {
  amount: bigint;
  tokenDecimals: number | null;
  tokenSymbol: string;
}): string {
  if (escrow.tokenDecimals === null) {
    return "Amount unavailable (token metadata unavailable)";
  }
  return formatTokenAmount(
    escrow.amount,
    escrow.tokenDecimals,
    escrow.tokenSymbol
  );
}

/**
 * Format Unix timestamp (detik, `bigint`) menjadi format ringkas Indonesia:
 * `20 Des 2026, 14:00`
 */
export function formatDeadline(timestampSec: bigint): string {
  const date = new Date(Number(timestampSec) * 1000);
  const day = String(date.getDate()).padStart(2, "0");
  const month = EN_MONTHS[date.getMonth()] ?? "Jan";
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hours}:${minutes}`;
}

export function isDeadlinePassed(
  deadlineSec: bigint,
  nowMs: number = Date.now()
): boolean {
  return BigInt(Math.floor(nowMs / 1000)) >= deadlineSec;
}

/**
 * Format relative deadline difference in concise Web3 English:
 * - Future: "in < 1 min", "in 15 min", "in 2 hours", "in 3 days"
 * - Past:   "just expired", "expired 15m ago", "expired 2h ago", "expired 3d ago"
 */
export function formatRelativeDeadline(
  deadlineSec: bigint,
  nowMs: number = Date.now()
): string {
  const nowSec = BigInt(Math.floor(nowMs / 1000));
  const diff = deadlineSec - nowSec;

  if (diff > 0n) {
    if (diff < 60n) return "in < 1 min";
    if (diff < 3600n) return `in ${(diff / 60n).toString()} min`;
    if (diff < 86_400n) {
      const hours = diff / 3600n;
      return `in ${hours.toString()} ${hours === 1n ? "hour" : "hours"}`;
    }
    const days = diff / 86_400n;
    return `in ${days.toString()} ${days === 1n ? "day" : "days"}`;
  }

  const past = -diff;
  if (past < 60n) return "just expired";
  if (past < 3600n) return `expired ${(past / 60n).toString()}m ago`;
  if (past < 86_400n) return `expired ${(past / 3600n).toString()}h ago`;
  return `expired ${(past / 86_400n).toString()}d ago`;
}

/**
 * Format jumlah `bigint` menjadi string desimal polos tanpa koma pemisah ribuan
 * sehingga aman langsung dimasukkan ke input nominal (misal tombol "Maks").
 */
export function formatRawDecimalInput(
  rawAmount: bigint,
  decimals: number
): string {
  if (rawAmount <= 0n) return "0";
  if (decimals <= 0) return rawAmount.toString();

  const factor = 10n ** BigInt(decimals);
  const whole = rawAmount / factor;
  const frac = rawAmount % factor;
  if (frac === 0n) return whole.toString();

  const fracTrimmed = frac.toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${whole.toString()}.${fracTrimmed}`;
}

export function explorerTxUrl(txHash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${encodeURIComponent(txHash)}`;
}

export function explorerContractUrl(contractId: string): string {
  return `https://lab.stellar.org/r/testnet/contract/${encodeURIComponent(contractId)}`;
}

export function friendbotUrl(address: string): string {
  return `https://friendbot.stellar.org/?addr=${encodeURIComponent(address)}`;
}

export type ParseAmountResult =
  | { ok: true; value: bigint }
  | {
      ok: false;
      reason: "empty" | "comma_not_allowed" | "invalid" | "too_many_decimals" | "non_positive";
    };

/**
 * Konversi string nominal desimal (misal "250.00") ke satuan terkecil `bigint`
 * (stroops) tanpa pernah melewati floating-point `Number`.
 */
export function parseTokenAmount(
  input: string,
  decimals: number
): ParseAmountResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, reason: "empty" };
  }

  if (trimmed.includes(",")) {
    return { ok: false, reason: "comma_not_allowed" };
  }

  if (trimmed.startsWith("-")) {
    return { ok: false, reason: "non_positive" };
  }

  const match = /^(\d+)(?:\.(\d*))?$/.exec(trimmed);
  if (!match) {
    return { ok: false, reason: "invalid" };
  }

  const wholePart = match[1] ?? "0";
  const fracPart = match[2] ?? "";

  if (fracPart.length > decimals) {
    return { ok: false, reason: "too_many_decimals" };
  }

  const factor = 10n ** BigInt(decimals);
  const whole = BigInt(wholePart) * factor;
  const frac = BigInt(fracPart.padEnd(decimals, "0") || "0");
  const total = whole + frac;

  if (total <= 0n) {
    return { ok: false, reason: "non_positive" };
  }

  return { ok: true, value: total };
}

/**
 * Konversi nilai `<input type="datetime-local">` ("YYYY-MM-DDTHH:mm")
 * ke Unix timestamp detik (`bigint`). Mengembalikan `null` jika tidak valid.
 */
export function parseDatetimeLocalToUnixSec(value: string): bigint | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const parsed = new Date(trimmed);
  const ms = parsed.getTime();
  if (Number.isNaN(ms)) return null;

  return BigInt(Math.floor(ms / 1000));
}
