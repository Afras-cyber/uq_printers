import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ShopStatusPill } from "./shop-status-pill";
import { renderWithIntl } from "./test-utils";

describe("ShopStatusPill", () => {
  it("states Open in text, not colour alone", () => {
    renderWithIntl(<ShopStatusPill isOpen />);
    expect(screen.getByText("Open")).toBeVisible();
    expect(screen.queryByText("Closed")).toBeNull();
  });

  it("states Closed in text", () => {
    renderWithIntl(<ShopStatusPill isOpen={false} />);
    expect(screen.getByText("Closed")).toBeVisible();
    expect(screen.queryByText("Open")).toBeNull();
  });
});
