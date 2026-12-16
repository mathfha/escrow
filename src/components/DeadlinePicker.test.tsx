import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DeadlinePicker } from "./DeadlinePicker";

describe("DeadlinePicker", () => {
  it("opens dialog, applies quick preset, updates time, and closes on Escape", () => {
    const onChange = vi.fn();
    render(
      <DeadlinePicker
        id="deadline-test"
        value=""
        tzLabel="UTC"
        onChange={onChange}
      />
    );

    const trigger = screen.getByRole("button", {
      name: "Select date and time",
    });
    fireEvent.click(trigger);

    expect(
      screen.getByRole("dialog", { name: "Select deadline" })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "+3d" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
    );

    fireEvent.change(screen.getByLabelText("Deadline hour"), {
      target: { value: "15" },
    });
    fireEvent.change(screen.getByLabelText("Deadline minute"), {
      target: { value: "30" },
    });
    expect(onChange).toHaveBeenCalledTimes(3);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Select deadline" })
    ).not.toBeInTheDocument();
  });

  it("navigates months and lets user pick a future calendar day", () => {
    const onChange = vi.fn();
    render(
      <DeadlinePicker
        id="deadline-month"
        value=""
        tzLabel="UTC"
        initialOpen={true}
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    fireEvent.click(screen.getByRole("button", { name: /^15 / }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toMatch(/^\d{4}-\d{2}-15T\d{2}:\d{2}$/);
  });
});
