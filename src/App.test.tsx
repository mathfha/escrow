import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

const VALID_SELLER = "GDR4M2X7Q5L5N3P7V2W6Y4B7C2D5F7H7J2K4M6N7P2Q2R4S6T7U2K7MP";

beforeEach(() => {
  window.history.pushState({}, "", "/");
  window.localStorage.clear();
  document.documentElement.classList.remove("dark");
});

describe("App click-through (Option B end-to-end)", () => {
  it("exercises theme toggle, wallet menu Escape, grouped dashboard -> detail -> confirm release, and create wizard", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(<App />);

    // Theme toggle Dark (default) -> Light -> Dark
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    fireEvent.click(
      screen.getByRole("button", { name: "Switch to light mode" })
    );
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    fireEvent.click(
      screen.getByRole("button", { name: "Switch to dark mode" })
    );
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    // Wallet dropdown opens and closes with Escape
    fireEvent.click(screen.getByRole("button", { name: /GABC…X7QD/ }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    // Open ESC-005 detail page (/escrow/5), confirm release via dialog
    fireEvent.click(screen.getByLabelText("Open escrow ESC-005"));
    expect(window.location.pathname).toBe("/escrow/5");
    expect(screen.getByText("Next step")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Release funds" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Yes, release funds" }));

    expect(
      await screen.findByText("ESC-005 released to seller")
    ).toBeInTheDocument();

    // Dismiss TxToast
    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss notification" })
    );
    expect(
      screen.queryByText("ESC-005 released to seller")
    ).not.toBeInTheDocument();

    // Return to Dashboard and navigate to Create wizard
    fireEvent.click(screen.getByRole("link", { name: "Back to escrows" }));
    fireEvent.click(screen.getByRole("button", { name: "New escrow" }));
    expect(
      screen.getByRole("heading", { name: "New escrow" })
    ).toBeInTheDocument();

    // Step 1: Seller validation + fill
    fireEvent.click(screen.getByRole("button", { name: "Continue to amount" }));
    expect(screen.getByText(/Seller address is required/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Seller address"), {
      target: { value: VALID_SELLER },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to amount" }));

    // Step 2: Amount (XLM default)
    fireEvent.change(screen.getByLabelText("Amount (XLM)"), {
      target: { value: "125.50" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to deadline" })
    );

    // Step 3: Deadline
    fireEvent.click(screen.getByLabelText(/^Deadline/));
    fireEvent.click(screen.getByRole("button", { name: "+3d" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    fireEvent.click(screen.getByRole("button", { name: "Review escrow" }));

    // Step 4: Review & Submit -> redirects to /escrow/6
    fireEvent.click(screen.getByRole("button", { name: "Lock funds & sign" }));

    expect(
      await screen.findByText("Escrow ESC-006 created")
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/escrow/6");
    expect(screen.getAllByText("125.50 XLM").length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole("button", { name: "Copy seller link" })
    ).toBeInTheDocument();
  });
});
