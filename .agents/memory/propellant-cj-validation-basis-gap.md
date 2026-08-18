---
name: Propellant CJ validation basis gap
description: Why published gun-propellant detonation data can't be tightly diffed against ideal theoretical-maximum-density CJ output, and what to use instead.
---

Open literature essentially never publishes theoretical-maximum-density (TMD)
ideal CJ detonation parameters for named MIL-SPEC gun propellants (JA2, M30,
...). What is published is either proprietary/restricted, or measured at
realistic granular *loading* density (typically 30-45% of TMD) — a
non-ideal, diameter-limited, marginal detonation regime that is physically
different from the full-density ideal CJ state a modern BKW/JCZ detonation
solver models.

**Why:** A 2002 measurement study of real single-/double-base smokeless
propellants at 0.48-0.72 g/cm³ loading density, cross-checked against two
independent ideal-detonation codes, found those codes ran 6-12% *above* the
measured non-ideal detonation velocity at the *same* density. Extrapolating
a density-velocity fit out to TMD (~1.6-1.7 g/cm³ for nitrate-ester
propellants) compounds a large extrapolation with that regime gap.

Separately, classical propellant thermochemistry codes (BLAKE-style,
fixed-species/fixed-reference-energy closed-bomb "force constant"/flame
temperature calculations, still used in industry for interior-ballistics
work) can diverge substantially (~30-40%) from a full BKW dissociation-
equilibrium CJ solve for the same exact composition — they are not
interchangeable references even when both claim to report a "detonation/
explosion temperature." Do not paper over a gap this large by picking a
wide-enough tolerance to make a test pass; that is validation theater, not
validation. If a genuine numeric mismatch this large turns up, say so
explicitly and treat it as an open calibration question rather than
asserting a pass/fail check against it.

**How to apply:** When validating propellant (as opposed to pure secondary
HE) detonation output against literature:
- Expect the *decomposition class* (single/double-base, dominated by
  nitrate esters) to have real measured/calculated density-velocity data
  usable as a wide-tolerance (~20%) quantitative anchor.
- Expect the *nitroguanidine-diluted (triple-base)* class to have real,
  fully-specified compositions in the literature, but only closed-bomb/
  constant-volume thermochemical outputs (flame temperature, force
  constant) computed by classical codes — not a CJ-state reference. Use
  these only for directional/order-of-magnitude sanity, and rely on
  well-established qualitative physics (e.g. nitroguanidine dilution is
  specifically added to *lower* flame/detonation temperature, for reduced
  barrel erosion) for citation-backed ordering checks instead of forcing a
  numeric match.
- A dedicated nitrate-ester/nitroguanidine equation-of-state calibration
  pass (mirroring whatever calibration approach was used for the pure
  secondary-explosive reference set) is the correct way to get a tight
  match; treat anything short of that as plausibility-checked, not
  spec-validated, and say so in code comments and test docstrings.
