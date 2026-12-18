import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "../components/Button";
import { DeadlinePicker } from "../components/DeadlinePicker";
import { EscrowStepper, type StepperItem } from "../components/EscrowStepper";
import { FormField, getInputClassName } from "../components/FormField";
import { Header, type ActiveNavRoute } from "../components/Header";
import { PixelSparkle } from "../components/PixelSparkle";
import { getTxPhaseLabel, TxProgress } from "../components/TxProgress";
import { TxToast, type TxToastData } from "../components/TxToast";
import { WalletSetupCard } from "../components/WalletSetupCard";
import type { ThemeMode } from "../hooks/useTheme";
import {
  TESTNET_TOKENS,
  XLM_FEE_RESERVE_STROOPS,
  XLM_TESTNET_ADDRESS,
  type CreateEscrowInput,
  type TokenMeta,
  type TxPhase,
} from "../lib/escrow";
import {
  formatDeadline,
  formatRawDecimalInput,
  formatRelativeDeadline,
  formatTokenAmount,
  parseDatetimeLocalToUnixSec,
  parseTokenAmount,
  truncateAddress,
} from "../lib/format";
import {
  isValidContractId,
  validateCreateForm,
  type CreateFormErrors,
} from "../lib/validation";
import type { WalletStatus } from "../lib/wallet";

const CUSTOM_TOKEN_VALUE = "__custom__";

type WizardStep = 1 | 2 | 3 | 4;

function getLocalTimezoneLabel(): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZoneName: "short",
    }).formatToParts(new Date());
    const tz = parts.find((part) => part.type === "timeZoneName")?.value;
    return tz || "local time";
  } catch {
    return "local time";
  }
}

export interface CreateEscrowPageProps {
  walletAddress: string | null;
  walletStatus: WalletStatus;
  isWrongNetwork: boolean;
  isConnectingWallet: boolean;
  walletError: string | null;
  xlmBalance: bigint | null;
  isDevPreview: boolean;
  theme: ThemeMode;
  isSubmitting: boolean;
  txPhase: TxPhase | null;
  submitError: string | null;
  toast: TxToastData | null;
  initialDeadlinePickerOpen?: boolean;
  onFetchTokenBalance?: (
    tokenAddress: string,
    ownerAddress: string
  ) => Promise<bigint | null>;
  onFetchTokenMetadata?: (tokenAddress: string) => Promise<TokenMeta>;
  onToggleTheme: () => void;
  onNavigate: (route: ActiveNavRoute) => void;
  onConnectWallet: () => void;
  onDisconnectWallet: () => void;
  onRecheckWallet: () => void;
  onBack: () => void;
  onSubmitEscrow: (input: CreateEscrowInput) => Promise<void> | void;
  onDismissToast: () => void;
}

export function CreateEscrowPage({
  walletAddress,
  walletStatus,
  isWrongNetwork,
  isConnectingWallet,
  walletError,
  xlmBalance,
  isDevPreview,
  theme,
  isSubmitting,
  txPhase,
  submitError,
  toast,
  initialDeadlinePickerOpen = false,
  onFetchTokenBalance,
  onFetchTokenMetadata,
  onToggleTheme,
  onNavigate,
  onConnectWallet,
  onDisconnectWallet,
  onRecheckWallet,
  onBack,
  onSubmitEscrow,
  onDismissToast,
}: CreateEscrowPageProps) {
  const defaultToken = TESTNET_TOKENS[0]!; // XLM default
  const [step, setStep] = useState<WizardStep>(1);
  const [seller, setSeller] = useState("");
  const [tokenSelection, setTokenSelection] = useState<string>(
    defaultToken.address
  );
  const [customTokenAddress, setCustomTokenAddress] = useState("");
  const [customTokenMetadata, setCustomTokenMetadata] =
    useState<TokenMeta | null>(null);
  const [isLoadingTokenMetadata, setIsLoadingTokenMetadata] = useState(false);
  const [tokenMetadataError, setTokenMetadataError] = useState<string | null>(
    null
  );
  const [amount, setAmount] = useState("");
  const [deadline, setDeadline] = useState("");
  const [errors, setErrors] = useState<CreateFormErrors>({});
  const [tokenBalance, setTokenBalance] = useState<bigint | null>(xlmBalance);
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);

  const tzLabel = useMemo(() => getLocalTimezoneLabel(), []);

  const selectedPreset = useMemo(
    () => TESTNET_TOKENS.find((t) => t.address === tokenSelection) ?? null,
    [tokenSelection]
  );

  const isCustomToken = tokenSelection === CUSTOM_TOKEN_VALUE;
  const activeTokenAddress = isCustomToken
    ? customTokenAddress.trim()
    : (selectedPreset?.address ?? defaultToken.address);
  const activeTokenMetadata =
    selectedPreset ??
    (customTokenMetadata?.address === activeTokenAddress
      ? customTokenMetadata
      : null);
  const activeTokenSymbol =
    activeTokenMetadata?.symbol ??
    (isCustomToken ? "Custom token" : defaultToken.symbol);
  const activeTokenDecimals = activeTokenMetadata?.decimals ?? null;

  useEffect(() => {
    if (!isCustomToken || !activeTokenAddress) {
      setCustomTokenMetadata(null);
      setIsLoadingTokenMetadata(false);
      setTokenMetadataError(null);
      return;
    }

    setCustomTokenMetadata(null);
    setTokenMetadataError(null);
    if (!isValidContractId(activeTokenAddress)) {
      setIsLoadingTokenMetadata(false);
      return;
    }
    if (!onFetchTokenMetadata) {
      setIsLoadingTokenMetadata(false);
      setTokenMetadataError("Token metadata is unavailable in preview mode.");
      return;
    }

    let active = true;
    setIsLoadingTokenMetadata(true);
    onFetchTokenMetadata(activeTokenAddress)
      .then((metadata) => {
        if (!active) return;
        if (metadata.address !== activeTokenAddress) {
          throw new Error(
            "Token metadata response did not match the selected token."
          );
        }
        setCustomTokenMetadata(metadata);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setTokenMetadataError(
          err instanceof Error
            ? err.message
            : "Could not read token metadata."
        );
      })
      .finally(() => {
        if (active) setIsLoadingTokenMetadata(false);
      });

    return () => {
      active = false;
    };
  }, [isCustomToken, activeTokenAddress, onFetchTokenMetadata]);

  useEffect(() => {
    if (!walletAddress || isWrongNetwork) {
      setTokenBalance(null);
      setIsLoadingBalance(false);
      return;
    }

    if (activeTokenAddress === XLM_TESTNET_ADDRESS && xlmBalance !== null) {
      setTokenBalance(xlmBalance);
      setIsLoadingBalance(false);
      return;
    }

    if (!onFetchTokenBalance || !isValidContractId(activeTokenAddress)) {
      setTokenBalance(null);
      setIsLoadingBalance(false);
      return;
    }

    let active = true;
    setTokenBalance(null);
    setIsLoadingBalance(true);
    onFetchTokenBalance(activeTokenAddress, walletAddress)
      .then((bal) => {
        if (active) setTokenBalance(bal);
      })
      .catch(() => {
        if (active) setTokenBalance(null);
      })
      .finally(() => {
        if (active) setIsLoadingBalance(false);
      });

    return () => {
      active = false;
    };
  }, [
    walletAddress,
    isWrongNetwork,
    activeTokenAddress,
    xlmBalance,
    onFetchTokenBalance,
  ]);

  const amountPreview = useMemo(
    () =>
      activeTokenDecimals === null
        ? null
        : parseTokenAmount(amount, activeTokenDecimals),
    [amount, activeTokenDecimals]
  );

  const deadlineSecPreview = useMemo(
    () => parseDatetimeLocalToUnixSec(deadline),
    [deadline]
  );

  const maxSpendable = useMemo(() => {
    if (tokenBalance === null) return null;
    if (activeTokenAddress === XLM_TESTNET_ADDRESS) {
      return tokenBalance > XLM_FEE_RESERVE_STROOPS
        ? tokenBalance - XLM_FEE_RESERVE_STROOPS
        : 0n;
    }
    return tokenBalance;
  }, [tokenBalance, activeTokenAddress]);

  const exceedsBalance =
    amountPreview?.ok === true &&
    tokenBalance !== null &&
    amountPreview.value > tokenBalance;

  const submitDisabled =
    isWrongNetwork ||
    !walletAddress ||
    isSubmitting ||
    activeTokenMetadata === null ||
    isLoadingTokenMetadata;

  function clearFieldError(field: keyof CreateFormErrors) {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function validateStep(targetStep: WizardStep): boolean {
    if (targetStep >= 2 && activeTokenDecimals === null) {
      setErrors({
        tokenAddress:
          tokenMetadataError ??
          (isLoadingTokenMetadata
            ? "Loading token metadata…"
            : "Enter a valid token contract ID to load its metadata."),
      });
      return false;
    }

    const full = validateCreateForm(
      {
        seller,
        tokenAddress: activeTokenAddress,
        tokenDecimals: activeTokenDecimals ?? 0,
        amount,
        deadline,
      },
      walletAddress
    );

    if (full.valid) {
      setErrors({});
      return true;
    }

    if (targetStep === 1) {
      if (full.errors.seller) {
        setErrors({ seller: full.errors.seller });
        return false;
      }
      setErrors({});
      return true;
    }

    if (targetStep === 2) {
      const stepErrors: CreateFormErrors = {};
      if (full.errors.tokenAddress) {
        stepErrors.tokenAddress = full.errors.tokenAddress;
      }
      if (full.errors.amount) {
        stepErrors.amount = full.errors.amount;
      }
      if (stepErrors.tokenAddress || stepErrors.amount) {
        setErrors(stepErrors);
        return false;
      }
      setErrors({});
      return true;
    }

    if (targetStep === 3) {
      if (full.errors.deadline) {
        setErrors({ deadline: full.errors.deadline });
        return false;
      }
      setErrors({});
      return true;
    }

    setErrors(full.errors);
    return false;
  }

  function handleNextStep() {
    if (!validateStep(step)) return;
    setStep((prev) => (prev < 4 ? ((prev + 1) as WizardStep) : prev));
  }

  function handlePrevStep() {
    setErrors({});
    setStep((prev) => (prev > 1 ? ((prev - 1) as WizardStep) : prev));
  }

  function handleFillMax() {
    if (
      maxSpendable === null ||
      maxSpendable <= 0n ||
      activeTokenDecimals === null
    ) {
      return;
    }
    setAmount(formatRawDecimalInput(maxSpendable, activeTokenDecimals));
    clearFieldError("amount");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitDisabled) return;

    if (step < 4) {
      handleNextStep();
      return;
    }

    if (activeTokenDecimals === null) {
      setErrors({
        tokenAddress:
          tokenMetadataError ?? "Token metadata must load before submitting.",
      });
      setStep(2);
      return;
    }

    const result = validateCreateForm(
      {
        seller,
        tokenAddress: activeTokenAddress,
        tokenDecimals: activeTokenDecimals,
        amount,
        deadline,
      },
      walletAddress
    );

    if (!result.valid) {
      setErrors(result.errors);
      if (result.errors.seller) setStep(1);
      else if (result.errors.tokenAddress || result.errors.amount) setStep(2);
      else if (result.errors.deadline) setStep(3);
      return;
    }

    setErrors({});
    await onSubmitEscrow({
      seller: result.data.seller,
      token: result.data.tokenAddress,
      tokenSymbol: activeTokenSymbol,
      tokenDecimals: activeTokenDecimals,
      amount: result.data.amount,
      deadline: result.data.deadlineSec,
    });
  }

  const showZeroBalance =
    !isDevPreview &&
    !isWrongNetwork &&
    Boolean(walletAddress) &&
    xlmBalance === 0n;

  const stepperItems: readonly StepperItem[] = [
    {
      step: 1,
      label: "Counterparty",
      caption: "Seller public key",
      valuePreview: seller.trim() ? truncateAddress(seller.trim()) : null,
    },
    {
      step: 2,
      label: "Asset & amount",
      caption: `Token & lock amount`,
      valuePreview: amountPreview?.ok && activeTokenDecimals !== null
        ? formatTokenAmount(
            amountPreview.value,
            activeTokenDecimals,
            activeTokenSymbol
          )
        : null,
    },
    {
      step: 3,
      label: "Deadline",
      caption: "Refund unlock time",
      valuePreview:
        deadlineSecPreview !== null
          ? formatRelativeDeadline(deadlineSecPreview)
          : null,
    },
    {
      step: 4,
      label: "Review & sign",
      caption: isSubmitting && txPhase ? getTxPhaseLabel(txPhase) : "Confirm on-chain",
      valuePreview: null,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-transparent text-text">
      <Header
        activeRoute="create"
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
        className="relative z-10 mx-auto w-full max-w-[1280px] flex-1 px-4 pt-7 pb-16 sm:px-6 sm:pt-11 sm:pb-20 lg:px-10"
      >
        <div className="flex flex-col gap-6 sm:gap-8">
          {isDevPreview && (
            <div className="y2k-card px-4 py-2.5 font-mono text-[12px] leading-[18px] text-muted">
              <p>
                <span className="y2k-pill-white mr-2">Preview mode:</span>
                Submitting creates a local mock escrow until VITE_ESCROW_CONTRACT_ID is set.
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

          {!isWrongNetwork &&
            !walletAddress &&
            walletStatus !== "not-installed" && (
              <WalletSetupCard
                reason="disconnected"
                isConnecting={isConnectingWallet}
                onConnect={onConnectWallet}
              />
            )}

          {showZeroBalance && (
            <WalletSetupCard
              reason="zero-balance"
              walletAddress={walletAddress}
              onRecheck={onRecheckWallet}
            />
          )}

          <div className="flex flex-col gap-3">
            <nav aria-label="Back navigation">
              <a
                href="/"
                onClick={(event) => {
                  event.preventDefault();
                  onBack();
                }}
                className="group inline-flex min-h-[44px] w-fit items-center gap-1.5 rounded-[6px] pr-2 font-mono text-[12px] leading-none font-bold uppercase tracking-[0.06em] text-muted hover:text-text transition-colors duration-[150ms] ease-out sm:min-h-[32px]"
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
            <div className="flex flex-col gap-2">
              <h1 className="pixel-display text-[28px] leading-[1.12] font-bold uppercase tracking-[0.02em] text-text sm:text-[40px]">
                New escrow
              </h1>
              <p className="font-mono text-[13px] leading-[1.55] text-muted sm:text-[14px]">
                Complete 3 quick steps and review terms before signing in
                Freighter.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[248px_minmax(0,1fr)] xl:grid-cols-[248px_minmax(0,1fr)_356px] xl:gap-7">
            <div className="lg:sticky lg:top-24">
              <EscrowStepper
                steps={stepperItems}
                currentStep={step}
                disabled={isSubmitting}
                onSelectStep={(nextStep) => {
                  setErrors({});
                  setStep(nextStep as WizardStep);
                }}
              />
            </div>

            <form
              noValidate
              onSubmit={handleSubmit}
              className="y2k-card flex flex-col gap-5 p-6 sm:p-8"
            >
              {step === 1 && (
                <>
                  <div>
                    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
                      Step 1 of 4
                    </p>
                    <h2 className="mt-1 font-serif text-[20px] leading-[1.2] font-bold uppercase text-text">
                      Who receives the funds?
                    </h2>
                  </div>

                  <FormField
                    id="seller-address"
                    label="Seller address"
                    helper="Stellar public key (starts with G, 56 characters) receiving funds upon release."
                    error={errors.seller}
                  >
                    <input
                      id="seller-address"
                      name="seller"
                      type="text"
                      placeholder="GABC… (56 characters)"
                      value={seller}
                      disabled={isSubmitting}
                      spellCheck={false}
                      autoComplete="off"
                      aria-invalid={Boolean(errors.seller)}
                      aria-describedby="seller-address-desc"
                      onChange={(event) => {
                        setSeller(event.target.value);
                        clearFieldError("seller");
                      }}
                      className={getInputClassName(Boolean(errors.seller))}
                    />
                  </FormField>

                  <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
                    <Button
                      type="button"
                      variant="primary"
                      onClick={handleNextStep}
                      className="w-full sm:w-auto"
                    >
                      Continue to amount
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={onBack}
                      className="w-full sm:w-auto"
                    >
                      Cancel
                    </Button>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div>
                    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
                      Step 2 of 4
                    </p>
                    <h2 className="mt-1 font-serif text-[20px] leading-[1.2] font-bold uppercase text-text">
                      Select asset & amount
                    </h2>
                  </div>

                  <FormField
                    id="token-select"
                    label="Token"
                    helper="Defaults to XLM since Testnet Friendbot funds XLM automatically."
                    error={errors.tokenAddress}
                  >
                    <div className="relative">
                      <select
                        id="token-select"
                        name="token"
                        value={tokenSelection}
                        disabled={isSubmitting}
                        aria-invalid={Boolean(errors.tokenAddress)}
                        aria-describedby="token-select-desc"
                        onChange={(event) => {
                          setTokenSelection(event.target.value);
                          setAmount("");
                          clearFieldError("tokenAddress");
                        }}
                        className={`${getInputClassName(Boolean(errors.tokenAddress))} appearance-none pr-9`}
                      >
                        {TESTNET_TOKENS.map((token) => (
                          <option
                            key={token.address}
                            value={token.address}
                            className="bg-surface text-text"
                          >
                            {token.symbol} ({truncateAddress(token.address, 5, 4)})
                          </option>
                        ))}
                        <option
                          value={CUSTOM_TOKEN_VALUE}
                          className="bg-surface text-text"
                        >
                          Custom token (contract ID C…)
                        </option>
                      </select>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 16 16"
                        fill="none"
                        className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted"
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

                    {isCustomToken && (
                      <input
                        id="custom-token-address"
                        name="customTokenAddress"
                        type="text"
                        placeholder="CBIEL… (56 characters)"
                        aria-label="Soroban token contract ID"
                        value={customTokenAddress}
                        disabled={isSubmitting}
                        spellCheck={false}
                        autoComplete="off"
                        aria-invalid={Boolean(errors.tokenAddress)}
                        onChange={(event) => {
                          setCustomTokenAddress(event.target.value);
                          setAmount("");
                          clearFieldError("tokenAddress");
                        }}
                        className={`mt-2 ${getInputClassName(Boolean(errors.tokenAddress))}`}
                      />
                    )}
                    {isCustomToken && isLoadingTokenMetadata && (
                      <p role="status" className="mt-1.5 text-[12px] text-muted">
                        Loading token metadata…
                      </p>
                    )}
                    {isCustomToken && tokenMetadataError && (
                      <p role="alert" className="mt-1.5 text-[12px] text-danger">
                        {tokenMetadataError}
                      </p>
                    )}
                    {isCustomToken && activeTokenMetadata && (
                      <p className="mt-1.5 text-[12px] text-muted">
                        {activeTokenMetadata.symbol} · {activeTokenMetadata.decimals} decimals
                      </p>
                    )}
                  </FormField>

                  <FormField
                    id="escrow-amount"
                    label={`Amount (${activeTokenSymbol})`}
                    helper={`Use a period (.) for decimals (max ${activeTokenDecimals ?? "—"} places).`}
                    error={errors.amount}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        id="escrow-amount"
                        name="amount"
                        type="text"
                        inputMode="decimal"
                        placeholder="25.00"
                        value={amount}
                        disabled={isSubmitting}
                        autoComplete="off"
                        aria-invalid={Boolean(errors.amount)}
                        aria-describedby="escrow-amount-desc"
                        onChange={(event) => {
                          setAmount(event.target.value);
                          clearFieldError("amount");
                        }}
                        className={getInputClassName(Boolean(errors.amount))}
                      />
                      {maxSpendable !== null && maxSpendable > 0n && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={handleFillMax}
                          className="shrink-0"
                        >
                          Max
                        </Button>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <span className="font-mono tabular-nums text-muted">
                        {isLoadingBalance
                          ? "Loading balance…"
                          : tokenBalance !== null && activeTokenDecimals !== null
                            ? `Balance: ${formatTokenAmount(tokenBalance, activeTokenDecimals, activeTokenSymbol)}`
                            : "Balance unavailable"}
                      </span>
                      {activeTokenAddress === XLM_TESTNET_ADDRESS &&
                        tokenBalance !== null && (
                          <span className="text-muted">
                            Max reserves 1 XLM for network fees
                          </span>
                        )}
                    </div>

                    {exceedsBalance && (
                      <p
                        role="alert"
                        className="mt-1 text-[12px] font-bold text-danger"
                      >
                        Amount exceeds your wallet {activeTokenSymbol} balance.
                      </p>
                    )}
                  </FormField>

                  <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
                    <Button
                      type="button"
                      variant="primary"
                      onClick={handleNextStep}
                      className="w-full sm:w-auto"
                    >
                      Continue to deadline
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handlePrevStep}
                      className="w-full sm:w-auto"
                    >
                      Back
                    </Button>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div>
                    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
                      Step 3 of 4
                    </p>
                    <h2 className="mt-1 font-serif text-[20px] leading-[1.2] font-bold uppercase text-text">
                      Set settlement deadline
                    </h2>
                  </div>

                  <FormField
                    id="escrow-deadline"
                    label={`Deadline (${tzLabel})`}
                    helper={
                      deadlineSecPreview !== null
                        ? `Expires ${formatRelativeDeadline(deadlineSecPreview)}. Buyer can claim a refund if unsettled past this time.`
                        : "After this deadline, buyer can claim a refund if funds have not been released."
                    }
                    error={errors.deadline}
                  >
                    <DeadlinePicker
                      id="escrow-deadline"
                      value={deadline}
                      tzLabel={tzLabel}
                      disabled={isSubmitting}
                      hasError={Boolean(errors.deadline)}
                      describedBy="escrow-deadline-desc"
                      initialOpen={initialDeadlinePickerOpen}
                      onChange={(nextValue) => {
                        setDeadline(nextValue);
                        clearFieldError("deadline");
                      }}
                    />
                  </FormField>

                  <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
                    <Button
                      type="button"
                      variant="primary"
                      onClick={handleNextStep}
                      className="w-full sm:w-auto"
                    >
                      Review escrow
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handlePrevStep}
                      className="w-full sm:w-auto"
                    >
                      Back
                    </Button>
                  </div>
                </>
              )}

              {step === 4 && (
                <>
                  <div>
                    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
                      Step 4 of 4
                    </p>
                    <h2 className="mt-1 font-serif text-[20px] leading-[1.2] font-bold uppercase text-text">
                      Review before locking funds
                    </h2>
                    <p className="mt-1 text-[12px] text-muted">
                      Signing in Freighter immediately locks these tokens in the
                      Soroban escrow contract.
                    </p>
                  </div>

                  <dl className="divide-y divide-border rounded-xl border border-primary/45 bg-surface-hover px-4 py-1 text-[12px] leading-[18px]">
                    <div className="flex items-baseline justify-between gap-3 py-3">
                      <dt className="uppercase tracking-[0.05em] text-muted">
                        Recipient (Seller)
                      </dt>
                      <dd title={seller.trim()} className="font-mono text-text">
                        {truncateAddress(seller.trim(), 6, 6)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3 py-3">
                      <dt className="uppercase tracking-[0.05em] text-muted">
                        Amount
                      </dt>
                      <dd className="font-mono font-bold tabular-nums text-text">
                        {amountPreview?.ok && activeTokenDecimals !== null
                          ? formatTokenAmount(
                              amountPreview.value,
                              activeTokenDecimals,
                              activeTokenSymbol
                            )
                          : "-"}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3 py-3">
                      <dt className="uppercase tracking-[0.05em] text-muted">
                        Deadline
                      </dt>
                      <dd className="text-right font-mono tabular-nums text-text">
                        {deadlineSecPreview !== null ? (
                          <>
                            <span className="font-bold">
                              {formatRelativeDeadline(deadlineSecPreview)}
                            </span>
                            <span className="block text-[11px] text-muted">
                              {formatDeadline(deadlineSecPreview)}
                            </span>
                          </>
                        ) : (
                          "-"
                        )}
                      </dd>
                    </div>
                  </dl>

                  {isSubmitting && txPhase && (
                    <div className="rounded-xl border border-primary/50 bg-surface-hover p-4">
                      <p className="font-mono text-[12px] font-bold uppercase tracking-[0.05em] text-text">
                        Transaction status
                      </p>
                      <TxProgress phase={txPhase} />
                    </div>
                  )}

                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-danger bg-surface-hover px-4 py-3 text-[12px] font-bold text-danger"
                    >
                      {submitError}
                    </div>
                  )}

                  <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={submitDisabled}
                      loading={isSubmitting}
                      loadingLabel={getTxPhaseLabel(txPhase)}
                      title={
                        !walletAddress
                          ? "Connect Freighter first to create an escrow"
                          : isWrongNetwork
                            ? "Switch Freighter to Stellar Testnet"
                            : undefined
                      }
                      className="w-full sm:w-auto"
                    >
                      Lock funds & sign
                    </Button>

                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isSubmitting}
                      onClick={handlePrevStep}
                      className="w-full sm:w-auto"
                    >
                      Back
                    </Button>
                  </div>
                </>
              )}
            </form>

            <aside
              aria-label="Escrow summary before signing"
              className="y2k-highlight flex flex-col gap-5 p-6 text-moss-ink sm:p-7"
            >
              <PixelSparkle className="absolute top-3.5 right-3.5 text-[#09080C]/45" />
              <PixelSparkle className="absolute bottom-3.5 left-3.5 text-[#09080C]/30" />

              <div className="border-b border-moss-border pb-4">
                <p className="y2k-pill-white">Escrow summary</p>
                <p className="pixel-display-dark mt-3 text-[28px] leading-[1.1] font-bold tabular-nums text-[#09080C] sm:text-[32px]">
                  {activeTokenDecimals === null
                    ? "Amount unavailable until token metadata loads"
                    : amountPreview?.ok
                    ? formatTokenAmount(
                        amountPreview.value,
                        activeTokenDecimals,
                        activeTokenSymbol
                      )
                    : `0.00 ${activeTokenSymbol}`}
                </p>
                <p className="mt-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.06em] tabular-nums text-[#2B081B]">
                  Asset: {activeTokenSymbol} (
                  {activeTokenDecimals === null
                    ? "metadata unavailable"
                    : `${activeTokenDecimals} decimals`}
                  )
                </p>
              </div>

              <dl className="divide-y divide-moss-border font-mono text-[12px] leading-[18px]">
                <div className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0">
                  <dt className="font-bold uppercase tracking-[0.05em] text-[#2B081B]">
                    Buyer
                  </dt>
                  <dd className="font-bold text-[#09080C]">
                    {walletAddress
                      ? truncateAddress(walletAddress)
                      : "Not connected"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="font-bold uppercase tracking-[0.05em] text-[#2B081B]">
                    Seller
                  </dt>
                  <dd className="font-bold text-[#09080C]">
                    {seller.trim()
                      ? truncateAddress(seller.trim())
                      : "Not set"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-2.5 last:pb-0">
                  <dt className="font-bold uppercase tracking-[0.05em] text-[#2B081B]">
                    Deadline
                  </dt>
                  <dd className="text-right font-bold tabular-nums text-[#09080C]">
                    {deadlineSecPreview !== null
                      ? formatRelativeDeadline(deadlineSecPreview)
                      : "Not set"}
                  </dd>
                </div>
              </dl>

              <div className="border-t border-moss-border pt-4 font-mono text-[12px] leading-[18px] text-[#09080C]">
                <p className="y2k-pill-white">Settlement rules</p>
                <ul className="mt-2.5 flex list-disc flex-col gap-1.5 pl-4 font-medium text-[#09080C]">
                  <li>Buyer can release funds to seller anytime.</li>
                  <li>Seller can voluntarily refund buyer anytime.</li>
                  <li>Buyer can claim a refund only after deadline passes.</li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {toast && <TxToast toast={toast} onDismiss={onDismissToast} />}
    </div>
  );
}
