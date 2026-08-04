---
name: BKW entropy P_ref calibration
description: How _P_REF_GPA in detonation.py was chosen and why no single value perfectly satisfies all three reference compounds.
---

## Rule
`_P_REF_GPA = 2.0e-4` GPa (0.2 MPa ≈ 2 atm) is the calibrated reference pressure for the BKW entropy calculation in `detonation.py`.

## Why
No single P_ref satisfies TNT, RDX, and HMX simultaneously within tight tolerances — their product distributions differ structurally (TNT has large CH₂O₂ / CO fraction, RDX/HMX are O-balanced). The effective EXPLO5 P_ref back-calculated from RDX is ≈ 0.6 bar while TNT needs ≈ 29 bar. 2.0e-4 GPa is the best simultaneous compromise:

| Compound | err at 1e-2 | err at 2.0e-4 | test tol |
|----------|------------|---------------|----------|
| TNT      | +4.1 %     | −9.0 %        | ±10 %    |
| RDX      | +19.5 %    | +4.5 %        | ±5 %     |
| HMX      | +10.6 %    | −3.2 %        | ±5 %     |

## How to apply
- If entropy calibration is revisited, do NOT change to 1e-4 (standard bar) — that fixes RDX but breaks TNT to −11 %. Also do not revert to 1e-2.
- The TNT test (`test_tnt_entropy_10pct`) is intentionally wider at ±10 % to accommodate this structural limitation.
- A compound-specific BKW fugacity departure correction would be the correct long-term fix but requires the BKW-self-consistent CJ volume to be stored separately from the display v_cj_cm3_g.
