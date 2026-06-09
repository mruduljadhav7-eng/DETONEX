---
name: Toolbar icon colour
description: The approved colour scheme for the IconToolbar icons, labels, and SVG arrows.
---

## Rule
- All inline SVG icons: `stroke="currentColor"` — colour is inherited from the button's CSS `color`.
- ToolButton className: `text-[#1e293b]` (dark slate-800) — drives `currentColor` for all SVG strokes.
- Button labels (`<span>`): `color: "#1e293b"`.
- Centre formulation-name span: `color: "#1e293b"`.
- Toolbar background: `hsl(var(--toolbar-bg, 200 60% 95%))` — light sky blue, unchanged.

## Why
User explicitly requested dark icon outlines and black/dark labels so they are visible
against the light-blue toolbar background. Previous light-blue style (`hsl(213 57% 68%)`)
was reverted to this dark scheme per user request.

## How to apply
Use `#1e293b` (Tailwind slate-800) for all icon and label colours in IconToolbar.
Never revert to `hsl(213 57% 68%)` or any light-blue tint unless the user explicitly
requests it again.
