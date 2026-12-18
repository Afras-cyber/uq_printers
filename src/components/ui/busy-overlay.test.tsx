import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BusyOverlay } from "./busy-overlay";

describe("BusyOverlay", () => {
  it("renders nothing when closed", () => {
    render(<BusyOverlay open={false} message="Saving…" />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows the message and freezes the rest of the page while open", () => {
    const { container, rerender } = render(
      <>
        <button type="button">Behind</button>
        <BusyOverlay open message="Saving product…" />
      </>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Saving product…");
    const host = container as HTMLElement;
    expect(host.inert).toBe(true);
    expect(document.body).toHaveAttribute("aria-busy", "true");

    rerender(
      <>
        <button type="button">Behind</button>
        <BusyOverlay open={false} message="Saving product…" />
      </>,
    );
    expect(host.inert).toBe(false);
    expect(document.body).not.toHaveAttribute("aria-busy");
  });
});
