import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  DEV_PREVIEW_WALLET,
  DEV_SAMPLE_ESCROWS,
  DEV_SAMPLE_TX_HASH,
} from "../lib/devFixtures";
import { DashboardPage, type DashboardPageProps } from "./DashboardPage";

function renderDashboard(overrides: Partial<DashboardPageProps> = {}) {
  const props: DashboardPageProps = {
    walletAddress: DEV_PREVIEW_WALLET,
    walletStatus: "ready",
    isWrongNetwork: false,
    isConnectingWallet: false,
    walletError: null,
    xlmBalance: 1_000_000_000_000n,
    isDevPreview: true,
    theme: "dark",
    escrows: DEV_SAMPLE_ESCROWS,
    isLoading: false,
    loadError: null,
    toast: null,
    onToggleTheme: vi.fn(),
    onNavigate: vi.fn(),
    onConnectWallet: vi.fn(),
    onDisconnectWallet: vi.fn(),
    onRecheckWallet: vi.fn(),
    onRefresh: vi.fn(),
    onCreateClick: vi.fn(),
    onOpenEscrow: vi.fn(),
    onDismissToast: vi.fn(),
    ...overrides,
  };

  return { ...render(<DashboardPage {...props} />), props };
}

describe("DashboardPage", () => {
  it("renders grouped task sections and computed bigint locked totals", () => {
    renderDashboard();

    expect(
      screen.getByRole("heading", { name: "Escrows" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("5 escrows linked to your wallet")
    ).toBeInTheDocument();
    expect(screen.getByText("Action required (2)")).toBeInTheDocument();
    expect(screen.getByText("Awaiting counterparty (1)")).toBeInTheDocument();
    expect(screen.getByText("Completed (2)")).toBeInTheDocument();

    expect(screen.getByText("ESC-005")).toBeInTheDocument();
    expect(screen.getByText("ESC-004")).toBeInTheDocument();
    expect(screen.queryByText("ESC-002")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(screen.getByText("ESC-002")).toBeInTheDocument();

    expect(screen.getByText("330.50 USDC")).toBeInTheDocument();
    expect(screen.getAllByText("1,200.00 XLM").length).toBeGreaterThanOrEqual(2);
  });

  it("filters by role and resets empty filtered results", () => {
    renderDashboard();

    fireEvent.change(screen.getByLabelText("Role"), {
      target: { value: "Seller" },
    });
    expect(screen.getByText("ESC-004")).toBeInTheDocument();
    expect(screen.queryByText("ESC-005")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Role"), {
      target: { value: "All" },
    });
    expect(screen.getByText("ESC-005")).toBeInTheDocument();
  });

  it("opens escrow detail on row click/Enter without triggering when copying address", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const { props } = renderDashboard();

    const copyButton = screen.getByRole("button", {
      name: /Copy address GDR4M2X7/,
    });
    fireEvent.click(copyButton);
    expect(writeText).toHaveBeenCalledWith(DEV_SAMPLE_ESCROWS[0]?.seller);
    expect(await screen.findByText("Copied")).toBeInTheDocument();
    expect(props.onOpenEscrow).not.toHaveBeenCalled();

    const row = screen.getByLabelText("Open escrow ESC-005");
    fireEvent.click(row);
    expect(props.onOpenEscrow).toHaveBeenCalledWith(DEV_SAMPLE_ESCROWS[0]);

    fireEvent.keyDown(row, { key: "Enter" });
    expect(props.onOpenEscrow).toHaveBeenCalledTimes(2);
  });

  it("renders actionable wallet setup cards (wrong-network, zero-balance, not-installed), refresh, and explorer toast", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const { props, rerender } = renderDashboard({
      isWrongNetwork: true,
      walletStatus: "wrong-network",
      toast: {
        status: "success",
        title: "Escrow ESC-005 created",
        txHash: DEV_SAMPLE_TX_HASH,
      },
    });

    expect(screen.getAllByText("Wrong network").length).toBeGreaterThanOrEqual(
      1
    );
    expect(
      screen.getByText("Switch Freighter to Stellar Testnet")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New escrow" })).toBeDisabled();
    expect(
      screen.getByRole("link", { name: /View on explorer/ })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Copy hash" }));
    expect(writeText).toHaveBeenCalledWith(DEV_SAMPLE_TX_HASH);
    expect(await screen.findByText("Copied")).toBeInTheDocument();

    rerender(
      <DashboardPage
        {...props}
        isWrongNetwork={false}
        walletStatus="ready"
        isDevPreview={false}
        xlmBalance={0n}
        escrows={[]}
      />
    );
    expect(
      screen.getByText("Your Testnet XLM balance is 0")
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Friendbot/ })).toBeInTheDocument();

    rerender(
      <DashboardPage
        {...props}
        isWrongNetwork={false}
        walletAddress={null}
        walletStatus="not-installed"
        escrows={[]}
      />
    );
    expect(
      screen.getByText("Freighter wallet not detected")
    ).toBeInTheDocument();
  });
});
