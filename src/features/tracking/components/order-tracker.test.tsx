import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/shared/test-utils";
import type { OrderView } from "../view";

const push = vi.fn();
const actions = {
  acceptQuote: vi.fn(),
  declineQuote: vi.fn(),
  cancelOrder: vi.fn(),
  sendOrderMessage: vi.fn(),
};
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("../actions", () => actions);

const { OrderTracker } = await import("./order-tracker");

beforeAll(() => {
  // jsdom has no <dialog> modal API.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});

beforeEach(() => vi.clearAllMocks());

const quoteReady: OrderView = {
  code: "UP-1044",
  kind: "quote",
  status: "quote_ready",
  placedAt: "2026-11-26T05:12:00Z",
  expiresAt: null,
  fulfilment: "courier",
  paymentMethod: null,
  areaName: "Outside Avissawella (courier)",
  subtotalCents: 1500000,
  discountCents: 250000,
  deliveryFeeCents: 40000,
  deliveryFeePending: false,
  codFeeCents: 0,
  totalCents: 1290000,
  courierName: null,
  trackingNumber: null,
  reload: null,
  items: [],
  quote: {
    serviceName: "Invitation printing",
    designTitle: null,
    quantity: 150,
    status: "sent",
    validUntil: "2026-12-03T13:00:00Z",
    lines: [{ label: "Wedding invitations A5 × 150", amountCents: 1500000 }],
  },
  payment: null,
  events: [
    { status: "received", at: "2026-11-26T05:12:00Z" },
    { status: "quote_ready", at: "2026-11-27T05:12:00Z" },
  ],
  messages: [],
  canCancel: true,
  canAccept: true,
  canUploadSlip: false,
  codAvailable: false,
};

function renderTracker(order: OrderView = quoteReady) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <OrderTracker initial={order} />
    </QueryClientProvider>,
  );
}

describe("OrderTracker – quote ready", () => {
  it("shows the quote breakdown, total and validity", () => {
    renderTracker();
    const quote = screen.getByRole("region", { name: "Your quote is ready" });
    expect(within(quote).getByText("Wedding invitations A5 × 150")).toBeInTheDocument();
    expect(within(quote).getByText("− Rs. 2,500")).toBeInTheDocument();
    expect(within(quote).getByText("Rs. 400")).toBeInTheDocument();
    expect(within(quote).getByText("Rs. 12,900")).toBeInTheDocument();
    expect(within(quote).getByText(/^Valid until/)).toBeInTheDocument();
    // Decline lives on the quote card; the generic cancel button is not shown as well.
    expect(screen.queryByRole("button", { name: "Cancel order" })).not.toBeInTheDocument();
  });

  it("accepting by bank transfer sends the method and goes to the payment page", async () => {
    actions.acceptQuote.mockResolvedValue({
      ok: true,
      data: { code: "UP-1044", status: "awaiting_payment" },
    });
    renderTracker();
    fireEvent.click(screen.getByRole("button", { name: "Accept quote & pay" }));
    const dialog = screen.getByRole("dialog", { name: "Accept this quote" });
    expect(within(dialog).getByRole("radio", { name: /Cash on delivery/ })).toBeDisabled();
    expect(within(dialog).getByRole("radio", { name: /Bank transfer/ })).toBeChecked();
    fireEvent.click(within(dialog).getByRole("button", { name: "Accept quote" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/order/UP-1044/payment"));
    expect(actions.acceptQuote).toHaveBeenCalledWith({
      code: "UP-1044",
      paymentMethod: "bank_transfer",
    });
  });

  it("offers COD where it is available and shows a refused acceptance in the dialog", async () => {
    actions.acceptQuote.mockResolvedValue({
      ok: false,
      code: "conflict",
      message: "errors.conflict",
    });
    renderTracker({ ...quoteReady, fulfilment: "pickup", codAvailable: true });
    fireEvent.click(screen.getByRole("button", { name: "Accept quote & pay" }));
    const dialog = screen.getByRole("dialog", { name: "Accept this quote" });
    expect(within(dialog).getByRole("radio", { name: /Cash on delivery/ })).toBeChecked();
    fireEvent.click(within(dialog).getByRole("button", { name: "Accept quote" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "This was already submitted or changed. Please refresh and try again.",
    );
    expect(actions.acceptQuote).toHaveBeenCalledWith({ code: "UP-1044", paymentMethod: "cod" });
    expect(push).not.toHaveBeenCalled();
  });

  it("asks for changes with a message", async () => {
    actions.sendOrderMessage.mockResolvedValue({ ok: true, data: { code: "UP-1044", status: "" } });
    renderTracker();
    fireEvent.click(screen.getByRole("button", { name: "Ask for changes" }));
    const dialog = screen.getByRole("dialog", { name: "Ask for changes" });
    const send = within(dialog).getByRole("button", { name: "Send" });
    expect(send).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText("What should we change?"), {
      target: { value: "200 cards please" },
    });
    fireEvent.click(send);
    expect(await screen.findByText("Message sent. We will update your quote.")).toBeInTheDocument();
    expect(actions.sendOrderMessage).toHaveBeenCalledWith({
      code: "UP-1044",
      body: "200 cards please",
    });
  });

  it("declines after confirming", async () => {
    actions.declineQuote.mockResolvedValue({
      ok: true,
      data: { code: "UP-1044", status: "cancelled" },
    });
    renderTracker();
    fireEvent.click(screen.getByRole("button", { name: "Decline quote" }));
    const dialog = screen.getByRole("dialog", { name: "Decline this quote?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Decline quote" }));
    expect(
      await screen.findByText("The quote was declined and the request closed."),
    ).toBeInTheDocument();
    expect(actions.declineQuote).toHaveBeenCalledWith({ code: "UP-1044" });
  });
});
