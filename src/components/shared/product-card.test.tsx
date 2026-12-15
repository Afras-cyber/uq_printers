import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProductCard } from "./product-card";
import { renderWithIntl } from "./test-utils";

const base = { href: "/shop/a4-book", name: "A4 Exercise Book", priceCents: 18000 };

describe("ProductCard", () => {
  it("shows price and the struck-through compare-at price with a spoken label", () => {
    renderWithIntl(<ProductCard {...base} compareAtCents={22500} stock={{ state: "in" }} />);
    expect(screen.getByRole("link", { name: "A4 Exercise Book" })).toHaveAttribute(
      "href",
      "/shop/a4-book",
    );
    expect(screen.getByText("Rs. 180")).toBeInTheDocument();
    expect(screen.getByText("Rs. 225").closest("s")).toHaveTextContent("Was Rs. 225");
  });

  it("hides the add-to-cart action and says out of stock in words", () => {
    renderWithIntl(
      <ProductCard
        {...base}
        stock={{ state: "out" }}
        action={<button type="button">Add</button>}
      />,
    );
    expect(screen.getByText("Out of stock")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add" })).not.toBeInTheDocument();
  });

  it("shows a low-stock hint next to the action", () => {
    renderWithIntl(
      <ProductCard
        {...base}
        stock={{ state: "low", qty: 3 }}
        action={<button type="button">Add</button>}
      />,
    );
    expect(screen.getByText("Only 3 left")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
  });
});
