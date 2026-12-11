import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteError } from "./route-error";
import { renderWithIntl } from "./test-utils";

describe("RouteError", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => consoleError.mockRestore());

  it("offers retry and a way home", () => {
    const retry = vi.fn();
    renderWithIntl(<RouteError error={new Error("boom")} retry={retry} />);

    expect(screen.getByRole("heading", { level: 1, name: "Something went wrong" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "Go to home" })).toHaveAttribute("href", "/");
  });

  it("shows the server digest as a reference and never logs the message", () => {
    const error = Object.assign(new Error("Phone 0771234567 failed"), { digest: "abc123" });
    renderWithIntl(<RouteError error={error} retry={() => {}} />);

    expect(screen.getByText("Reference: abc123")).toBeVisible();
    expect(consoleError).toHaveBeenCalledWith("[route-error] Error", "abc123");
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("0771234567");
  });

  it("handles non-Error throws without a reference", () => {
    renderWithIntl(<RouteError error="oops" retry={() => {}} />);
    expect(screen.queryByText(/Reference:/)).toBeNull();
    expect(consoleError).toHaveBeenCalledWith("[route-error] string", "");
  });
});
