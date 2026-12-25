# ADR-010: Admin Settings Screens (S11.3, part 1)

- **Status:** Accepted (Step `S11.3`, settings part)
- **Date:** 2026-12-25

## Context
`/admin/settings/{hours,closures,delivery,shop}` (Plan §8.3, §8.4a, §11.2) edit tables that already exist with RLS, an owner-only column guard on `shop_settings` and audit triggers (S1.3, S1.4, S9.1).

## Decision
- **No migration.** Every screen writes with the staff session; RLS, the column guard and the audit trigger do the rest. pgTAP `15_admin_settings` covers the writes per role.
- **Roles (§11.3, §11.3a):** staff see hours, closures and delivery read-only; owner and manager edit them; `/admin/settings/shop` (shop info, reload limits, order periods, bank details) is owner only and a 404 for the others.
- **One form per topic, saved on its own.** Only changed weekdays are sent, so two people editing different days do not overwrite each other. Changing bank details asks for confirmation.
- **Every save calls `updateTag("shop-info")`**, so the public site shows it on the next request.
- **WhatsApp number:** the public buttons used `NEXT_PUBLIC_WHATSAPP_NUMBER` only, so the setting had no effect. `PublicShell` now provides `shop_settings.whatsapp_number` through `WhatsAppNumberProvider`; the env value is the fallback when the setting is empty or cannot be read.
- A delivery area without our own delivery is a courier area: saving it clears COD, the fee and the COD override. An area that orders use cannot be deleted, only hidden.

## Consequences
- **Reload providers** are not editable here: the reload form lists the providers in `services.config`, while `place_reload` checks `shop_settings.reload_providers`. Editing one without the other would offer a network the server refuses.
- **Free delivery text** shows in the cart and checkout only. The home page banner from Plan §8.4a is not built.
