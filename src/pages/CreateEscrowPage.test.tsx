import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TokenMeta } from "../lib/escrow";
import {
  CreateEscrowPage,
  type CreateEscrowPageProps,
} from "./CreateEscrowPage";

const VALID_BUYER = "GABC2X7Q4L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2AX7QD";
const VALID_SELLER = "GDR4M2X7Q5L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2K7MP";
const CUSTOM_TOKEN = `C${"A".repeat(55)}`;

function renderCreate(overrides: Partial<CreateEscrowPageProps> = {}) {
  const props: CreateEscrowPageProps = {
    walletAddress: VALID_BUYER,
    walletStatus: "ready",
    isWrongNetwork: false,
    isConnectingWallet: false,
    walletError: null,
    xlmBalance: 1_000_000_000n, // 100.00 XLM
    isDevPreview: true,
    theme: "dark",
    isSubmitting: false,
    txPhase: null,
    submitError: null,
    toast: null,
    onToggleTheme: vi.fn(),
    onNavigate: vi.fn(),
    onConnectWallet: vi.fn(),
    onDisconnectWallet: vi.fn(),
    onRecheckWallet: vi.fn(),
    onBack: vi.fn(),
    onSubmitEscrow: vi.fn(),
    onDismissToast: vi.fn(),
    ...overrides,
  };

  return { ...render(<CreateEscrowPage {...props} />), props };
}

describe("CreateEscrowPage (3-step wizard + review)", () => {
  it("defaults to XLM, supports Max reserve buffer, walks 3 steps + review, and submits bigint payload", () => {
    const { props } = renderCreate();

    // Step 1: Seller
    fireEvent.change(screen.getByLabelText("Seller address"), {
      target: { value: VALID_SELLER },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to amount" }));

    // Step 2: Token (XLM default) + Balance + Max
    expect(screen.getByLabelText("Amount (XLM)")).toBeInTheDocument();
    expect(screen.getByText(/Balance: 100\.00 XLM/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Max" }));
    expect(screen.getByLabelText("Amount (XLM)")).toHaveValue("99");

    fireEvent.change(screen.getByLabelText("Amount (XLM)"), {
      target: { value: "25.50" },
    });
    expect(screen.getAllByText("25.50 XLM").length).toBeGreaterThanOrEqual(1);
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to deadline" })
    );

    // Vertical stepper shows committed values & lets user jump back to edit
    expect(screen.getByText("Progress · 3/4")).toBeInTheDocument();
    expect(screen.getAllByText("GDR4…K7MP").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("25.50 XLM").length).toBeGreaterThanOrEqual(2);

    // Step 3: Deadline
    fireEvent.click(screen.getByLabelText(/^Deadline/));
    fireEvent.click(screen.getByRole("button", { name: "+7d" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    fireEvent.click(screen.getByRole("button", { name: "Review escrow" }));

    // Step 4: Review & Submit
    expect(screen.getByText("Review before locking funds")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lock funds & sign" }));

    expect(props.onSubmitEscrow).toHaveBeenCalledTimes(1);
    expect(props.onSubmitEscrow).toHaveBeenCalledWith(
      expect.objectContaining({
        seller: VALID_SELLER,
        tokenSymbol: "XLM",
        tokenDecimals: 7,
        amount: 255_000_000n,
      })
    );
  });

  it("validates each step before advancing (SameParty on step 1, zero amount on step 2, empty deadline on step 3)", () => {
    renderCreate();

    fireEvent.change(screen.getByLabelText("Seller address"), {
      target: { value: VALID_BUYER },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to amount" }));
    expect(
      screen.getByText(/Seller address cannot match your connected wallet/)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Seller address"), {
      target: { value: VALID_SELLER },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to amount" }));

    fireEvent.change(screen.getByLabelText("Amount (XLM)"), {
      target: { value: "0" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to deadline" })
    );
    expect(
      screen.getByText(/Amount must be greater than 0/)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Amount (XLM)"), {
      target: { value: "10" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to deadline" })
    );

    fireEvent.click(screen.getByRole("button", { name: "Review escrow" }));
    expect(screen.getByText(/Deadline is required/)).toBeInTheDocument();
  });

  it("supports switching token to USDC and custom contract token", () => {
    renderCreate();

    fireEvent.change(screen.getByLabelText("Seller address"), {
      target: { value: VALID_SELLER },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to amount" }));

    const select = screen.getByLabelText("Token");
    fireEvent.change(select, {
      target: {
        value: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      },
    });
    expect(screen.getByLabelText("Amount (USDC)")).toBeInTheDocument();

    fireEvent.change(select, { target: { value: "__custom__" } });
    expect(
      screen.getByLabelText("Soroban token contract ID")
    ).toBeInTheDocument();
  });

  it.each([
    { decimals: 6, amount: 10_000_000n },
    { decimals: 8, amount: 1_000_000_000n },
    { decimals: 18, amount: 10000000000000000000n },
  ])(
    "uses custom token metadata with $decimals decimals for the submitted amount",
    async ({ decimals, amount }) => {
      const onSubmitEscrow = vi.fn();
      const onFetchTokenMetadata = vi.fn(
        async (address: string): Promise<TokenMeta> => ({
          address,
          symbol: `TOK${decimals}`,
          decimals,
        })
      );
      renderCreate({ onSubmitEscrow, onFetchTokenMetadata });

      fireEvent.change(screen.getByLabelText("Seller address"), {
        target: { value: VALID_SELLER },
      });
      fireEvent.click(screen.getByRole("button", { name: "Continue to amount" }));
      fireEvent.change(screen.getByLabelText("Token"), {
        target: { value: "__custom__" },
      });
      fireEvent.change(screen.getByLabelText("Soroban token contract ID"), {
        target: { value: CUSTOM_TOKEN },
      });
      await screen.findByLabelText(`Amount (TOK${decimals})`);

      fireEvent.change(screen.getByLabelText(`Amount (TOK${decimals})`), {
        target: { value: "10" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Continue to deadline" })
      );
      fireEvent.click(screen.getByLabelText(/^Deadline/));
      fireEvent.click(screen.getByRole("button", { name: "+7d" }));
      fireEvent.click(screen.getByRole("button", { name: "Done" }));
      fireEvent.click(screen.getByRole("button", { name: "Review escrow" }));
      fireEvent.click(screen.getByRole("button", { name: "Lock funds & sign" }));

      expect(onSubmitEscrow).toHaveBeenCalledWith(
        expect.objectContaining({
          token: CUSTOM_TOKEN,
          tokenSymbol: `TOK${decimals}`,
          tokenDecimals: decimals,
          amount,
        })
      );
    }
  );

  it("ignores stale token metadata when the custom contract address changes", async () => {
    let resolveFirst!: (metadata: TokenMeta) => void;
    const firstRequest = new Promise<TokenMeta>((resolve) => {
      resolveFirst = resolve;
    });
    const secondAddress = `C${"B".repeat(55)}`;
    const onFetchTokenMetadata = vi.fn((address: string) =>
      address === CUSTOM_TOKEN
        ? firstRequest
        : Promise.resolve({
            address,
            symbol: "SECOND",
            decimals: 8,
          })
    );

    renderCreate({ onFetchTokenMetadata });
    fireEvent.change(screen.getByLabelText("Seller address"), {
      target: { value: VALID_SELLER },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to amount" }));
    fireEvent.change(screen.getByLabelText("Token"), {
      target: { value: "__custom__" },
    });
    fireEvent.change(screen.getByLabelText("Soroban token contract ID"), {
      target: { value: CUSTOM_TOKEN },
    });
    fireEvent.change(screen.getByLabelText("Soroban token contract ID"), {
      target: { value: secondAddress },
    });
    await screen.findByLabelText("Amount (SECOND)");

    await act(async () => {
      resolveFirst({
        address: CUSTOM_TOKEN,
        symbol: "STALE",
        decimals: 6,
      });
      await firstRequest;
    });
    expect(screen.getByLabelText("Amount (SECOND)")).toBeInTheDocument();
    expect(screen.queryByLabelText("Amount (STALE)")).not.toBeInTheDocument();
  });

  it("shows metadata errors and prevents advancing with unknown token precision", async () => {
    renderCreate({
      onFetchTokenMetadata: async () => {
        throw new Error("Token decimals() simulation failed.");
      },
    });
    fireEvent.change(screen.getByLabelText("Seller address"), {
      target: { value: VALID_SELLER },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to amount" }));
    fireEvent.change(screen.getByLabelText("Token"), {
      target: { value: "__custom__" },
    });
    fireEvent.change(screen.getByLabelText("Soroban token contract ID"), {
      target: { value: CUSTOM_TOKEN },
    });

    expect(
      await screen.findByText("Token decimals() simulation failed.")
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to deadline" })
    );
    await waitFor(() => {
      expect(screen.getByText("Step 2 of 4")).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("heading", { name: "Set settlement deadline" })
    ).not.toBeInTheDocument();
  });

  it("navigates back via back link and Cancel button", () => {
    const { props } = renderCreate();

    fireEvent.click(screen.getByRole("link", { name: "Back to escrows" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(props.onBack).toHaveBeenCalledTimes(2);
  });
});
