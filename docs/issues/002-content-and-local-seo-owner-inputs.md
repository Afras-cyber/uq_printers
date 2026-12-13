# 002 – Content pages and local SEO need owner inputs before launch

- **Status:** Open (blocks go-live checklist, not development)
- **Found:** 2026-12-13 during `S4.3`

`S4.3` shipped `/privacy`, `/terms`, `/refunds`, `/delivery`, `/about`, `/faq`, `/contact`, `/offers` and the
`Store` / `Product` / `BreadcrumbList` / `FAQPage` JSON-LD. A few things can only come from the owner.

| Item                                         | Current state                                                                        | Needed                                                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Legal text (privacy, terms, refunds)         | Draft written from Plan §7 (PDPA No. 9 of 2022) and §8; pages show a "draft" notice  | Owner review, then a lawyer's review (Plan §7 "Privacy"). Remove `content.draftNote` when approved                     |
| Refund window                                | Refunds page says faults must be reported "within 7 days" (not a DB setting)         | Owner confirms the number                                                                                              |
| Shop coordinates / Google place              | Not stored; the contact map and "Get directions" search by `shop_settings.address`   | Exact address or lat/lng (or a Google Maps place link). Then add `geo` to `localBusinessJsonLd` and use it for the map |
| `sameAs` (Facebook, Google Business Profile) | Omitted from `Store` JSON-LD                                                         | Profile URLs, ideally as `shop_settings` columns so staff can edit them                                                |
| `priceRange`                                 | Omitted                                                                              | Owner's preferred range text, e.g. "Rs. 50 – Rs. 5,000"                                                                |
| Seed `shop_settings`                         | Placeholder phone `+94770000000`, address "Avissawella, Western Province, Sri Lanka" | Real NAP, identical to the Google Business Profile (Plan §13 Local SEO)                                                |

Numbers that the database enforces (quote validity, unpaid-order expiry, data retention, courier fee hint and
weekly closed days) are **not** in the copy: `getPolicyValues()` reads them from `shop_settings` and
`opening_hours`, so editing settings updates the FAQ and policy pages.

When the CSP lands (P12, Plan §7), allow `frame-src https://maps.google.com https://www.google.com` for the
click-to-load contact map.
