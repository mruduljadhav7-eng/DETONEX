"""
Double/triple-base propellant CJ validation against published literature (task #881).

Open literature almost never publishes theoretical-maximum-density (TMD) ideal
CJ detonation parameters for exact classified/MIL-SPEC gun propellant grades
(JA2, M30, ...) -- what IS published is either (a) proprietary/DTIC-restricted,
or (b) measured at realistic granular *loading* density (typically 0.45-0.7
g/cm^3, i.e. 30-45 % of TMD), which is a fundamentally different, non-ideal,
diameter-limited detonation regime than the ideal CJ state `compute_cj`
models at full (TMD) density. This suite is built around the best open,
peer-reviewed anchor found and is explicit about that basis gap rather than
pretending a tight spec-style match exists.

References
----------
[1] Okada K. et al. (2002) "Detonation velocities of single and double base
    propellants", Sci. Tech. Energetic Materials 63(3), AIST/NOF Corp, Japan.
    Pin-contact/steel-tube DV measurements of real commercial single-base
    ("35I") and double-base ("SS") smokeless propellants at granular loading
    densities of 0.48-0.72 g/cm^3, cross-checked with two independent BKW/
    JCZ-family ideal-detonation codes (KHT, CHEETAH). Reports:
      - KHT   density-DV fit:  D = 2052 + 3486*rho   [m/s, rho in g/cm^3], R=0.993
      - CHEETAH density-DV fit: D = 2187 + 3236*rho  [m/s, rho in g/cm^3], R=0.996
      - both fits pool single- and double-base data: "DV is strongly related to
        charge density ... regardless of the type of propellant" -- i.e. at a
        given density, composition only weakly perturbs D for these propellant
        families, which is itself a useful, testable claim.
      - KHT/CHEETAH-calculated DV run +6.4 % to +11.7 % above the *measured*
        (non-ideal, sub-critical) DV at the same loading density -- a known,
        quantified ideal-code-vs-real-marginal-detonation gap.
      - Mader C.L. (1998) "Numerical Modeling of Explosives and Propellants",
        2nd ed., cited therein: computed vs. experimental P/T agree within
        20 % and D within 10 % for this class of experiment.
[2] Koch E.-C. (2021) "Insensitive High Explosives: V. Ballistic Properties
    and Vulnerability of Nitroguanidine Based Propellants", Propellants
    Explos. Pyrotech. 46(2), 174-206. Review abstract: nitroguanidine (NGu)
    "effects a high gas pressure in gun propellants combined with LOW
    EXPLOSION TEMPERATURE" -- i.e. NQ dilution of a NC/NG (double-base) system
    into a triple-base system is expected to lower detonation/explosion
    temperature relative to the straight NC/NG blend, at comparable density.
    This is also a standard, widely-documented reason NQ is added to
    triple-base gun propellants in the first place (reduced flame
    temperature -> reduced barrel erosion and muzzle flash), not a claim
    resting on a single abstract.
[3] Dahiwale S.M., Bhongale C. & Asthana S.N. (2019) "Ballistic Studies on
    Fox-7 Based Triple Base Propellant for High Calibre Gun", Am. J. Ballist.
    (Juniper Publishers) 2(4), Art. 555593. Reports an actual, fully
    percentage-specified triple-base ("Std TBP") composition -- NC 32.3 %,
    NG 24.2 %, nitroguanidine (picrite) 38.6 %, dibutyl phthalate 1.96 %,
    carbamite (diphenylurea) 0.96 %, potassium sulfate 1.93 %, graphite
    0.05 % -- together
    with a constant-volume/isochoric flame temperature T0 = 2934 K computed
    by their in-house THERM thermochemical code (a classical, BLAKE-style
    interior-ballistics code, not a BKW/JCZ dissociation-equilibrium solver).
    This is the most composition- and density-class-matched open-literature
    triple-base reference found; see "What this suite deliberately does NOT
    assert" for why its absolute temperature is used only as context, not a
    pass/fail tolerance.

What this suite validates
--------------------------
1. `compute_cj` converges cleanly (no Gibbs "Partial result" warnings) for
   representative single-, double- and triple-base formulations built from
   this engine's own component library (guards task #880's fix). The
   triple-base fixture is the real Dahiwale et al. [3] "Std TBP" composition
   (renormalized over this engine's registered components; see fixture
   comment for the ~2 % of untracked inert additives that were dropped).
2. D_m_per_s for representative single-/double-base analogs, extrapolated to
   TMD density, falls within a wide (+/-20 %), explicitly-justified band of
   the Okada et al. KHT/CHEETAH density-DV correlation. This is the only
   quantitative literature D check available; the wide tolerance reflects a
   ~2.3x extrapolation beyond the fitted density range (0.48-0.72 -> ~1.6-1.7
   g/cm^3) plus the ideal-vs-non-ideal regime gap documented above.
3. Physical plausibility bounds: propellant D/P/T must sit below top-tier
   military secondary explosives (RDX/HMX/CL-20, already pinned in
   test_cj_accuracy.py) and above simple non-explosive baselines; D must
   increase monotonically with NG content in an NC/NG blend.
4. One directionally-justified, citation-backed ordering check: an NQ-diluted
   triple-base formulation must show lower T_CJ than a comparable straight
   double-base (NC/NG-only) formulation at a similar NC:NG ratio, per Koch
   [2]. No corresponding D or P ordering claim is asserted (see below).

What this suite deliberately does NOT assert
---------------------------------------------
- A tight (<=5-10 %) T_CJ match against a named number, the way
  test_cj_accuracy.py does for RDX/HMX/TNT/PETN/TATB/CL-20. The BKW-based
  calibration this engine's Gibbs solver uses was fitted against six pure
  secondary explosives -- none of which is NC, NG, or NQ. A direct
  comparison was attempted against Dahiwale et al.'s [3] Std TBP: this
  engine returns T_CJ ~4080 K for that exact (renormalized) composition vs.
  their THERM-calculated T0 = 2934 K, a ~39 % gap. That gap is large enough
  that treating it as a validated match (by simply widening the tolerance
  until it passes) would be misleading rather than informative, so no
  pass/fail assertion is pinned to it. The two codes solve different
  equilibrium models (full BKW dissociation equilibrium at TMD vs. a
  classical fixed-species/fixed-reference-energy propellant code) and a
  dedicated NC/NG/NQ calibration pass against real CJ (not closed-bomb)
  reference data is the honest way to close this gap -- tracked as a
  follow-up rather than papered over here.
- Any D or P ordering claim between single-, double- and triple-base
  formulations. NQ dilution measurably lowers T_CJ (per Koch [2] and this
  suite's directional test), but nothing in the literature reviewed for this
  task supports a specific D or P ordering across propellant classes -- NQ's
  poor oxygen balance and lower density relative to NC/NG could push D either
  way depending on the exact blend, so no such assertion is made.
- Exact MIL-SPEC composition percentages for JA2/M30. Their true qualified
  mass fractions are not published in accessible open literature (MIL-P-63515
  gives physical/QA acceptance criteria, not a composition table). The
  single-/double-base formulations below are structurally representative
  (same ingredient roles and realistic mass-fraction ranges cited across
  multiple open ordnance sources) and labelled "analog", not exact
  reproductions; only the triple-base fixture is an exact published
  composition (Dahiwale et al. [3]).

Run:
  cd services/ballistics-engine && python -m pytest tests/test_propellant_cj_accuracy.py -v
"""

from __future__ import annotations

import sys
import os

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import compute_cj


# ---------------------------------------------------------------------------
# Representative formulations
# ---------------------------------------------------------------------------

SINGLE_BASE_ANALOG = [
    # Real single-base propellants (e.g. Okada et al.'s "35I") are ~85-98 %
    # NC plus a nitroaromatic plasticiser (DNT, not in this engine's
    # component library) and ~1-2 % diphenylamine stabiliser. DNT is
    # substituted here by a slightly larger NC fraction; diphenylamine and
    # graphite (glaze) are kept as realistic trace stabiliser/additive roles.
    {"component": "Nitrocellulose (13.15% N)", "role": "high_explosive", "mass_fraction": 0.96},
    {"component": "diphenylamine", "role": "stabiliser", "mass_fraction": 0.02},
    {"component": "graphite", "role": "additive", "mass_fraction": 0.02},
]

DOUBLE_BASE_ANALOG = [
    # Representative NC/NG double-base ratio (cf. Okada et al.'s "SS" grade
    # and classic ballistite-type compositions in the 50-60 % NC / 40-45 % NG
    # range), plus a carbamite (diphenylurea) stabiliser -- the same
    # stabiliser compound already used for the triple-base fixture below.
    {"component": "Nitrocellulose (13.15% N)", "role": "binder", "mass_fraction": 0.52},
    {"component": "Nitroglycerin", "role": "plasticiser", "mass_fraction": 0.43},
    {"component": "Carbamite (diphenylurea)", "role": "stabiliser", "mass_fraction": 0.05},
]

# Dahiwale et al. (2019) [3] "Std TBP" -- an actual published, fully
# percentage-specified triple-base composition (NC/NG/NQ + minor plasticiser/
# stabiliser), not a generic "-type" guess. Their reported mass fractions are
# NC 32.3 %, NG 24.2 %, NQ (picrite) 38.6 %, dibutyl phthalate 1.96 %,
# carbamite (diphenylurea) 0.96 %, potassium sulfate 1.93 %, graphite
# 0.05 %. Potassium sulfate (inert flash suppressant) and graphite (inert
# trace conductive coating, 0.05 %) are not in this engine's component
# library and together make up only ~2 % of the mass, so the remaining ~98 %
# (the five components below, including this engine's own registered
# "Carbamite (diphenylurea)" entry -- the exact compound reported, not a
# substitute) is renormalized to sum to 1.0.
TRIPLE_BASE_DAHIWALE_STD_TBP = [
    {"component": "Nitrocellulose (13.15% N)", "role": "binder", "mass_fraction": 0.3295},
    {"component": "Nitroglycerin", "role": "plasticiser", "mass_fraction": 0.2469},
    {"component": "Nitroguanidine", "role": "filler", "mass_fraction": 0.3938},
    {"component": "Dibutyl phthalate", "role": "plasticiser", "mass_fraction": 0.0200},
    {"component": "Carbamite (diphenylurea)", "role": "stabiliser", "mass_fraction": 0.0098},
]


def _run(blend):
    r = compute_cj(blend)
    assert r is not None, f"compute_cj returned None for {blend}"
    return r


# ---------------------------------------------------------------------------
# 1. Convergence regression guard (task #880 class of failure)
# ---------------------------------------------------------------------------

class TestPropellantGibbsConvergence:
    """No formulation here should reproduce the pre-#880 'Partial result'
    (Gibbs solver divergence -> null t_cj_k/entropy + warning) failure mode.
    """

    @pytest.mark.parametrize(
        "name,blend",
        [
            ("single-base analog", SINGLE_BASE_ANALOG),
            ("double-base analog", DOUBLE_BASE_ANALOG),
            ("triple-base (Dahiwale Std TBP)", TRIPLE_BASE_DAHIWALE_STD_TBP),
        ],
    )
    def test_converges_without_warnings(self, name, blend):
        r = _run(blend)
        assert r.get("gibbs_solver_converged") is True, (
            f"{name}: Gibbs solver did not converge (partial result regression)"
        )
        assert not r.get("detonation_warnings"), (
            f"{name}: unexpected detonation_warnings: {r.get('detonation_warnings')}"
        )
        assert r.get("t_cj_k") is not None, f"{name}: t_cj_k is null"
        assert r.get("D_m_per_s") is not None, f"{name}: D_m_per_s is null"


# ---------------------------------------------------------------------------
# 2. Quantitative D check vs Okada et al. (2002) density-DV correlation
# ---------------------------------------------------------------------------

class TestPropellantDensityVelocityCorrelation:
    """
    Okada et al. [1] fit a single, propellant-type-independent linear
    density-DV relationship from two independent ideal-detonation codes:

        KHT:      D = 2052 + 3486 * rho   (m/s, rho in g/cm^3), R = 0.993
        CHEETAH:  D = 2187 + 3236 * rho   (m/s, rho in g/cm^3), R = 0.996

    fitted over their tested loading-density range (~0.48-0.72 g/cm^3). This
    test extrapolates the AVERAGE of the two fits to each analog's actual TMD
    density and checks compute_cj's D against it with a wide, documented
    tolerance:
      - the extrapolation runs to ~1.6-1.7 g/cm^3, i.e. ~2.3x beyond the
        fitted range -- a real code (KHT/CHEETAH) evaluated at TMD might not
        sit exactly on its own low-density linear fit;
      - compute_cj values ideal CJ detonation of a homogeneous blend at TMD,
        while the fit is anchored to real granular multi-component
        propellant grains -- a genuine, acknowledged regime difference.
    The tolerance is therefore set at +/-20 %, not the +/-3 % used for pure
    HE in test_cj_accuracy.py.
    """

    _KHT_A, _KHT_B = 2052.0, 3486.0
    _CHEETAH_A, _CHEETAH_B = 2187.0, 3236.0

    def _okada_extrapolated_D(self, rho_g_cm3: float) -> float:
        d_kht = self._KHT_A + self._KHT_B * rho_g_cm3
        d_cheetah = self._CHEETAH_A + self._CHEETAH_B * rho_g_cm3
        return (d_kht + d_cheetah) / 2.0

    @pytest.mark.parametrize(
        "name,blend",
        [
            ("single-base analog", SINGLE_BASE_ANALOG),
            ("double-base analog", DOUBLE_BASE_ANALOG),
        ],
    )
    def test_D_within_20pct_of_okada_density_extrapolation(self, name, blend):
        r = _run(blend)
        rho = float(r["rho_charge_g_cm3"])
        d_model = float(r["D_m_per_s"])
        d_ref = self._okada_extrapolated_D(rho)
        err_pct = abs(d_model - d_ref) / d_ref * 100
        assert err_pct <= 20.0, (
            f"{name}: D = {d_model:.0f} m/s at rho={rho:.3f} g/cm^3 vs Okada "
            f"KHT/CHEETAH-average extrapolation {d_ref:.0f} m/s "
            f"(error {err_pct:.1f} % > +/-20 %)"
        )


# ---------------------------------------------------------------------------
# 3. Physical plausibility bounds and internal ordering
# ---------------------------------------------------------------------------

class TestPropellantPhysicalPlausibility:
    """
    Double/triple-base gun propellants are real, if lower-order, secondary
    explosives -- their ideal TMD CJ parameters should sit in a physically
    sane envelope: comfortably below top-tier military HE (RDX D=8750 m/s,
    HMX D=9110 m/s, CL-20 D=9770 m/s per test_cj_accuracy.py's EXPLO5 V6
    references) and comfortably above non-detonable/marginal materials.
    """

    @pytest.mark.parametrize(
        "name,blend",
        [
            ("single-base analog", SINGLE_BASE_ANALOG),
            ("double-base analog", DOUBLE_BASE_ANALOG),
            ("triple-base (Dahiwale Std TBP)", TRIPLE_BASE_DAHIWALE_STD_TBP),
        ],
    )
    def test_D_and_P_in_propellant_envelope(self, name, blend):
        r = _run(blend)
        d = float(r["D_m_per_s"])
        p = float(r["P_GPa"])
        assert 5500.0 <= d <= 8500.0, f"{name}: D = {d:.0f} m/s outside [5500, 8500] envelope"
        assert 12.0 <= p <= 30.0, f"{name}: P = {p:.2f} GPa outside [12, 30] envelope"
        assert d < 8750.0, f"{name}: D = {d:.0f} m/s should stay below RDX's 8750 m/s"

    @pytest.mark.parametrize(
        "name,blend",
        [
            ("single-base analog", SINGLE_BASE_ANALOG),
            ("double-base analog", DOUBLE_BASE_ANALOG),
            ("triple-base (Dahiwale Std TBP)", TRIPLE_BASE_DAHIWALE_STD_TBP),
        ],
    )
    def test_t_cj_in_wide_plausibility_bounds(self, name, blend):
        # Wide band only (see module docstring: no dedicated NC/NG/NQ BKW
        # calibration exists yet, so this is a sanity floor/ceiling, not a
        # tight spec check). A direct numeric comparison of the triple-base
        # fixture against Dahiwale et al.'s published T0 was attempted and
        # is discussed in the module docstring, but is deliberately not
        # pinned as a pass/fail assertion here (see "does NOT assert").
        r = _run(blend)
        t = float(r["t_cj_k"])
        assert 2500.0 <= t <= 5500.0, f"{name}: T_CJ = {t:.0f} K outside [2500, 5500] K plausibility band"

    def test_D_increases_monotonically_with_NG_fraction(self):
        """Within an NC/NG blend family, D should increase monotonically with
        NG mass fraction (NG is denser and more energetic than NC)."""
        ng_fractions = [0.10, 0.30, 0.45, 0.60, 0.90]
        d_values = []
        for f in ng_fractions:
            blend = [
                {"component": "Nitrocellulose (13.15% N)", "role": "binder", "mass_fraction": 1 - f},
                {"component": "Nitroglycerin", "role": "plasticiser", "mass_fraction": f},
            ]
            d_values.append(float(_run(blend)["D_m_per_s"]))
        assert d_values == sorted(d_values), (
            f"D not monotonically increasing with NG fraction: {list(zip(ng_fractions, d_values))}"
        )

    def test_triple_base_t_cj_below_double_base_t_cj(self):
        """Koch [2]: nitroguanidine dilution of a NC/NG system lowers
        explosion/detonation temperature relative to a straight NC/NG
        (double-base) system. Compare the triple-base fixture against an
        NC/NG-only blend at the same NC:NG *ratio* (32.3:24.2, rescaled to
        100 %) so only the NQ dilution effect is isolated, not a change in
        NC:NG balance."""
        nc_ng_ratio_double_base = [
            {"component": "Nitrocellulose (13.15% N)", "role": "binder", "mass_fraction": 32.3 / 56.5},
            {"component": "Nitroglycerin", "role": "plasticiser", "mass_fraction": 24.2 / 56.5},
        ]
        t_double = float(_run(nc_ng_ratio_double_base)["t_cj_k"])
        t_triple = float(_run(TRIPLE_BASE_DAHIWALE_STD_TBP)["t_cj_k"])
        assert t_triple < t_double, (
            f"Expected NQ-diluted triple-base T_CJ ({t_triple:.0f} K) below "
            f"straight NC/NG double-base T_CJ ({t_double:.0f} K) per Koch (2021)"
        )
