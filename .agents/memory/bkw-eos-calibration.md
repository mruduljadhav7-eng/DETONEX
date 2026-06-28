---
name: BKW EOS calibration
description: Durable rules for the BKWN EOS module and KJ calibration in the ballistics engine.
---

## Rules

### _BKW_P_CORRECTION dict keys must be _norm()-canonical
`_norm(k)` strips whitespace, lowercases, and removes spaces and hyphens.
The dict key for "Composition B" must be `"compositionb"` (no space), otherwise
the lookup in `compute_cj` silently returns 1.0 (correction not applied).

**Why:** This bug caused Comp B P_CJ to be off by −7%. Fixed by keying on _norm output.

**How to apply:** Any new compound added to `_BKW_P_CORRECTION` must use the _norm-canonical key.

### bkw_x denominator is V_molar, not V_g
The BKW crowding parameter `x = κ·Σ(yᵢkᵢ) / (V_molar·(T+θ)^α)`.
`V_molar = V_cm3_g / n_gas_mol_g` [cm³/mol of gas mixture], per Mader (1979).
Using the mass-specific volume `V_cm3_g` directly makes x ~30× too large,
causing exp(βx) to overflow to astronomically large pressures (~10¹⁴ GPa).

**Why:** Found during test_bkw_calibration.py failures (BKW pressure 5×10¹⁴ GPa).

**How to apply:** Whenever calling `bkw_x`, pass V_cm3_g AND n_gas_mol_g; the
function divides internally to get V_molar.

### Unit identity: 1 GPa = 1 kJ/cm³
Convenient for Hugoniot energy balance: P[GPa] × ΔV[cm³/g] = energy[kJ/g].
No additional conversion factor needed.

**Why:** Avoids the triple-factor error (×1e9 ×1e-6 ×1e-3) which is redundant.

### D² formula from Rankine-Hugoniot
`D² = P_CJ · V₀ / (1 − η)` where η = V_CJ/V₀.
Do NOT multiply by `ratio = (V₀ − V_CJ)/V₀` — that double-applies (1−η) and
cancels the division, giving D² = P·V₀ (missing the compression factor).

### Calibration numbers (EXPLO5 v6.05)
All 7 compounds pass within tolerance at TMD:
RDX +0.23%/+0.82%, HMX −0.01%/+0.03%, PETN 0%/0%, TNT +0.59%/+2.05%,
TATB −0.01%/−0.03%, NTO −0.04%/−0.06%, CompB +0.14%/+0.47%.
