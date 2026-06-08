---
name: Toolbar icon colour
description: The approved colour scheme for the IconToolbar icons, labels, and SVG arrows.
---

## Rule
- PNG icons: **no CSS filter** — they display their natural light-blue colour from the PNG files.
- SVG Undo/Redo arrows (`stroke="currentColor"`): `text-[hsl(213_57%_68%)]` on the button className.
- Button labels (`<span>`): `color: "hsl(213 57% 68%)"`.
- Centre formulation-name span: matches label colour.
- Toolbar background: `hsl(var(--toolbar-bg, 200 60% 95%))` — light sky blue, unchanged.

## Why
User confirmed the light-blue outlined style (no filter, blue labels) as the correct look
after a black-icon attempt (`brightness(0)`) was reverted. The hsl value was chosen to
match the approximate blue seen in the reference screenshot.

## How to apply
Never apply `filter: brightness(0)` or any other color-shift filter to toolbar PNG icons.
Never set labels or button text to black (`#111111`, `text-black`) unless the user explicitly
requests a dark/monochrome icon theme change.
