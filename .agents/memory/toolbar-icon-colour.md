---
name: Toolbar icon colour
description: The approved colour scheme for the IconToolbar icons, labels, and SVG arrows.
---

## Rule
- All inline SVG icons: `stroke="currentColor"` — colour is inherited from the button's CSS `color`.
- ToolButton className: `text-[hsl(213_57%_68%)] hover:text-[#1e293b]`
  - Default (rest): faint light-blue `hsl(213 57% 68%)` — drives `currentColor` for SVG strokes
  - Hover: dark slate `#1e293b` — SVG strokes darken on mouse-over
- Button labels (`<span>`): always `color: "#1e293b"` — dark in both rest and hover states
- Centre formulation-name span: `color: "#1e293b"`.
- Toolbar background: `hsl(var(--toolbar-bg, 200 60% 95%))` — light sky blue, unchanged.

## Why
User confirmed: icons should be faint blue at rest, turn dark blue on hover, and labels
should stay dark (#1e293b) in both states.

## How to apply
- Icon colour at rest: `hsl(213 57% 68%)` via button `text-*` class
- Icon colour on hover: `#1e293b` via `hover:text-[#1e293b]`
- Labels: always `#1e293b` (explicit inline style, not driven by `currentColor`)
