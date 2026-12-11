---
name: figma-screen-build
description: >-
  Build or verify a Unique Printers UI screen or shared component from
  docs/figma/*.png exports and Section 4 design tokens. Use when implementing
  any public or admin route, component, or dark-mode pass.
---

# Build Screen from Figma & Design Tokens

## 1. Inspect Design & Spec
1. Locate the screen's PNG export in `docs/figma/` (see `docs/PROJECT_TRACKER.md` §4 for the full 27-file inventory) and view it directly.
2. Remember:
   - Older Figma dark frames (`Home – Dark`, `Invitations – Dark`, `Shop – Dark`, `Checkout – Dark`, `Track – Dark`) are outdated; **derive dark mode from the Section 4 CSS token table**, not those frames.
   - Undesigned screens (`/cart`, `/offers`, `/contact`, `/faq`, `/about`, legal pages, `/admin/*`) must reuse shared tokens and components from the nearest designed pattern (`Components.png`) and follow Section 10 / Section 11.1 layout rules.

## 2. Implementation Rules
1. **Zero hex colours**: Use Tailwind token utilities mapped in `src/app/globals.css` (`bg-page`, `bg-surface`, `bg-surface-alt`, `text-primary`, `text-secondary`, `brand`, `brand-soft`, `accent`, `success`, `danger`, `warning`, `whatsapp`, `offer-bg`).
2. **Zero hard-coded copy**: Put every visible label, placeholder, error, and status text in `src/messages/en.json`.
3. **Reuse `src/components/shared/`**: Use `TopBar`, `BottomNav`, `ShopStatus`, `OfferBar`, `ServiceTile`, `OfferCard`, `ProductCard`, `GalleryCard`, `Chip`, `Input`, and button variants before creating new components.
4. **Mobile-first (`360px–430px`) → Desktop (`md` / `lg`)**:
   - Minimum `44x44px` tap targets; `touch-action: manipulation`; no horizontal overflow.
   - Admin views must use `ResponsiveList` (cards on mobile `< md`, TanStack Table on `>= md`).
5. **Required states**: Implement loading (`loading.tsx` / skeletons matching final height), empty state (with clear next action), and accessible error state (`danger` token + icon + `aria-describedby`).
6. **Hard constraints**: WhatsApp links/FAB are for questions only; Past Papers never show download links.

## 3. Visual & A11y Verification
1. Verify at `390x844` (mobile) and `1440x900` (desktop) in both light and dark modes.
2. Run Playwright + `@axe-core/playwright` with zero console errors or WCAG AA violations.
3. If Figma and the Architecture Plan differ, check/update `docs/PROJECT_TRACKER.md` §3 (`D1`–`D10`).
