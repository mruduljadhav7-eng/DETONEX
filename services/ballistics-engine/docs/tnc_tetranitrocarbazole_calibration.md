# 1,3,6,8-Tetranitrocarbazole (TNC) calibration note

## Identity and selected data

| Field | Selected value | Basis |
|---|---:|---|
| Canonical name | 1,3,6,8-tetranitrocarbazole | NIST Chemistry WebBook |
| CAS Registry Number | 4543-33-3 | NIST Chemistry WebBook |
| Formula | C12H5N5O8 | NIST Chemistry WebBook |
| Molar mass | 347.1968 g/mol | NIST Chemistry WebBook; 347.21 g/mol is the rounded value in the paper |
| Density | 1.73 g/cm³ at 20 °C | Pycnometry in Šarlauskas et al. |
| XRD density | 1.765 g/cm³ at −100 °C | Šarlauskas et al.; retained as context, not substituted for room-temperature density |
| Oxygen balance | −85.3 % | Computed from the confirmed CHNO formula using Detonex's standard CHNO convention |
| ΔHf°(298 K) | −18.9 kJ/mol | Šarlauskas et al. |
| Melting point | 296 °C | Šarlauskas et al. |

The paper also reports a flash point of 350 °C. Detonex does not presently
have a flash-point field and that value is not used by any calculation, so it
is recorded here rather than added as an unused or ambiguously interpreted
database property.

## Sources

1. NIST Chemistry WebBook, SRD 69, entry for CAS 4543-33-3:
   <https://webbook.nist.gov/cgi/cbook.cgi?ID=C4543333&Mask=0>.
2. J. Šarlauskas *et al.*, “1,3,6,8-Tetranitrocarbazole (TNC): Efficient
   One-Pot Synthesis, X-ray Crystallographic Analysis, and Property
   Evaluation,” *Central European Journal of Energetic Materials* **22**(4),
   470–495 (2025), doi:
   [10.22211/cejem/215879](https://doi.org/10.22211/cejem/215879).

## Deliberately unavailable fields

The reviewed public sources did **not** provide directly measured BAM impact,
BAM friction, ESD, DSC decomposition onset, Arrhenius parameters, heat of
explosion, burn-rate coefficients, a CEA species card, JWL coefficients, or
a validated detonation-performance dataset. These fields remain `null` or
unmapped. In particular, the 296 °C melting point is **not** treated as a
decomposition onset.

## Calculation coverage and interpretation

TNC's pure-material and low-fraction blend detonation paths resolve its
confirmed formula without any missing-formula fallback. The KJ screening inputs
are derived from the published density and ΔHf° plus Detonex's generic BKW
product allocation; results therefore carry
`kamlet_jacobs_bkwn_screening_derived`, not an EXPLO5 or experimental
validation claim.

Thermochemistry falls back to its existing class-level heuristic because no
source-grade CEA card exists. Interior-ballistics calculations can accept the
published density only when the caller explicitly supplies the remaining
screening parameters; no TNC-specific burn-rate or flame-temperature value is
injected. Sensitivity results identify TNC as a role-class fallback, and the
thermal-kinetics module reports no matched parameter set.

All such outputs are screening calculations, not replacements for BAM, DSC,
calorimetry, detonation, or formulation qualification testing.

## Alias policy

`TNC` means only **1,3,6,8-tetranitrocarbazole**. The historical
`trinitrocellulose` and `NC-1345` labels remain mapped to nitrocellulose, and
the unrelated trinitrocresol formula is not an alias of TNC.