# BADUMA UI Design System

Status: Stage 01 foundation implemented in `design-tokens.css` and applied progressively. This document describes source tokens and component conventions; actual rendered visual validation is pending browser acceptance.

## Brand foundation
- Primary dark green `--bd-green: #164734`, deep green `#102f25`, warm ivory `#f5f0e6`, black `#111`, controlled yellow `#ffc107`, success `#4caf50`, kraft focus accent `#c29c6c`.
- Original logo and approved food image artwork remain untouched.
- Olive values remain in existing premium/original component styles; no unrelated theme introduced.

## Tokens
- Color: green, deep green, soft green, olive, yellow, success, black, ivory, paper, kraft, text, muted, line, danger.
- Typography: Plus Jakarta Sans / Noto Sans Sinhala / DejaVu Sans fallbacks; body/display stacks; 12/14/16/18px token scale.
- Spacing: `.25rem` base and 8/12/16/20/24/32px steps.
- Radius: 10/16/22px and pill.
- Elevation: soft card, raised control, dialog shadow; kraft focus ring.
- Motion: 140/220ms transitions with shared reduced-motion override.

## Component principles
Cards use quiet elevation and clear borders; primary actions use green, secondary actions use light/transparent fills; pressed feedback is a subtle 1px translation. Controls preserve 44px targets where practical. Avoid using shadow or animation to encode status. Existing class names/handlers remain the integration points.

## Operational hierarchy
POS totals, order numbers, status and high-priority action labels must remain larger than secondary metadata. Customer product names/prices remain visible over imagery. Admin table content remains scrollable inside its existing wrappers. The token layer is deliberately additive; screens keep their existing information architecture and business logic.

## Source-only limitation
No browser is available in this environment, so color contrast ratios, font rasterization, 3D depth, breakpoints, and user task speed are not visually measured. See `UI_TRANSFORMATION_VALIDATION.md` and `MOBILE_EXPERIENCE_PLAN.md`.
