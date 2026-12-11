import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Chip, RemovableChip } from "./chip";

describe("Chip", () => {
  it("exposes selection with aria-pressed", () => {
    render(
      <>
        <Chip>Matte</Chip>
        <Chip selected>Glossy</Chip>
      </>,
    );
    expect(screen.getByRole("button", { name: "Matte" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Glossy" })).toHaveAttribute("aria-pressed", "true");
  });

  it("removable chip is a named remove button", () => {
    const onRemove = vi.fn();
    render(
      <RemovableChip removeLabel="Remove A5" onRemove={onRemove}>
        A5
      </RemovableChip>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove A5" }));
    expect(onRemove).toHaveBeenCalledOnce();
  });
});
