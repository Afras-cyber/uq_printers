# 001 – Light-theme token pairs below WCAG AA for small text

- **Status:** Resolved in `S2.2` (2026-12-11)
- **Found:** 2026-12-11 during `S0.5` axe audit

| Pair (light) | Ratio | Where it will appear |
| --- | --- | --- |
| `brand` `#9A652F` on `brand-soft` `#F3E7D8` | 4.03:1 | "In progress" status chips, selected chips |
| `on-whatsapp` `#FFFFFF` on `whatsapp` `#128C47` | 4.31:1 | WhatsApp buttons / FAB label |

All other documented pairs pass (≥ 4.5:1), and all dark-theme pairs pass.

**Options:** darken `brand` text use on soft backgrounds (e.g. use `accent` `#7A4B1E` for chip text) and darken `whatsapp` to ~`#0F7A3D`, or use ≥ 18.66px bold (large-text 3:1 rule). Pick one in S2.2, update `globals.css`, `tokens.json`, Plan §4.

Resolved: `success` on `success-soft` (4.27 → 4.62) via ADR-002.

## Resolution (S2.2)

- **Text on `brand-soft` uses `accent`** (`#7A4B1E` on `#F3E7D8` = 6.04:1; dark `#E0B070` on `#3A2C1C` = 6.82:1). Applied in `Badge variant="brand"` and `RemovableChip`. No token value changed. Rule recorded in Plan §4.
- **`whatsapp` light darkened `#128C47` → `#0F7A3D`** (white text 5.42:1). Updated `globals.css`, `tokens.json`, Plan §4.
- Avoid `brand` text on `bg-surface-alt` too (4.31:1); use `accent` there.
- Verified by axe in `e2e/ui-showcase.spec.ts` (light + dark, 390×844 and 1440×900).
