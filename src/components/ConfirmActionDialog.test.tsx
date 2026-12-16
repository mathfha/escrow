import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DEV_SAMPLE_ESCROWS } from "../lib/devFixtures";
import { ConfirmActionDialog } from "./ConfirmActionDialog";

describe("ConfirmActionDialog", () => {
  const sampleEscrow = DEV_SAMPLE_ESCROWS[0]!;

  it("focuses cancel button on open, closes on Escape, and only invokes onConfirm on explicit click", () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();

    render(
      <ConfirmActionDialog
        open={true}
        escrow={sampleEscrow}
        action="release"
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Confirm release")).toBeInTheDocument();
    expect(screen.getByText("250.00 USDC")).toBeInTheDocument();

    const cancelBtn = screen.getByRole("button", { name: "Cancel" });
    expect(document.activeElement).toBe(cancelBtn);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Yes, release funds" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("shows buyer recipient copy for refund_seller and refund_buyer", () => {
    const { rerender } = render(
      <ConfirmActionDialog
        open={true}
        escrow={sampleEscrow}
        action="refund_seller"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />
    );

    expect(screen.getByText("Confirm refund")).toBeInTheDocument();
    expect(screen.getByText("Recipient (Buyer)")).toBeInTheDocument();

    rerender(
      <ConfirmActionDialog
        open={true}
        escrow={sampleEscrow}
        action="refund_buyer"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />
    );

    expect(screen.getByText("Confirm claim refund")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Yes, claim refund" })
    ).toBeInTheDocument();
  });
});
