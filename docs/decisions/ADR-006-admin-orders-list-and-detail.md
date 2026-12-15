# ADR-006: Admin Orders List, Order Page and Print View

- **Status:** Accepted (Step `S10.2`)
- **Date:** 2026-12-15

## Context
Plan §11 asks for an orders list that is a card list on phones and a table on desktops, with filters in the URL, saved filters and a column chooser, plus an order page with only the valid next steps, fees, slip review, messages, internal notes, files and quick contact buttons, and a printable packing slip with a courier label (§11.5). S10.1 added the staff RPCs that do the work. There are no Figma frames for admin screens.

## Decision
- **Filters live in the URL** (`features/admin/orders/filters.ts`, pure and unit-tested): `q`, `status`, `kind` (comma lists), `fulfilment`, `payment`, `placed` (`today`/`7d`/`30d`, Colombo days), `sort`, `limit`. The dashboard counters and the global search already link here. `q` is read as an order code (`UP-…`), a phone (normalised to E.164) or a name (`ilike`, PostgREST wildcards stripped). Paging is "Show more" (`limit` + 25, up to 500), so a filtered URL is shareable and works without JS.
- **Presets and saved views:** six built-in presets match the dashboard wording. Saved views are kept in `localStorage` on that device (`up-admin-orders-views`), not in the database: they are a personal shortcut, need no migration or RLS, and the URL is the real state. The column choice is stored the same way (`up-admin-orders-columns`), read through `useSyncExternalStore` so server and client render the same first frame.
- **`ResponsiveList`** (`components/admin/responsive-list.tsx`) is generic for later admin lists: cards below 768 px, a TanStack Table v9 table above with a `<details>` column chooser. Fixed columns (code, status) cannot be hidden. The filter sheet opens from the bottom on phones and from the right on wider screens.
- **Swipe** on a card (touch only, ≥ 96 px to the left) runs the **forward** next step only. Cancel and decline always need a dialog and a reason, so they are never on a swipe.
- **Valid next steps** come from `order_transitions` (read once per request) through `next-actions.ts`: forward steps, dispatch, cancel and decline, filtered by `allowed_roles`. Some moves are left to their own flow and never offered as plain buttons: `quote_ready` (send a quote, S10.3), `payment_review` (the customer uploads a slip), `expired` (the sweep), `quote_accepted` (the customer chooses). While a slip is under review only the payment card acts. The database checks again (`set_order_status`), so a stale page gets a "changed meanwhile" error and refreshes.
- **Order page:** one column on phones with collapsible sections and the primary step in a bar pinned above the tab bar; two columns from `lg` with the actions card, payment and customer on the right. Signed URLs (10 minutes) are made on the server for files in the private `orders` bucket; storage paths never reach the browser.
- **Internal notes and staff names (migration `20261215110000`):** a new append-only `order_notes` table (staff read and insert as themselves, audited) keeps staff-only notes apart from `order_messages`, which the customer sees. `staff_directory()` returns only `id, name` of staff to staff callers, because staff may read only their own `staff_profiles` row and the timeline needs names. Former staff show as "Former staff".
- **Print view** (`/admin/orders/[id]/print`): A5 page (`@page { size: A5 }`), a packing slip and, on its own page, a courier label with a QR code that opens the order in the admin panel. The admin shell has `print:hidden` on its chrome. The QR code is drawn as one SVG path on the server from `qrcode`'s module matrix: no client JS, no HTML strings, black on white so it scans whatever the theme.
- **New dependency:** `qrcode` (+ `@types/qrcode`, dev) for the label's QR code. It is small, has no runtime dependencies in the path we use (`QRCode.create`) and runs on the server only.
- **Toast contrast:** success toasts now use `text-primary` on `success-soft`; `success` on `success-soft` measured 4.49:1 at the toast's 13 px (axe on the order page).

## Consequences
- S10.3 reuses `ResponsiveList`, `OrderFiltersBar` patterns, `useOrderAction` and the dialogs for the quote and slip queues. Quote pricing (send/revise) is not on the order page yet; the page shows a hint to use the quote queue.
- Deferred from the step text: bulk selection and a row side drawer (the row opens the full order page instead), and saved views shared across devices.
- The e2e spec creates its orders with the service role and moves them with `transition_order`, then the UI uses the real RPCs. It cancels anything still open in `afterAll`.
