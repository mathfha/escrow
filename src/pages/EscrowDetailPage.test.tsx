import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DEV_PREVIEW_WALLET, DEV_SAMPLE_ESCROWS } from "../lib/devFixtures";
import {
  EscrowDetailPage,
  type EscrowDetailPageProps,
} from "./EscrowDetailPage";

function renderDetail(overrides: Partial<EscrowDetailPageProps> = {}) {
  const sample = DEV_SAMPLE_ESCROWS[0]!;
  const props: EscrowDetailPageProps = {
    escrowId: sample.id,
    escrow: sample,
    isLoading: false,
    walletAddress: DEV_PREVIEW_WALLET,
    walletStatus: "ready",
    isWrongNetwork: false,
    isConnectingWallet: false,
    walletError: null,
    isDevPreview: true,
    theme: "dark",
    pendingAction: null,
    txPhase: null,
    actionError: null,
    toast: null,
    onToggleTheme: vi.fn(),
    onNavigate: vi.fn(),
    onConnectWallet: vi.fn(),
    onDisconnectWallet: vi.fn(),
    onRecheckWallet: vi.fn(),
    onBack: vi.fn(),
    onRefresh: vi.fn(),
    onEscrowAction: vi.fn(),
    onDismissToast: vi.fn(),
    ...overrides,
  };

  return { ...render(<EscrowDetailPage {...props} />), props };
}

describe("EscrowDetailPage", () => {
  it("requires confirmation dialog before firing release action and copies shareable seller link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const { props } = renderDetail();

    expect(screen.getByText("ESC-005")).toBeInTheDocument();
    expect(screen.getByText("Next step")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Copy seller link" }));
    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/escrow/5`
    );
    expect(await screen.findByText("Link copied")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Release funds" }));
    expect(props.onEscrowAction).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Yes, release funds" }));
    expect(props.onEscrowAction).toHaveBeenCalledWith(
      DEV_SAMPLE_ESCROWS[0],
      "release"
    );
  });

  it("allows viewing escrow details without wallet connected (PRD feature 5)", () => {
    renderDetail({ walletAddress: null, walletStatus: "disconnected" });

    expect(screen.getByText("ESC-005")).toBeInTheDocument();
    expect(screen.getByText("View-only mode")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Connect wallet to settle" })
    ).toBeInTheDocument();
  });

  it("renders inline action error and not-found state cleanly", () => {
    const { rerender, props } = renderDetail({
      actionError: "Transaction rejected in Freighter.",
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Transaction rejected in Freighter."
    );

    rerender(<EscrowDetailPage {...props} escrow={null} escrowId={999n} />);
    expect(screen.getByText("Escrow ESC-999 not found")).toBeInTheDocument();
  });
});
