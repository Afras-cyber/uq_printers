import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/shared/test-utils";
import { TRACK_PREFILL_KEY } from "../prefill";
import { QuickTrackForm } from "./quick-track-form";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  sessionStorage.clear();
  push.mockReset();
});

describe("QuickTrackForm", () => {
  it("shows field errors and focuses the first invalid field", async () => {
    renderWithIntl(<QuickTrackForm />);
    fireEvent.click(screen.getByRole("button", { name: "Track order" }));

    const phone = await screen.findByLabelText("Phone number");
    await waitFor(() => expect(phone).toHaveFocus());
    expect(phone).toHaveAttribute("aria-invalid", "true");
    expect(phone).toHaveAccessibleDescription("Enter your phone number.");
    expect(screen.getByLabelText("Order ID")).toHaveAccessibleDescription("Enter your order ID.");
    expect(push).not.toHaveBeenCalled();
  });

  it("hands normalised values to /track without putting them in the URL", async () => {
    renderWithIntl(<QuickTrackForm />);
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "077 123 4567" } });
    fireEvent.change(screen.getByLabelText("Order ID"), { target: { value: "up1042" } });
    fireEvent.click(screen.getByRole("button", { name: "Track order" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/track"));
    expect(JSON.parse(sessionStorage.getItem(TRACK_PREFILL_KEY) ?? "null")).toEqual({
      phone: "+94771234567",
      code: "UP-1042",
    });
  });
});
