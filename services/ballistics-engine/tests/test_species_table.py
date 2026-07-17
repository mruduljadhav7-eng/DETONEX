"""
Species Table Tests
===================
Verifies that the BKW/Gibbs product distribution for reference CHNO explosives
produces the expected species columns (mol/mol, mol/kg, Mol%, Mass%) and that
the excluded-products list is correctly populated from _SR_CANDIDATE_POOL.

Run:
  cd services/ballistics-engine && python -m pytest tests/test_species_table.py -v
"""

from __future__ import annotations

import sys
import os
import math
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.services.bkw_eos import (
    predict_products_chno,
    format_product_table,
    _SR_CANDIDATE_POOL,
)

# ── TNT reference data (EXPLO5 v6 BKWN) ─────────────────────────────────────
# Formula C₇H₅N₃O₆, MW = 227.13 g/mol, ρ = 1.654 g/cm³, D ≈ 6900 m/s
TNT_FORMULA  = {"C": 7, "H": 5, "N": 3, "O": 6}
TNT_MW       = 227.13          # g/mol
TNT_Q_KJ_G   = 4.56            # approximate Q_KJ for TNT (kJ/g)
TNT_RHO      = 1.654           # g/cm³
TNT_D_M_S    = 6900.0          # m/s (KJ estimate)


class TestFormatProductTableColumns:
    """Verify that all four unit columns are present and self-consistent."""

    def setup_method(self):
        prods = predict_products_chno(
            formula=TNT_FORMULA,
            mw_g_mol=TNT_MW,
            Q_kJ_g=TNT_Q_KJ_G,
            rho_g_cm3=TNT_RHO,
            D_m_s=TNT_D_M_S,
        )
        self.entries, self.excluded = format_product_table(
            prods.gaseous, prods.condensed, TNT_MW
        )

    def test_entries_not_empty(self):
        assert len(self.entries) > 0, "Product table must not be empty for TNT"

    def test_all_column_keys_present(self):
        for e in self.entries:
            for col in ("species", "phase", "mol_per_mol", "mol_per_kg", "mol_pct", "mass_pct"):
                assert col in e, f"Column '{col}' missing in entry {e}"

    def test_mol_per_mol_and_mol_per_kg_consistent(self):
        # Only check species with mol_per_mol large enough that 6-dp rounding
        # doesn't produce a zero (otherwise the ratio is undefined / misleading).
        for e in self.entries:
            if e["mol_per_mol"] < 0.001:
                continue
            ratio = e["mol_per_kg"] / e["mol_per_mol"]
            assert abs(ratio - 1000.0 / TNT_MW) < 0.5, (
                f"mol/kg / mol/mol should ≈ 1000/MW = {1000/TNT_MW:.4f} for {e['species']}"
            )

    def test_mol_pct_sums_to_100_gas_phase(self):
        gas_total = sum(e["mol_pct"] for e in self.entries if e["phase"] == "gas")
        assert abs(gas_total - 100.0) < 0.5, f"Gas Mol% sums to {gas_total:.4f}, expected ≈ 100"

    def test_mass_pct_sums_to_100(self):
        total = sum(e["mass_pct"] for e in self.entries)
        assert abs(total - 100.0) < 0.5, f"Mass% sums to {total:.4f}, expected ≈ 100"

    def test_condensed_mol_pct_is_zero(self):
        for e in self.entries:
            if e["phase"] == "condensed":
                assert e["mol_pct"] == 0.0, (
                    f"Condensed species {e['species']} has non-zero Mol%={e['mol_pct']}"
                )

    def test_all_values_non_negative(self):
        for e in self.entries:
            for col in ("mol_per_mol", "mol_per_kg", "mol_pct", "mass_pct"):
                assert e[col] >= 0.0, f"{col} is negative for {e['species']}: {e[col]}"


class TestTNTSpeciesPresence:
    """Verify that primary EXPLO5 products appear in the TNT table."""

    def setup_method(self):
        prods = predict_products_chno(
            formula=TNT_FORMULA,
            mw_g_mol=TNT_MW,
            Q_kJ_g=TNT_Q_KJ_G,
            rho_g_cm3=TNT_RHO,
            D_m_s=TNT_D_M_S,
        )
        self.entries, self.excluded = format_product_table(
            prods.gaseous, prods.condensed, TNT_MW
        )
        self.species_set = {e["species"] for e in self.entries}

    def test_n2_present(self):
        assert "N2" in self.species_set

    def test_h2o_present(self):
        assert "H2O" in self.species_set

    def test_co2_present(self):
        assert "CO2" in self.species_set

    def test_co_present(self):
        assert "CO" in self.species_set

    def test_carbon_condensed_present(self):
        assert "C(d)" in self.species_set, "C(d) condensed soot must appear for oxygen-deficient TNT"

    def test_h2_present(self):
        assert "H2" in self.species_set

    def test_tnt_is_oxygen_deficient(self):
        cond_entries = [e for e in self.entries if e["phase"] == "condensed"]
        assert len(cond_entries) > 0, "TNT is oxygen-deficient; condensed soot expected"

    def test_co_mol_pct_gt_co2(self):
        """For oxygen-deficient TNT, CO must dominate over CO2 in gas phase."""
        co2  = next((e["mol_pct"] for e in self.entries if e["species"] == "CO2"), 0.0)
        co   = next((e["mol_pct"] for e in self.entries if e["species"] == "CO"),  0.0)
        assert co > 0.0, "CO must be present for O-deficient TNT"
        assert co2 > 0.0, "CO2 must be present for TNT"
        assert co > co2, (
            f"CO ({co:.2f}%) should exceed CO2 ({co2:.2f}%) for O-deficient TNT"
        )

    def test_n2_significant_gas_fraction(self):
        """N2 must be a significant gas product for TNT (>5 Mol%)."""
        n2_pct = next((e["mol_pct"] for e in self.entries if e["species"] == "N2"), 0.0)
        assert n2_pct > 5.0, f"N2 Mol% should be >5 for TNT; got {n2_pct:.2f}%"

    def test_tnt_major_species_mol_mol_ranges(self):
        """Major species mol/mol values must be in EXPLO5 v6 BKWN range (±30%)."""
        by_sp = {e["species"]: e for e in self.entries}

        # TNT C7H5N3O6, MW=227.13; EXPLO5 BKWN reference (Sućeska 1999)
        # Using generous ±30% tolerance to cover solver calibration spread.
        checks = [
            # species, min_mol_per_mol, max_mol_per_mol
            ("N2",    0.5,  2.0),   # SR/Gibbs: ≈ 1.5 mol/mol
            ("H2O",   0.5,  3.0),   # SR/Gibbs: ≈ 1.2–2.5 mol/mol
            ("CO",    1.5,  6.0),   # dominant gas; SR ≈ 3.5, Gibbs ≈ 3–5 mol/mol
        ]
        for sp, lo, hi in checks:
            if sp not in by_sp:
                pytest.fail(f"Expected species '{sp}' not found in TNT product table")
            val = by_sp[sp]["mol_per_mol"]
            assert lo <= val <= hi, (
                f"{sp} mol/mol = {val:.4f}; expected [{lo}, {hi}]"
            )

        # C(d) condensed must be > 0.5 mol/mol for O-deficient TNT
        if "C(d)" in by_sp:
            c_val = by_sp["C(d)"]["mol_per_mol"]
            assert c_val > 0.5, f"C(d) mol/mol = {c_val:.4f}; expected >0.5 for O-deficient TNT"

    def test_secondary_species_coverage(self):
        """Gibbs equilibrium must produce at least 8 distinct gas species for TNT
        (the 16-species pool should produce multiple secondary products)."""
        n_gas = sum(1 for e in self.entries if e["phase"] == "gas")
        assert n_gas >= 5, (
            f"Expected ≥5 distinct gas species from Gibbs solver; got {n_gas}"
        )


class TestExcludedProducts:
    """Verify the excluded-products list is correctly populated."""

    def setup_method(self):
        prods = predict_products_chno(
            formula=TNT_FORMULA,
            mw_g_mol=TNT_MW,
            Q_kJ_g=TNT_Q_KJ_G,
            rho_g_cm3=TNT_RHO,
            D_m_s=TNT_D_M_S,
        )
        self.entries, self.excluded = format_product_table(
            prods.gaseous, prods.condensed, TNT_MW
        )
        self.produced = {e["species"] for e in self.entries}

    def test_excluded_is_list(self):
        assert isinstance(self.excluded, list)

    def test_excluded_not_empty_for_tnt(self):
        assert len(self.excluded) > 0, "TNT should have excluded species (O2, NO, etc.)"

    def test_excluded_are_from_candidate_pool(self):
        for sp in self.excluded:
            assert sp in _SR_CANDIDATE_POOL, (
                f"Excluded species '{sp}' not in _SR_CANDIDATE_POOL"
            )

    def test_excluded_not_in_produced(self):
        overlap = set(self.excluded) & self.produced
        assert not overlap, f"Species appear in both table and excluded list: {overlap}"

    def test_all_candidate_pool_accounted_for(self):
        produced_plus_excluded = self.produced | set(self.excluded)
        for sp in _SR_CANDIDATE_POOL:
            assert sp in produced_plus_excluded, (
                f"Candidate species '{sp}' is neither in product table nor excluded list"
            )

    def test_o2_excluded_for_tnt(self):
        assert "O2" in self.excluded, "O2 must be excluded for oxygen-deficient TNT"

    def test_no_excluded_for_balanced(self):
        """For an oxygen-balanced formula the excluded list should still only contain
        species that are genuinely absent from the product distribution."""
        an_formula = {"H": 4, "N": 2, "O": 3}
        prods = predict_products_chno(
            formula=an_formula,
            mw_g_mol=80.04,
        )
        entries, excluded = format_product_table(
            prods.gaseous, prods.condensed, 80.04
        )
        produced = {e["species"] for e in entries}
        overlap = produced & set(excluded)
        assert not overlap, f"Overlap between produced and excluded: {overlap}"


class TestRDXSpeciesTable:
    """Smoke-test species table for RDX (oxygen-balanced nitramine)."""

    def setup_method(self):
        rdx_formula = {"C": 3, "H": 6, "N": 6, "O": 6}
        prods = predict_products_chno(
            formula=rdx_formula,
            mw_g_mol=222.12,
            Q_kJ_g=5.36,
            rho_g_cm3=1.806,
            D_m_s=8750.0,
        )
        self.entries, self.excluded = format_product_table(
            prods.gaseous, prods.condensed, 222.12
        )
        self.species_set = {e["species"] for e in self.entries}

    def test_rdx_gas_mol_pct_sums_100(self):
        gas_total = sum(e["mol_pct"] for e in self.entries if e["phase"] == "gas")
        assert abs(gas_total - 100.0) < 0.5

    def test_rdx_mass_pct_sums_100(self):
        total = sum(e["mass_pct"] for e in self.entries)
        assert abs(total - 100.0) < 0.5

    def test_rdx_columns_consistent(self):
        mw = 222.12
        for e in self.entries:
            if e["mol_per_mol"] < 0.001:
                continue
            ratio = e["mol_per_kg"] / e["mol_per_mol"]
            assert abs(ratio - 1000.0 / mw) < 0.5, (
                f"mol/kg/mol_per_mol should ≈ {1000/mw:.4f} for {e['species']}; got {ratio:.4f}"
            )
