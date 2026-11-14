# HRMS Font Recommendation Report

**Date:** 2026-11-14
**Scope:** Typography for `frontend` (React + Tailwind), covering English and Khmer text
**Status:** Recommendation — awaiting approval before implementation

---

## Context

The app currently uses **Poppins** as its only font (`frontend/src/styles/base.css`, `html`/`body`). Two gaps make a font decision urgent:

1. **Poppins has no Khmer glyphs.** If the Khmer i18n initiative from the UI report (`docs/ui-improvement-report.md`, item #3) proceeds, all Khmer text will fall back to whatever font each OS happens to provide — visually inconsistent and uncontrolled.
2. **Poppins is a wide, geometric sans.** It suits branding, but in data-dense admin screens (attendance logs, payroll tables, permission matrices) it costs horizontal space and is less legible at small sizes than a text-face font.

---

## Recommendation

### Primary pairing: Inter + Noto Sans Khmer

```
font-family: Inter, "Noto Sans Khmer", -apple-system, "Segoe UI", sans-serif;
```

| Font | Role | Why |
|------|------|-----|
| **Inter** (400/500/600/700) | Latin UI: body, tables, forms, buttons | Neutral, designed for screens, excellent small-size legibility. Narrower than Poppins → more table columns fit. Supports `tabular-nums` for aligned numbers. |
| **Noto Sans Khmer** (400/500/600/700) | All Khmer text | Google's reference Khmer face: clean, consistent stroke weight, free (OFL), on Google Fonts, visually pairs with Inter. |
| **Poppins** (600/700 only) | Headings (h1/h2), login & branding screens | Preserves current visual identity where it has most impact; retired from dense data UI. |
| **tabular-nums** | Money, durations, timestamps, IDs | Inter's tabular figures stop columns of numbers from jittering. Applied via Tailwind's built-in `tabular-nums` utility on numeric cells. |

### System fallback (optional but recommended)

Append `"Khmer OS Siemreap", "Khmer OS"` after Noto Sans Khmer. These ship preinstalled on most Cambodian office Windows machines, so Khmer text still renders acceptably if Google Fonts is blocked or slow (self-hosting, below, largely removes this need).

---

## Alternatives Considered

| Font | Verdict |
|------|---------|
| **Kantumruy** (Google Fonts, OFL) | Good — friendlier, rounded Khmer; better suited to employee-facing self-service screens if a softer tone is wanted. Could replace Noto Sans Khmer for the self-service surface only. |
| **Battambang** | Document font — traditional, serif-ish Khmer. Good for payslips/contracts exports, too heavy for daily UI. |
| **Khmer OS / Khmer OS Siemreap as primary** | Rejected — rendering varies by OS install; no single controlled look. Keep as fallback only. |
| **Roboto / Open Sans for Latin** | Rejected — serviceable but visually generic; Inter is the stronger screen font and pairs better with Noto Sans Khmer. |
| **Keep Poppins everywhere** | Rejected — no Khmer support, and the wrong genre for data-dense admin screens. |

---

## Weights & Performance Budget

Load exactly **4 weights × 2 families = 8 files** as woff2:

- Inter: 400, 500, 600, 700
- Noto Sans Khmer: 400, 500, 600, 700

Rules:
- `font-display: swap` to avoid invisible text.
- **Self-host the files in `frontend/public/fonts`** rather than linking Google Fonts CDN — more reliable for users behind corporate networks and in Cambodia where CDN reachability varies.
- Poppins drops from 4 weights to 2 (600/700), cutting its payload roughly in half.
- Do not load italic styles — Khmer UI text should not need them.

---

## Implementation Plan

1. **Assets:** download woff2 files into `frontend/public/fonts`, declare `@font-face` in `frontend/src/styles/base.css`.
2. **Stack:** update the `html`/`body` font stack in `base.css` to `Inter, "Noto Sans Khmer", ...`.
3. **Headings:** scope Poppins to `h1, h2` (via Tailwind `fontFamily.display` or a base layer rule) and the auth pages.
4. **Numbers:** add `tabular-nums` to numeric cells in `shared/components/ui/DataTable` renderers and the payroll/attendance table columns.
5. **Verification:** run `npm run build` and `npm run lint` in `frontend`, then visually check: login page, attendance log table, payroll table, a modal, and dark mode — font changes shift text widths everywhere, so layouts should be eyeballed after the swap.

## Risk Note

A font swap changes text metrics app-wide (line wraps, truncated labels, table column widths). Safest sequencing: land this **together with** the design-token initiative (#2 in the UI report), when screens are being re-verified anyway. As a standalone one-line change it risks subtle layout regressions that no test will catch.

---

## Decision Summary

| Question | Answer |
|----------|--------|
| Body font | Inter + Noto Sans Khmer |
| Branding/headings | Poppins (600/700 only) |
| Khmer fallback | "Khmer OS Siemreap", "Khmer OS" |
| Numbers | `tabular-nums` on numeric columns |
| Delivery | Self-hosted woff2, 8 files, `font-display: swap` |
| When | Bundled with design-token work, not before |
