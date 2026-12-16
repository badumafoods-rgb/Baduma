# BADUMA Mobile Experience Plan

## Implemented source-level refinements
- Shared tokens and focus/reduced-motion foundations in `design-tokens.css`, included by all three HTML entrypoints.
- Customer uses existing fixed bottom navigation and account drawer; drawer now supports Escape and contained keyboard focus, then restores focus to its trigger.
- Customer dine-in chooser uses responsive radio table tiles based only on existing active table records; no occupancy is invented.
- Customer forms/cards retain current workflow; image presentation remains lazy for non-hero images and cart persists/reprices safely.
- Admin navigation uses prior accessible collapsible menu; order cards retain controls with larger action targets.
- POS adapts from two-pane tablet/desktop to a one-column mobile workflow with 2-column product cards, full-width order/payment and 44px+ controls.
- Safe-area insets and existing PWA/manifest assets remain intact. No native app or new platform framework.

## Source targets (not visually verified)
Layouts are authored with breakpoints intended to cover 360, 390, 768, 1024 and 1440 CSS pixels. This is a CSS/source intention only, not confirmation at those viewports. Browser environment has no verified runner; see `UI_TRANSFORMATION_VALIDATION.md`.

## Required later browser checks
At 360×740, 390×844, 768×1024, 1024×768 landscape and 1440×900: check no horizontal overflow, menu/drawer focus, product card tap spacing, cart and checkout, active-table selection, POS catalog/order panel reachability, denomination/keypad ergonomics, order status cards, safe-area bottom-nav overlap and print preview. Run with screen reader and keyboard at minimum for dialogs and menu controls. Use isolated backend fixture accounts only.
