import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import { beforeAll, describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import { Dialog } from "./dialog";

// jsdom does not implement modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Cancel order?"
        description="Before printing."
      >
        <p>Body</p>
      </Dialog>
    </NextIntlClientProvider>
  );
}

describe("Dialog", () => {
  it("opens as a labelled modal and closes from the close button", () => {
    render(<Harness />);
    expect(screen.queryByText("Body")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog", { name: "Cancel order?" });
    expect(dialog).toHaveAttribute("open");
    expect(dialog).toHaveAccessibleDescription("Before printing.");

    fireEvent.click(screen.getByRole("button", { name: en.common.actions.close }));
    expect(dialog).not.toHaveAttribute("open");
    expect(screen.queryByText("Body")).not.toBeInTheDocument();
  });

  it("closes on a backdrop click (the dialog element itself)", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(screen.getByText("Body"));
    expect(dialog).toHaveAttribute("open");
    fireEvent.click(dialog);
    expect(dialog).not.toHaveAttribute("open");
  });
});
