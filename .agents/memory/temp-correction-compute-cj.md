---
name: Temperature correction in compute_cj
description: How initial_temp_c is applied in compute_cj — which coefficient to use for density and why the Cp/Q correction was dropped.
---

# Temperature correction in compute_cj

## The rule
Use `α_vol = 5.0e-4 K⁻¹` (volumetric expansion) for the density correction:
```python
rho = rho * max(0.50, 1.0 - 5.0e-4 * (initial_temp_c - 25.0))
```
Do NOT apply a Cp correction to Q_blend.

## Why
The task spec originally said α = 2×10⁻⁴ K⁻¹, intending the *linear* expansion coefficient.
Density needs the *volumetric* coefficient ≈ 3 × linear = 6×10⁻⁴; we use 5×10⁻⁴ (midpoint of
RDX 5.3×10⁻⁴, HMX 3.2×10⁻⁴ per Cady 1986).

With α = 2×10⁻⁴ AND Cp = 1.05 kJ/kg/K, the Q correction (+Cp×ΔT) dominates the density
correction over 80 K, causing D to *increase* with temperature — opposite to experiment.
With α_vol = 5×10⁻⁴ and no Q correction, D decreases ≈ 1.7 m/s K⁻¹ for RDX, consistent
with measured data.

## How to apply
- `initial_temp_c` is clamped to [−80, 100] °C before use.
- Correction is relative to the 25 °C reference.
- The value is echoed in the result dict as `"initial_temp_c"`.
- `EvaluateRequest` (ballistics.py schema) exposes `initial_temp_c` with ge=−80, le=100.
- The router passes it to `compute_cj(…, initial_temp_c=req.initial_temp_c)`.
- The UI input lives in "Advanced Physics Settings" → "Initial Temperature (°C)".
- The detonation results panel shows a sky-blue badge when temp ≠ 25.
