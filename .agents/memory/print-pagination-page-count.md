---
name: Chromium print/PDF pagination — extra blank pages from ancestor offset
description: Why a "2 logical pages" print layout can render as 4 physical pages in Chromium's print/PDF pipeline, and how to verify + fix it.
---

## The failure mode

A print layout built from N fixed-height "page" divs (e.g. `height: 1123px` for A4,
one `page-break-after: always` each) can render as up to 2N physical pages even
though every page's real content fits comfortably under the height budget. The
symptom is distinctive: each physical "real" page is followed by a near-blank
physical page containing only that logical page's tail content (e.g. just its
footer).

## Root cause (confirmed)

Any padding/margin on an ancestor **before** the first page div — e.g. a
`min-h-screen ... py-8` on-screen wrapper — still occupies flow space in
`@media print` unless explicitly zeroed. That offset shifts every page div's
start position away from the physical page boundary. The forced
`page-break-after` still fires at the *end of the div's own box*, which by
then no longer lines up with the physical A4 boundary — Chromium's natural
overflow pagination already broke mid-box (near the end, e.g. just before the
footer), so the forced break fires *again* right after, consuming a second,
near-empty physical page. Fix: zero out padding/margin/min-height on every
ancestor of the page stack, specifically under `@media print`, so the first
page div starts at flow position exactly 0.

A secondary defensive practice applied alongside (not independently confirmed
as necessary, but cheap and objectively more correct): don't leave the page
divs as direct children of an `display:flex` wrapper — CSS Fragmentation
(`page-break-*`/`break-*`) support for flex/grid item children is historically
unreliable in Chromium. Force the wrapper to `display: block !important` under
`@media print` (on-screen it can stay flex for centering/gap).

## Verification methodology that actually works

- **DOM `scrollHeight` measurement (even under `page.emulateMedia({media:'print'})`) does NOT reliably predict real pagination outcome.** In one debugging session, content measured at 74-77px under a 1123px budget still produced 4 physical pages — the bug was structural (ancestor offset), not a content-size problem at all. Don't trust DOM height alone once you're near a print pass/fail boundary.
- The only authoritative check is generating a **real PDF** (Playwright `page.pdf({ format: 'A4', printBackground: true, margin: {top:0,bottom:0,left:0,right:0} })`) and reading the actual page count (`pdfinfo` or pymupdf `doc.page_count`). Render each page to an image (pymupdf `get_pixmap`) and visually inspect for clipped/missing content before declaring success.
- To find *where* a bad break happens, walk the full ancestor chain of the page element and print each level's `display`, `position`, computed `pageBreakAfter`, and `getBoundingClientRect()` — the misaligned offset (e.g. leftover top padding) is visible immediately as a nonzero `top` on the first page element.
- To get the TRUE unclamped content height of a fixed-height box (bypassing the fact that `scrollHeight` floors at the box's own set height), temporarily override `el.style.height = 'auto'` via `page.$$eval`, read `scrollHeight`, then restore.

**Why this matters:** a pamphlet/report/collateral print layout can look perfect on screen and still export as double the intended page count, silently, with no visual on-screen warning — screen rendering and print pagination are genuinely different code paths in Chromium.

## Dev-preview-domain false positive (confirmed separately)

The Replit dev-preview domain wrapper reserves `body { padding-top: <banner-height>px }`
for its dev banner **independently of the banner element's own `display`**. Hiding the
banner (`#replit-dev-banner { display: none !important }`) does NOT remove this padding —
`getComputedStyle(document.body).paddingTop` stays nonzero even with the banner's own
rect collapsed to 0×0. This silently reproduces the exact "extra blank page" symptom
above (ancestor offset before the page stack) with a magnitude matching the banner's
height, and it reproduces even on content that was previously verified to export
correctly — i.e. it's a pure testing-environment artifact, not a real regression.
Diagnosis: content trimming has zero effect on the overflow amount, and the same
"broken" page count reproduces even after stashing back to a last-known-good commit.
Fix for verification scripts: also force `body { padding-top: 0 !important }` via
`page.addStyleTag` before `page.pdf()`. This does not exist in production/published
apps — only the dev-preview domain's wrapper injects it.
