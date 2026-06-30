---
name: IB chart staircase root cause
description: The pressure-time chart staircase was caused by toFixed() rounding in the frontend pressureData useMemo, not the backend.
---

# IB Chart Staircase — Root Cause

The "Chamber Pressure vs Time" chart showed a visible staircase on the rising edge despite multiple backend fixes (adaptive subsampling, smooth-before-subsample, etc.).

## Root cause

`pressureData` useMemo in `BallisticsPage.tsx` (around line 2683) was doing:

```js
t: +t[i].toFixed(4),   // rounds time to 0.1 ms
p: +p[i].toFixed(3),   // rounds pressure to 0.001 MPa
```

`toFixed(3)` quantises every pressure value to 0.001 MPa precision. When consecutive data points differ by less than 0.0005 MPa they all round to the **same value** — creating flat horizontal segments followed by 0.001 MPa jumps = the staircase.

**Why:** The backend sends smooth float64 values; the `toFixed` call re-introduced quantisation right before the chart, completely masking all backend smoothing work.

## Fix

Pass raw float values — no rounding — to the chart data object:

```js
return Array.from({ length: len }, (_, i) => ({ t: t[i], p: p[i] }));
```

The tooltip formatter already does its own `toFixed` for display, so the chart tooltip is unaffected.

## How to apply

Any time a chart series shows a staircase, check the `useMemo` that builds its data array for `toFixed()` calls that quantise values smaller than the visible step height. Chart data arrays must use raw floats; only format at the tooltip/label layer.
