---
name: Toolbar icon colour
description: The approved visual style for IconToolbar icons after the filled-icon redesign.
---

## Rule
- **File group (New, Open, Save, Print):** PNG images imported via `@assets/`. No CSS filter.
  Natural colours show through — do NOT set any filter or currentColor on these.
- **All other icons (Run, Compare, Export, Lab, Undo, Redo, Help):** Inline SVG with
  explicit fill colours (gradients). Do NOT use `stroke="currentColor"` — they are
  fully self-coloured.
- ToolButton className no longer sets `text-[hsl(213_57%_68%)]` — the `text-*` class
  is removed because icons no longer inherit colour from the button.
  Hover state now only applies background: `hover:bg-[hsl(var(--shell-bg)/0.12)]`.
- Button labels (`<span>`): always `color: "#1e293b"`.
- Toolbar background: `hsl(var(--toolbar-bg, 200 60% 95%))` — unchanged.

## Why
User requested filled, colourful icons matching a reference image set (flat/illustrated
style). PNG assets supplied for the four file-group buttons; filled SVGs designed to
match for all others.

## How to apply
- Adding a new toolbar icon: use a filled SVG with explicit fill colours or a PNG import.
  Do NOT use `stroke="currentColor"` — it will render as transparent/invisible since
  the ToolButton no longer sets a text colour for icons.
- PNG icons: import via `@assets/filename.png`, render as `<img>` sized by `style.width`.
- SVG gradient IDs must be unique per icon to avoid cross-icon gradient bleed in the DOM.
