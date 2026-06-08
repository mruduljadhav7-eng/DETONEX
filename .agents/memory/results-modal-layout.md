---
name: Results modal layout
description: Two-column layout decision for the Ballistics Designer Results modal (sidebar nav + right scrollable content).
---

## Rule
The Results modal uses a two-column layout:
- Left sidebar: `w-56 border-r` with vertical `<nav>` tab buttons + candidate A/B/C quick-select
- Right panel: `flex-1 overflow-y-auto px-6 py-5` — fills remaining width, **no max-width constraint**
- The overall body wrapper is `flex flex-1 min-h-0 overflow-hidden`

## Why
User wanted the full-screen modal to fill edge-to-edge with no dead whitespace on the sides, while keeping charts/grids at a natural width rather than stretched across the full viewport.

## How to apply
- Never add `max-w-*` or `mx-auto` to the right-panel content wrapper.
- CandidatePicker (inline) was removed from rocket/ib/detonation/stability/sensitivity tabs — the sidebar owns candidate switching. Do not re-add it inside tab content.
- `scrollRef` attaches to the right panel div; `switchTab()` scrolls that panel to top on tab change.
- Sidebar tooltip for unavailable tabs uses `left-full top-1/2 -translate-y-1/2` (opens rightward, not upward like the old horizontal bar).
