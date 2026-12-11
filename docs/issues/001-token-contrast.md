# 001 – Light-theme token pairs below WCAG AA for small text

- **Status:** Open — resolve in `S2.2` (base UI primitives)
- **Found:** 2026-12-11 during `S0.5` axe audit

| Pair (light) | Ratio | Where it will appear |
| --- | --- | --- |
| `brand` `#9A652F` on `brand-soft` `#F3E7D8` | 4.03:1 | "In progress" status chips, selected chips |
| `on-whatsapp` `#FFFFFF` on `whatsapp` `#128C47` | 4.31:1 | WhatsApp buttons / FAB label |

All other documented pairs pass (≥ 4.5:1), and all dark-theme pairs pass.

**Options:** darken `brand` text use on soft backgrounds (e.g. use `accent` `#7A4B1E` for chip text) and darken `whatsapp` to ~`#0F7A3D`, or use ≥ 18.66px bold (large-text 3:1 rule). Pick one in S2.2, update `globals.css`, `tokens.json`, Plan §4.

Resolved: `success` on `success-soft` (4.27 → 4.62) via ADR-002.
