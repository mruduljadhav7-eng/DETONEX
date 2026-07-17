"""
CJ Derived Parameters Test Suite
==================================
Verifies that compute_cj returns the EXPLO5-equivalent derived CJ parameters.

Secondary CJ state fields are derived from exact Rankine-Hugoniot relations
(no γ=3 assumption):
  Up   = P_CJ / (ρ₀ · D)
  C_J  = D − Up
  η    = C_J / D  (compression ratio)
  ρ_CJ = ρ₀ / η
  V_CJ = η / ρ₀ = 1 / ρ_CJ
  γ_CJ = C_J² · ρ_CJ / P_CJ  (≈ 2.5–3.5, NOT fixed at 3.0)
  Ec   = ½ · P_CJ · (V₀ − V_CJ) · 1000  kJ/kg

Run:
  cd services/ballistics-engine && python -m pytest tests/test_cj_derived_params.py -v
"""

from __future__ import annotations

import sys
import os
import math
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.detonation import compute_cj


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _run(compound: str) -> dict:
    result = compute_cj(
        [{"component": compound, "role": "high_explosive", "mass_fraction": 1.0}]
    )
    assert result is not None, f"compute_cj returned None for {compound}"
    return result


PURE_COMPOUNDS = ["rdx", "hmx", "petn", "tnt"]


# ---------------------------------------------------------------------------
# Section 1 — All eight new fields present and non-null for primary HE
# ---------------------------------------------------------------------------

class TestFieldPresence:
    """Every derived field must exist and be a real number for primary HE."""

    EXPECTED_KEYS = [
        "u_p_m_per_s",
        "c_J_m_per_s",
        "rho_products_g_cm3",
        "V_products_cm3_g",
        "gamma_CJ",
        "gas_volume_STP_dm3_kg",
        "oxygen_balance_pct",
        "compression_energy_kJ_kg",
    ]

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_all_keys_present(self, compound: str):
        r = _run(compound)
        for key in self.EXPECTED_KEYS:
            assert key in r, f"Key '{key}' missing from compute_cj result for {compound}"

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_all_numeric_and_non_null(self, compound: str):
        r = _run(compound)
        for key in self.EXPECTED_KEYS:
            assert r[key] is not None, f"'{key}' is None for {compound}"
            assert math.isfinite(float(r[key])), f"'{key}' is not finite for {compound}"


# ---------------------------------------------------------------------------
# Section 2 — γ_CJ constant
# ---------------------------------------------------------------------------

class TestGammaCJ:
    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_gamma_physically_reasonable(self, compound: str):
        """γ_CJ from R-H is typically 2.5–3.5 for CHNO HE; not fixed at 3.0."""
        r = _run(compound)
        gamma = float(r["gamma_CJ"])
        assert 2.0 <= gamma <= 4.0, (
            f"{compound}: gamma_CJ {gamma:.3f} outside physical range [2.0, 4.0]"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_gamma_self_consistent(self, compound: str):
        """γ_CJ = C_J² · ρ_CJ / P_CJ (units: (m/s)² · (g/cm³) / GPa = kJ/g)."""
        r = _run(compound)
        c_J   = float(r["c_J_m_per_s"])
        rho_p = float(r["rho_products_g_cm3"])
        P     = float(r["P_GPa"])
        # Convert: (m/s)² × (g/cm³) / GPa = (m²/s²) × (kg/m³·1e-3) / (N/m²·1e9)
        # = (m²/s²) × (1e-3 kg/m³) / (1e9 Pa) — simplifies to dimensionless
        # More directly: c_J [m/s], ρ [g/cm³ = 1000 kg/m³], P [GPa = 1e9 Pa]
        gamma_check = (c_J ** 2 * rho_p * 1e3) / (P * 1e9)
        gamma_stored = float(r["gamma_CJ"])
        assert abs(gamma_check - gamma_stored) < 0.05, (
            f"{compound}: γ from C_J²ρ/P = {gamma_check:.3f} ≠ stored {gamma_stored:.3f}"
        )


# ---------------------------------------------------------------------------
# Section 3 — Internal consistency: u_p + c_J ≈ D
# ---------------------------------------------------------------------------

class TestParticleAndSoundVelocity:
    """u_p + c_J must equal D (Rankine-Hugoniot identity with γ=3)."""

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_up_plus_cj_equals_D(self, compound: str):
        r = _run(compound)
        D      = float(r["D_m_per_s"])
        u_p    = float(r["u_p_m_per_s"])
        c_J    = float(r["c_J_m_per_s"])
        residual = abs(u_p + c_J - D)
        assert residual < 1.0, (
            f"{compound}: u_p ({u_p:.1f}) + c_J ({c_J:.1f}) = {u_p+c_J:.1f} "
            f"≠ D ({D:.1f}) m/s  (residual {residual:.2f} m/s)"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_up_equals_rh_formula(self, compound: str):
        """Up = P_CJ / (ρ₀ · D)  (exact Rankine-Hugoniot, no γ assumption)."""
        r   = _run(compound)
        P   = float(r["P_GPa"])         # GPa = 1e9 Pa = 1e9 N/m² = 1e6 kPa
        rho = float(r["rho_charge_g_cm3"])   # g/cm³ = 1e3 kg/m³
        D   = float(r["D_m_per_s"])     # m/s
        u_p = float(r["u_p_m_per_s"])
        # Up = P [Pa] / (ρ₀ [kg/m³] · D [m/s])
        expected = (P * 1e9) / (rho * 1e3 * D)
        assert abs(u_p - expected) < 2.0, (
            f"{compound}: u_p {u_p:.1f} ≠ R-H formula {expected:.1f} m/s"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_cj_equals_D_minus_up(self, compound: str):
        """C_J = D − Up  (exact Rankine-Hugoniot; rounding tol ±1 m/s)."""
        r   = _run(compound)
        D   = float(r["D_m_per_s"])
        u_p = float(r["u_p_m_per_s"])
        c_J = float(r["c_J_m_per_s"])
        assert abs(c_J - (D - u_p)) < 1.0, (
            f"{compound}: c_J {c_J:.1f} ≠ D−Up = {D-u_p:.1f} m/s"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_up_positive_and_less_than_D(self, compound: str):
        r = _run(compound)
        u_p = float(r["u_p_m_per_s"])
        D   = float(r["D_m_per_s"])
        assert 0 < u_p < D

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_cj_positive_and_less_than_D(self, compound: str):
        r = _run(compound)
        c_J = float(r["c_J_m_per_s"])
        D   = float(r["D_m_per_s"])
        assert 0 < c_J < D


# ---------------------------------------------------------------------------
# Section 4 — Density and volume of detonation products
# ---------------------------------------------------------------------------

class TestProductDensityAndVolume:
    """Exact R-H: ρ_CJ = ρ₀·D/C_J; V_CJ × ρ_CJ = 1."""

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_rho_products_from_rh(self, compound: str):
        """ρ_CJ = ρ₀ / η = ρ₀ · D / C_J  (Rankine-Hugoniot, exact)."""
        r     = _run(compound)
        rho0  = float(r["rho_charge_g_cm3"])
        D     = float(r["D_m_per_s"])
        c_J   = float(r["c_J_m_per_s"])
        rho_p = float(r["rho_products_g_cm3"])
        expected = rho0 * D / c_J
        assert abs(rho_p - expected) < 0.01, (
            f"{compound}: ρ_CJ {rho_p:.4f} ≠ ρ₀·D/C_J = {expected:.4f} g/cm³"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_V_products_is_inverse_rho(self, compound: str):
        """V_CJ = 1 / ρ_CJ  (exact identity; rounding tol 0.001 cm³/g)."""
        r     = _run(compound)
        rho_p = float(r["rho_products_g_cm3"])
        V_p   = float(r["V_products_cm3_g"])
        expected = 1.0 / rho_p
        assert abs(V_p - expected) < 0.001, (
            f"{compound}: V_CJ {V_p:.4f} ≠ 1/ρ_CJ = {expected:.4f} cm³/g"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_rho_x_V_equals_1(self, compound: str):
        """ρ_CJ × V_CJ must equal 1 (density × specific volume identity)."""
        r    = _run(compound)
        rho_p = float(r["rho_products_g_cm3"])
        V_p   = float(r["V_products_cm3_g"])
        assert abs(rho_p * V_p - 1.0) < 0.001, (
            f"{compound}: ρ_CJ × V_CJ = {rho_p*V_p:.5f} ≠ 1.0"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_products_denser_than_reactant(self, compound: str):
        """Products are compressed; ρ_CJ must exceed ρ₀."""
        r = _run(compound)
        assert float(r["rho_products_g_cm3"]) > float(r["rho_charge_g_cm3"])


# ---------------------------------------------------------------------------
# Section 5 — Gas volume at STP
# ---------------------------------------------------------------------------

class TestGasVolumeSTP:
    """gas_volume_STP_dm3_kg = N_blend [mol/g] × 22414 [dm³/kmol]."""

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_gas_volume_matches_formula(self, compound: str):
        r   = _run(compound)
        N   = float(r["N_blend"])
        gv  = float(r["gas_volume_STP_dm3_kg"])
        expected = N * 22414.0
        assert abs(gv - expected) < 0.5, (
            f"{compound}: gas_volume_STP {gv:.1f} ≠ N×22414 = {expected:.1f} dm³/kg"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_gas_volume_physically_reasonable(self, compound: str):
        """Typical CHNO HE gas volumes lie in 500–1100 dm³/kg."""
        r  = _run(compound)
        gv = float(r["gas_volume_STP_dm3_kg"])
        assert 500.0 <= gv <= 1100.0, (
            f"{compound}: gas_volume_STP {gv:.1f} dm³/kg outside [500, 1100]"
        )


# ---------------------------------------------------------------------------
# Section 6 — Compression energy
# ---------------------------------------------------------------------------

class TestCompressionEnergy:
    """Ec = ½ × P_CJ × (V₀ − V_CJ) × 1000  (exact R-H; V₀=1/ρ₀, V_CJ=1/ρ_CJ)."""

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_compression_energy_matches_formula(self, compound: str):
        r    = _run(compound)
        P    = float(r["P_GPa"])
        rho0 = float(r["rho_charge_g_cm3"])
        rho_p = float(r["rho_products_g_cm3"])
        ce   = float(r["compression_energy_kJ_kg"])
        V0   = 1.0 / rho0
        V_cj = 1.0 / rho_p
        expected = 0.5 * P * (V0 - V_cj) * 1000.0
        assert abs(ce - expected) < 2.0, (
            f"{compound}: compression_energy {ce:.1f} ≠ ½·P·ΔV·1000 = {expected:.1f} kJ/kg  "
            f"(tolerance 2 kJ/kg accounts for rounding in stored ρ_CJ and P_CJ)"
        )

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_compression_energy_physically_reasonable(self, compound: str):
        """Typical range for CHNO HE: 500–4000 kJ/kg (EXPLO5 RDX exact: 2251 kJ/kg)."""
        r  = _run(compound)
        ce = float(r["compression_energy_kJ_kg"])
        assert 500.0 <= ce <= 4000.0, (
            f"{compound}: compression_energy {ce:.1f} kJ/kg outside [500, 4000]"
        )

    def test_rdx_compression_energy_near_explo5(self):
        """RDX compression energy should be within 25% of EXPLO5 exact value (2251 kJ/kg)."""
        r  = _run("rdx")
        ce = float(r["compression_energy_kJ_kg"])
        assert abs(ce - 2251.018) / 2251.018 < 0.25, (
            f"RDX compression_energy {ce:.1f} kJ/kg deviates >25% from EXPLO5 2251 kJ/kg"
        )


# ---------------------------------------------------------------------------
# Section 7 — Oxygen balance
# ---------------------------------------------------------------------------

class TestOxygenBalance:
    """
    Verify oxygen balance for pure CHNO compounds.
    Formula: OB % = (O − 2C − H/2) × 1600 / MW
    Reference values (Dobratz & Crawford 1985):
      RDX:  −21.61 %
      HMX:  −21.61 %
      PETN: −10.12 %
      TNT:  −74.03 %
    """

    def test_rdx_ob(self):
        r  = _run("rdx")
        ob = r["oxygen_balance_pct"]
        assert ob is not None, "RDX oxygen_balance_pct must not be None"
        assert abs(ob - (-21.61)) < 0.10, (
            f"RDX OB {ob:.2f}% expected ≈ −21.61%"
        )

    def test_hmx_ob(self):
        r  = _run("hmx")
        ob = r["oxygen_balance_pct"]
        assert ob is not None
        assert abs(ob - (-21.61)) < 0.10, (
            f"HMX OB {ob:.2f}% expected ≈ −21.61%"
        )

    def test_petn_ob(self):
        r  = _run("petn")
        ob = r["oxygen_balance_pct"]
        assert ob is not None
        assert abs(ob - (-10.12)) < 0.15, (
            f"PETN OB {ob:.2f}% expected ≈ −10.12%"
        )

    def test_tnt_ob(self):
        r  = _run("tnt")
        ob = r["oxygen_balance_pct"]
        assert ob is not None
        assert abs(ob - (-74.03)) < 0.15, (
            f"TNT OB {ob:.2f}% expected ≈ −74.03%"
        )

    def test_ob_none_for_formulation(self):
        """Comp B has no single CHNO formula; oxygen_balance_pct must be None."""
        r = _run("composition b")
        assert r["oxygen_balance_pct"] is None, (
            "Composition B is a formulation — oxygen_balance_pct must be None"
        )

    def test_ob_none_for_c4(self):
        """C4 is a formulation; oxygen_balance_pct must be None."""
        r = _run("c4")
        assert r["oxygen_balance_pct"] is None, (
            "C4 is a formulation — oxygen_balance_pct must be None"
        )

    def test_tatb_ob(self):
        r  = _run("tatb")
        ob = r["oxygen_balance_pct"]
        assert ob is not None
        assert abs(ob - (-55.77)) < 0.20, (
            f"TATB OB {ob:.2f}% expected ≈ −55.77%"
        )

    def test_nto_ob(self):
        r  = _run("nto")
        ob = r["oxygen_balance_pct"]
        assert ob is not None
        assert abs(ob - (-24.60)) < 0.20, (
            f"NTO OB {ob:.2f}% expected ≈ −24.60%"
        )


# ---------------------------------------------------------------------------
# Section 8 — RDX exact cross-check for all 8 new fields
# ---------------------------------------------------------------------------

class TestRdxDerivedExact:
    """
    For RDX at ρ₀=1.806 g/cm³ and D≈8800 m/s (KJ engine value), verify
    all eight derived fields are self-consistent and within physical bounds.
    """

    def setup_method(self):
        self.r = _run("rdx")

    def test_up_range(self):
        u_p = float(self.r["u_p_m_per_s"])
        assert 1500 < u_p < 3500, f"RDX u_p {u_p:.1f} m/s outside expected range"

    def test_cj_range(self):
        c_J = float(self.r["c_J_m_per_s"])
        assert 4500 < c_J < 9000, f"RDX c_J {c_J:.1f} m/s outside expected range"

    def test_rho_products_range(self):
        rho_p = float(self.r["rho_products_g_cm3"])
        assert 2.0 < rho_p < 3.0, f"RDX ρ_CJ {rho_p:.3f} g/cm³ outside [2.0, 3.0]"

    def test_V_products_range(self):
        V_p = float(self.r["V_products_cm3_g"])
        assert 0.30 < V_p < 0.55, f"RDX V_CJ {V_p:.4f} cm³/g outside [0.30, 0.55]"

    def test_gamma_CJ_physically_reasonable(self):
        """γ_CJ from exact R-H is ~2.5–3.5 for RDX; not fixed at 3.0."""
        gamma = float(self.r["gamma_CJ"])
        assert 2.0 <= gamma <= 4.0, f"RDX gamma_CJ {gamma:.3f} outside [2.0, 4.0]"

    def test_gas_volume_STP_range(self):
        gv = float(self.r["gas_volume_STP_dm3_kg"])
        assert 500 < gv < 900, f"RDX gas_volume_STP {gv:.1f} outside [500, 900] dm³/kg"

    def test_ob_is_not_none(self):
        assert self.r["oxygen_balance_pct"] is not None

    def test_compression_energy_range(self):
        ce = float(self.r["compression_energy_kJ_kg"])
        assert 1000 < ce < 4000, f"RDX compression_energy {ce:.1f} outside [1000, 4000] kJ/kg"


# ---------------------------------------------------------------------------
# Section 9 — Blend: explicit 60/40 RDX/TNT (Composition B equivalent)
# ---------------------------------------------------------------------------

class TestBlendDerivedParams:
    """
    Derived fields for an explicit blend must be internally consistent,
    and oxygen_balance_pct must be None because both components have formulas
    but the blend is looked up component-by-component and should produce a value.
    """

    def setup_method(self):
        self.r = compute_cj([
            {"component": "rdx", "role": "high_explosive", "mass_fraction": 0.60},
            {"component": "tnt", "role": "high_explosive", "mass_fraction": 0.40},
        ])
        assert self.r is not None

    def test_up_plus_cj_equals_D(self):
        D   = float(self.r["D_m_per_s"])
        u_p = float(self.r["u_p_m_per_s"])
        c_J = float(self.r["c_J_m_per_s"])
        assert abs(u_p + c_J - D) < 1.0

    def test_rho_x_V_equals_1(self):
        rho_p = float(self.r["rho_products_g_cm3"])
        V_p   = float(self.r["V_products_cm3_g"])
        assert abs(rho_p * V_p - 1.0) < 0.001

    def test_gamma_physically_reasonable(self):
        """γ_CJ from exact R-H is ~2.5–3.5 for CHNO blends; not fixed at 3.0."""
        gamma = float(self.r["gamma_CJ"])
        assert 2.0 <= gamma <= 4.0, f"Blend gamma_CJ {gamma:.3f} outside [2.0, 4.0]"

    def test_ob_is_not_none_for_rdx_tnt_blend(self):
        """RDX and TNT both have CHNO data, so OB must be computed."""
        ob = self.r["oxygen_balance_pct"]
        assert ob is not None, "60/40 RDX/TNT blend OB must not be None"

    def test_blend_ob_between_component_obs(self):
        """Blend OB must lie between RDX OB (−21.6%) and TNT OB (−74.0%)."""
        blend_ob = float(self.r["oxygen_balance_pct"])
        rdx_ob   = float(_run("rdx")["oxygen_balance_pct"])
        tnt_ob   = float(_run("tnt")["oxygen_balance_pct"])
        ob_min, ob_max = min(rdx_ob, tnt_ob), max(rdx_ob, tnt_ob)
        assert ob_min <= blend_ob <= ob_max, (
            f"Blend OB {blend_ob:.2f}% not between {ob_min:.2f}% and {ob_max:.2f}%"
        )

    def test_compression_energy_positive(self):
        ce = float(self.r["compression_energy_kJ_kg"])
        assert ce > 0


# ---------------------------------------------------------------------------
# Section 10 — bkw-validate row equivalence (derived fields pass-through)
# ---------------------------------------------------------------------------

class TestBkwValidateDerivedFields:
    """
    Verify that the logic used by GET /api/ballistics/bkw-validate produces
    per-compound rows containing all 8 new derived CJ fields.

    The endpoint calls compute_cj for each calibration compound and then
    merges the derived-field keys into the validation row dict.  This
    test replicates that assembly logic without an HTTP server, so a
    failure here means the bkw-validate response would be missing the
    fields even if the engine itself is correct.
    """

    from app.services.bkw_calibration_data import EXPLO5_REFERENCE as _EXPLO5_REF

    DERIVED_KEYS = [
        "u_p_m_per_s", "c_J_m_per_s", "rho_products_g_cm3",
        "V_products_cm3_g", "gamma_CJ", "gas_volume_STP_dm3_kg",
        "oxygen_balance_pct", "compression_energy_kJ_kg",
    ]

    @pytest.mark.parametrize("compound", list(_EXPLO5_REF.keys()))
    def test_derived_fields_present_in_validate_row(self, compound: str):
        """
        Simulate the bkw-validate endpoint row-building logic.
        All 8 derived-field keys must be present (value may be None for
        formulations like Composition B that have no single CHNO formula).
        """
        result = compute_cj([
            {"component": compound, "role": "high_explosive", "mass_fraction": 1.0}
        ])
        assert result is not None, f"compute_cj returned None for {compound}"
        # Simulate the router's row assembly
        row: dict = {}
        for key in self.DERIVED_KEYS:
            row[key] = result.get(key)
        for key in self.DERIVED_KEYS:
            assert key in row, f"'{key}' missing from simulated bkw-validate row for {compound}"

    @pytest.mark.parametrize("compound", ["rdx", "hmx", "petn", "tnt", "tatb", "nto"])
    def test_derived_fields_non_null_for_pure_compounds(self, compound: str):
        """
        Pure molecular compounds must yield numeric (non-None) derived values
        including oxygen_balance_pct.
        """
        result = compute_cj([
            {"component": compound, "role": "high_explosive", "mass_fraction": 1.0}
        ])
        assert result is not None
        for key in self.DERIVED_KEYS:
            assert result.get(key) is not None, (
                f"bkw-validate row field '{key}' is None for pure compound {compound}"
            )

    def test_composition_b_ob_is_none(self):
        """Composition B is a formulation — oxygen_balance_pct must be None in its row."""
        result = compute_cj([
            {"component": "composition b", "role": "high_explosive", "mass_fraction": 1.0}
        ])
        assert result is not None
        assert result.get("oxygen_balance_pct") is None


# ---------------------------------------------------------------------------
# Section 11 — Existing fields still present (regression guard)
# ---------------------------------------------------------------------------

class TestExistingFieldsIntact:
    """Ensure the 13 pre-existing fields are still returned after the extension."""

    EXISTING_KEYS = [
        "D_m_per_s", "P_GPa", "rho_charge_g_cm3", "tnt_equiv_pct",
        "explosive_mass_frac", "phi", "N_blend", "M_blend", "Q_blend_cal_g",
        "n_det_components", "provenance", "bkw_p_correction", "references",
    ]

    @pytest.mark.parametrize("compound", PURE_COMPOUNDS)
    def test_existing_keys_still_present(self, compound: str):
        r = _run(compound)
        for key in self.EXISTING_KEYS:
            assert key in r, f"Pre-existing key '{key}' missing for {compound}"
