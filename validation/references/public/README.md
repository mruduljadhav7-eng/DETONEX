# Public Reference Cases

Only public, non-sensitive reference cases may be stored here.

Each reference case should document:

- source
- version
- case ID
- citation
- input conditions
- units
- conventions
- reference outputs
- provenance notes

Do not include restricted, proprietary, classified, export-controlled, or
organization-sensitive datasets.

## Current reference-only catalogue

Checkpoint 55B contains four active public cases: two unchanged NIST N2 standard-state cases (300 K and 1000 K) and two NASA CEA RP-1311 Example 1 assigned-temperature-and-pressure (TP) equilibrium cases (3000 K and 2000 K). All four retain `missing_detonex`. The catalogue records SHA256 of the exact reference-file bytes and orders entries lexically by case ID.

The harness does not execute NASA CEA or DETONEX, fetch network data, convert units, or generate missing results. No recorded DETONEX outputs or run manifest are supplied for these cases. Adding a reference is not validating DETONEX. Future numerical comparison requires recorded output, comparison context, and eligibility under the existing automated gate; tolerance and acceptance belong to later qualification work.

Public JSON validation artifacts use canonical UTF-8 text with LF line endings, enforced by the root `.gitattributes` policy. Catalogue SHA256 values cover exact artifact bytes. The policy prevents `core.autocrlf` from changing those bytes on checkout; changing line endings changes identity and is not permitted. Exact-byte identity establishes neither scientific correctness nor source authenticity.

## NASA CEA source and column selection

The two new files are:

- `nasa-cea-rp1311-example1-h2-air-eqr1-1atm-3000k.json`
- `nasa-cea-rp1311-example1-h2-air-eqr1-1atm-2000k.json`

Their supplied public source is [NASA CEA, Example 1 from RP-1311](https://nasa.github.io/cea/examples/equilibrium/example1.html), supported by NASA RP-1311 Part II and the NASA CEA repository sample Example 1. Source facts and values were supplied for checkpoint 55B; no web page was fetched and no solver was executed. The fixed `accessed_on` date of `2026-09-23` and `recorded_at` of `2026-09-23T00:00:00Z` follow the supplied capture convention, not a claim of retrieval during implementation. The public page is not claimed immutable.

Only the first two output columns for H2/Air at chemical equivalence ratio 1.0 are represented:

| Source column | Assigned pressure | Assigned temperature | Case revision |
| --- | --- | --- | --- |
| 1 | 1.000 atm | 3000.000 K | `nasa-cea-rp1311-example1-h2-air-eqr1-1atm-3000k-v1` |
| 2 | 1.000 atm | 2000.000 K | `nasa-cea-rp1311-example1-h2-air-eqr1-1atm-2000k-v1` |

Later pressure columns and chemical equivalence ratio 1.5 columns are excluded. The reference conditions store the exact assigned numeric values as 1 atm and 3000/2000 K; `source_case_id` retains the supplied displayed state labels. Density is a calculated output: input density remains value/unit null with basis `not_applicable`.

## Printed values and units

Output numeric tokens preserve the supplied DISPLAYED source precision, including `24.600` and the density exponent notation. Parsing JSON does not retain trailing-zero formatting; tests therefore check both parsed values and literal numeric tokens, and guard the exact file SHA256 values. No hidden digits, interpolation, recalculation, averaging, conversion, or substitution from legacy RP-1311/CEARUN/other releases is performed. Printed precision limits later numerical use; it does not define an acceptance threshold.

The eight existing canonical property IDs are `density`, `enthalpy`, `internal_energy`, `gibbs_energy`, `entropy`, `molecular_weight`, `specific_heat_ratio`, and `specific_heat_cp`. Parameter coverage is unchanged.

Supplied units remain `g/cc`, `cal/g`, and `cal/g-K`, and assigned pressure remains `atm`. Specific heat ratio uses the explicit `dimensionless` representation permitted by the supplied instructions.

The source value mapped to `molecular_weight` is specifically MW, not M or `moles_per_mass_or_reciprocal_molecular_quantity`. The supplied MW facts give no unit. Existing parameter coverage marks its unit unresolved, and the reference schema permits null, so these cases use `unit: null`. Neither the NIST-specific `g/mol` unit nor a dimensionless claim is inferred for NASA MW. This preserves an unresolved unit rather than changing parameter semantics; later MW comparison remains blocked until its unit has been explicitly established in separately reviewed metadata.

The `specific_heat_cp` reference state explicitly says `NASA source label Cp_eq; equilibrium heat capacity`. It is not frozen Cp and does not add a transport-property reference or a new canonical parameter.

## Deterministic comparison metadata and limits

Both cases use these exact context strings:

- `thermochemical_dataset`: `Published NASA CEA Example 1 documentation and associated CEA thermochemical data context; exact database revision not supplied`
- `model_or_eos`: `NASA CEA TP chemical-equilibrium calculation`

No database revision, commit, or hash is invented. Matching context text later establishes only strict automatic metadata eligibility, not model equivalence or accuracy.

Case-level and per-output reference-state text identifies RP-1311 Example 1, TP equilibrium, H2/Air, chemical equivalence ratio 1.0, pressure 1 atm, the individual temperature, and the source-reported thermochemical convention. No independently established absolute thermochemical reference state is claimed.

H, U, and G retain their supplied positive or negative signs with `source_reported_signed_value_no_transformation`. Other output sign conventions use `not_applicable`. The context sign convention describes preservation of source-signed values; per-output metadata is explicit.

Run provenance stays null: `detonex_commit`, `input_hash`, and the internal `reference_artifact_sha256` are not fabricated. The external catalogue holds the exact file identity. There are no differences, percentages, tolerance fields, scientific pass/fail results, or DETONEX accuracy claims in the cases.

This is a public benign TP-equilibrium reference addition only. It introduces no rocket/nozzle, shock, detonation, energetic-material, or restricted-data benchmark and changes no scientific solver or thermochemical database.
