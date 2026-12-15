import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Countdown } from "./countdown";
import { OfferBar } from "./offer-bar";
import { renderWithIntl } from "./test-utils";

const inTwoDays = () => new Date(Date.now() + 2 * 86_400_000 + 3_600_000).toISOString();

afterEach(() => sessionStorage.clear());

describe("OfferBar", () => {
  it("shows the countdown and stays dismissed for the session", () => {
    const props = { offerId: "o1", badge: "20% OFF", title: "Wedding sale", endsAt: inTwoDays() };
    const { unmount } = renderWithIntl(<OfferBar {...props} />);
    const region = screen.getByRole("region", { name: "Current offer" });
    expect(region).toHaveTextContent(/Ends in 2d 01h 00m/);

    fireEvent.click(screen.getByRole("button", { name: "Dismiss offer" }));
    expect(screen.queryByRole("region", { name: "Current offer" })).not.toBeInTheDocument();

    unmount();
    renderWithIntl(<OfferBar {...props} />);
    expect(screen.queryByRole("region", { name: "Current offer" })).not.toBeInTheDocument();
  });
});

describe("Countdown", () => {
  it("announces politely when the offer has ended", () => {
    renderWithIntl(<Countdown endsAt="2020-01-01T00:00:00Z" />);
    expect(screen.getByRole("status")).toHaveTextContent("This offer has ended.");
  });
});
