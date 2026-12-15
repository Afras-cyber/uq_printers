import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/components/shared/test-utils";
import { parsePricing } from "../pricing";
import { rpcPricing } from "../pricing.fixtures";
import { OrderSummary } from "./order-summary";

function row(label: string) {
  return screen.getByText(label).nextElementSibling?.textContent;
}

describe("OrderSummary", () => {
  it("shows subtotal, savings and a total that excludes delivery in the cart", () => {
    renderWithIntl(
      <OrderSummary
        preview={parsePricing(rpcPricing())}
        deliveryChosen={false}
        isUpdating={false}
      />,
    );
    expect(row("Subtotal")).toBe("Rs. 360");
    expect(row("Offer savings")).toBe("− Rs. 72");
    expect(row("Delivery")).toBe("Chosen at checkout");
    expect(row("Total (excl. delivery)")).toBe("Rs. 288");
    expect(screen.queryByText("COD handling charge")).not.toBeInTheDocument();
  });

  it("shows the area fee, COD charge and a full total once delivery is chosen", () => {
    const preview = parsePricing(
      rpcPricing({ delivery_fee_cents: 15000, cod_fee_cents: 10000, total_cents: 53800 }),
    );
    renderWithIntl(<OrderSummary preview={preview} deliveryChosen isUpdating={false} />);
    expect(row("Delivery")).toBe("Rs. 150");
    expect(row("COD handling charge")).toBe("Rs. 100");
    expect(row("Total")).toBe("Rs. 538");
  });

  it("says a courier fee is confirmed by the team and that free delivery is free", () => {
    const { unmount } = renderWithIntl(
      <OrderSummary
        preview={parsePricing(rpcPricing({ delivery_fee_pending: true }))}
        deliveryChosen
        isUpdating={false}
      />,
    );
    expect(row("Delivery")).toBe("Confirmed by our team");
    expect(screen.getByText("Total (excl. delivery)")).toBeInTheDocument();
    unmount();

    renderWithIntl(
      <OrderSummary
        preview={parsePricing(
          rpcPricing({
            free_delivery: { source: "global", offer_id: null, title: null, banner: null },
          }),
        )}
        deliveryChosen
        isUpdating
      />,
    );
    expect(row("Delivery")).toBe("Free");
    expect(screen.getByRole("status")).toHaveTextContent("Updating totals…");
  });
});
