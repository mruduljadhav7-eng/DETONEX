# Minimum parameter and output coverage

This is the version 1.0.0 **minimum target-output contract** for DETONEX.
[parameter-coverage.json](parameter-coverage.json) is the source of truth.
Its scope is `minimum_output_coverage` and its status is `target_only`.
It specifies intended eventual outputs, not current implementation or validation results.

The supplied NASA CEA and EXPLO5 examples were used for **format and parameter coverage only**.
Numerical example values and compositions were intentionally not copied.
No scientific model, solver, calculation, constants, datasets, or dependency was changed.
This specification establishes no scientific equivalence, NASA CEA equivalence,
EXPLO5 equivalence, endorsement, experimental validation, or accuracy percentage.
Each parameter requires property-by-property validation later.

## Requirement semantics

`required_when_applicable` means DETONEX must eventually provide the result
when the relevant validated model supports it, or explicitly report
**unsupported**, **not-applicable**, or **unresolved** with a reason.
`context_metadata` identifies interpretation/provenance requirements;
`diagnostic_metadata` identifies warnings and limitations.
These metadata requirements do not confer scientific-validation status.

Missing, excluded, unresolved, or not-considered values must never be silently
replaced with zero. Units, physical basis, sign conventions, and reference states
must remain explicit. Warnings and convergence diagnostics must not be hidden.

## Source attribution and units

The source-family IDs `nasa_cea_example` and `explo5_example` mean only
“parameter/output structure observed in supplied example output.”
They do not mean validated against, endorsed by, or numerically equivalent to
those programs. No program output is executed or reproduced here.

`source_concepts` maps the concept names supplied in the checkpoint request
to canonical IDs and source families. Those names are not asserted to be literal
printed labels. `observed_labels` preserves literal labels supplied for CEA.
For the transport entries, the notes preserve the supplied equilibrium/frozen
section headings; no individual printed labels were invented.

An empty `observed_labels` or `observed_units` array means the literal string
was not supplied. Empty or whitespace-only entries are invalid. Every parameter
and structured column carries `unit_semantics` to keep unresolved information visible.
No scalar unit strings were provided in this checkpoint request, so they remain
unresolved. This does not mean dimensionless or permission to use arbitrary units.

The product composition columns retain the supplied `mol/mol explosive` and
`mol/kg source` unit descriptions. Mole-percent and mass-percent semantics are
explicit without inventing a printed unit spelling. For CEA `Isp`,
`specific_impulse_velocity_form` explicitly means **velocity units**, with the
exact velocity unit still unresolved. Do not reinterpret or convert it to seconds.
A later unit/convention checkpoint may define conversions.

The meaning/basis of `M, (1/n)` is unresolved and must not be equated with
molecular weight. STP needs an explicit convention; none is prescribed here.
Equilibrium and frozen transport assumptions remain separate.
No numerical tolerances, expected/reference results, targets, or accuracy values
are present in the specification.

## Canonical IDs and contexts

The existing reference-case contract uses free-form property names; its benign
`example_metric` fixtures do not define a competing canonical taxonomy.
This contract does not migrate or constrain existing reference or recorded-output
contracts. Its `initial_pressure` concept does not redefine the existing
`conditions.initial_pressure` field.

Chamber, throat, exit, CJ, reactant, and initial contexts are dimensions, not
additional scientific parameters. A `scalar_by_station` quantity can also have
a CJ state context. A ratio may vary by context too; `contexts` stays explicit.

Shared canonical mappings are:

| Supplied EXPLO5 concept | Canonical ID | Context |
| --- | --- | --- |
| detonation_temperature | temperature | cj |
| detonation_pressure | pressure | cj |
| product_density | density | cj |
| product_entropy | entropy | cj |
| sound_velocity | sound_velocity | cj |

The CEA observations of these IDs retain chamber/throat/exit contexts.
A quantity's meaning must still be reviewed before comparing across contexts.
CEA `internal_energy` has an unspecified basis in this request, so it is not
prematurely equated with `product_internal_energy_mass_basis` or
`product_internal_energy_volume_basis`. Explicit product and compression
mass/volume bases use separate IDs. Formation energy and compression energy
are distinct physical concepts, not aliases for internal energy.

There are **49 canonical parameters**, **8 structured outputs**, and
**10 visualization families**. CEA contributes 28 parameter definitions and
2 structured outputs (30 total); EXPLO5 contributes 26 parameter definitions
and 7 structured outputs (33 total). Their overlap is 5 parameters and the
shared calculation-warnings output (6 total). Counts include each definition
once per attributed source, exclude visualization families, and do not count
individual columns or species as parameters.

## Minimum parameter matrix

The test reconstructs this entire matrix from JSON, including every column
and row order. Update the JSON and regenerate the matrix together.

<!-- parameter-matrix:start -->
| Canonical ID | Display name | Category | CEA example | EXPLO5 example | Observed units | Presentation | Requirement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| pressure | Pressure | thermodynamic_state | yes | yes | unresolved | summary, table, graph | required_when_applicable |
| temperature | Temperature | thermodynamic_state | yes | yes | unresolved | summary, table, graph | required_when_applicable |
| density | Density | thermodynamic_state | yes | yes | unresolved | summary, table, graph | required_when_applicable |
| enthalpy | Enthalpy | thermodynamic_state | yes | — | unresolved | table, graph | required_when_applicable |
| internal_energy | Internal Energy | thermodynamic_state | yes | — | unresolved | table, graph | required_when_applicable |
| gibbs_energy | Gibbs Energy | thermodynamic_state | yes | — | unresolved | table, graph | required_when_applicable |
| entropy | Entropy | thermodynamic_state | yes | yes | unresolved | summary, table, graph | required_when_applicable |
| moles_per_mass_or_reciprocal_molecular_quantity | Moles Per Mass Or Reciprocal Molecular Quantity | thermodynamic_state | yes | — | unresolved | table, graph | required_when_applicable |
| molecular_weight | Molecular Weight | thermodynamic_state | yes | — | unresolved | table, graph | required_when_applicable |
| log_volume_pressure_derivative_at_constant_temperature | Log Volume Pressure Derivative At Constant Temperature | thermodynamic_state | yes | — | unresolved | table, graph | required_when_applicable |
| log_volume_temperature_derivative_at_constant_pressure | Log Volume Temperature Derivative At Constant Pressure | thermodynamic_state | yes | — | unresolved | table, graph | required_when_applicable |
| specific_heat_cp | Specific Heat Cp | thermodynamic_state | yes | — | unresolved | table, graph | required_when_applicable |
| specific_heat_ratio | Specific Heat Ratio | thermodynamic_state | yes | — | unresolved | table, graph | required_when_applicable |
| sound_velocity | Sound Velocity | thermodynamic_state | yes | yes | unresolved | summary, table, graph | required_when_applicable |
| mach_number | Mach Number | thermodynamic_state | yes | — | unresolved | table, graph | required_when_applicable |
| pressure_ratio | Pressure Ratio | thermodynamic_state | yes | — | unresolved | table, graph | required_when_applicable |
| viscosity | Viscosity | transport | yes | — | unresolved | table, graph | required_when_applicable |
| equilibrium_specific_heat_cp | Equilibrium Specific Heat Cp | transport | yes | — | unresolved | table, graph | required_when_applicable |
| equilibrium_thermal_conductivity | Equilibrium Thermal Conductivity | transport | yes | — | unresolved | table, graph | required_when_applicable |
| equilibrium_prandtl_number | Equilibrium Prandtl Number | transport | yes | — | unresolved | table, graph | required_when_applicable |
| frozen_specific_heat_cp | Frozen Specific Heat Cp | transport | yes | — | unresolved | table, graph | required_when_applicable |
| frozen_thermal_conductivity | Frozen Thermal Conductivity | transport | yes | — | unresolved | table, graph | required_when_applicable |
| frozen_prandtl_number | Frozen Prandtl Number | transport | yes | — | unresolved | table, graph | required_when_applicable |
| area_ratio | Area Ratio | rocket_performance | yes | — | unresolved | table, graph | required_when_applicable |
| characteristic_velocity | Characteristic Velocity | rocket_performance | yes | — | unresolved | table, graph | required_when_applicable |
| thrust_coefficient | Thrust Coefficient | rocket_performance | yes | — | unresolved | table, graph | required_when_applicable |
| vacuum_impulse_velocity | Vacuum Impulse Velocity | rocket_performance | yes | — | unresolved | table, graph | required_when_applicable |
| specific_impulse_velocity_form | Specific Impulse Velocity Form | rocket_performance | yes | — | unresolved | table, graph | required_when_applicable |
| reactant_molecular_weight | Reactant Molecular Weight | reactant_context | — | yes | unresolved | table, provenance | context_metadata |
| reactant_density | Reactant Density | reactant_context | — | yes | unresolved | table, provenance | context_metadata |
| initial_pressure | Initial Pressure | reactant_context | — | yes | unresolved | table, provenance | context_metadata |
| oxygen_balance | Oxygen Balance | reactant_context | — | yes | unresolved | table, provenance | context_metadata |
| enthalpy_of_formation | Enthalpy Of Formation | reactant_context | — | yes | unresolved | table, provenance | context_metadata |
| energy_of_formation | Energy Of Formation | reactant_context | — | yes | unresolved | table, provenance | context_metadata |
| heat_of_detonation | Heat Of Detonation | detonation | — | yes | unresolved | summary, table, graph | required_when_applicable |
| detonation_velocity | Detonation Velocity | detonation | — | yes | unresolved | summary, table, graph | required_when_applicable |
| particle_velocity | Particle Velocity | detonation | — | yes | unresolved | summary, table, graph | required_when_applicable |
| product_specific_volume | Product Specific Volume | detonation | — | yes | unresolved | summary, table, graph | required_when_applicable |
| detonation_gamma | Detonation Gamma | detonation | — | yes | unresolved | summary, table, graph | required_when_applicable |
| gaseous_product_amount | Gaseous Product Amount | product_properties | — | yes | unresolved | summary, table, graph | required_when_applicable |
| condensed_product_amount | Condensed Product Amount | product_properties | — | yes | unresolved | summary, table, graph | required_when_applicable |
| gas_volume_at_stp | Gas Volume At Stp | product_properties | — | yes | unresolved | summary, table, graph | required_when_applicable |
| mean_molecular_mass_gaseous_products | Mean Molecular Mass Gaseous Products | product_properties | — | yes | unresolved | summary, table, graph | required_when_applicable |
| mean_molecular_mass_condensed_products | Mean Molecular Mass Condensed Products | product_properties | — | yes | unresolved | summary, table, graph | required_when_applicable |
| mean_molecular_mass_all_products | Mean Molecular Mass All Products | product_properties | — | yes | unresolved | summary, table, graph | required_when_applicable |
| product_internal_energy_mass_basis | Product Internal Energy Mass Basis | product_properties | — | yes | unresolved | summary, table, graph | required_when_applicable |
| product_internal_energy_volume_basis | Product Internal Energy Volume Basis | product_properties | — | yes | unresolved | summary, table, graph | required_when_applicable |
| compression_energy_mass_basis | Compression Energy Mass Basis | product_properties | — | yes | unresolved | summary, table, graph | required_when_applicable |
| compression_energy_volume_basis | Compression Energy Volume Basis | product_properties | — | yes | unresolved | summary, table, graph | required_when_applicable |
<!-- parameter-matrix:end -->

## Structured outputs, diagnostics, and provenance

| Structured output ID | Shape | Source | Requirement |
| --- | --- | --- | --- |
| species_mole_fractions | species_series | nasa_cea_example | required_when_applicable |
| detonation_product_composition | species_series | explo5_example | required_when_applicable |
| thermochemical_database_identifier | provenance_record | explo5_example | context_metadata |
| equation_of_state_identifier | provenance_record | explo5_example | context_metadata |
| model_or_activity_identifier | provenance_record | explo5_example | context_metadata |
| model_constant_set_identifier | provenance_record | explo5_example | context_metadata |
| convergence_settings | provenance_record | explo5_example | context_metadata |
| calculation_warnings | diagnostic_series | nasa_cea_example, explo5_example | diagnostic_metadata |

`species_mole_fractions` is a dynamic species series with station context
(chamber/throat/exit), not one canonical scalar per species.
`detonation_product_composition` has dynamic species rows and the columns
`species_identifier`, `mol_per_mol_source`, `mol_per_mass_source`,
`mole_percent`, and `mass_percent`. No species list or actual species quantities
are hard-coded. Report excluded/not-considered species through diagnostics,
not as zero quantities.

Provenance requirements describe the actual method/database/version used by a
run when applicable: thermochemical database, EOS, model/activity method, and
constant-set identifiers, plus the convergence settings actually used.
They prescribe no BKW/CEA/other constant values or solver settings.
`calculation_warnings` retains convergence, throat, and species-limit warnings
and excluded/not-considered species. Run/station/species context is included
where relevant; a species identifier is not required for a run-level warning.

Structured column definitions describe target output columns only.
They are not a schema for actual result records and carry no result values.

## Target visualizations

| Visualization ID | Origin | Requirement |
| --- | --- | --- |
| thermodynamic_station_comparison | nasa_cea_example | required_when_applicable |
| transport_station_comparison | nasa_cea_example | required_when_applicable |
| rocket_performance_summary | nasa_cea_example | required_when_applicable |
| species_composition | nasa_cea_example | required_when_applicable |
| cj_detonation_summary | explo5_example | required_when_applicable |
| detonation_product_composition | explo5_example | required_when_applicable |
| reference_value_comparison | user_requirement | required_when_applicable |
| validation_difference | user_requirement | required_when_applicable |
| shock_adiabat_curve | user_requirement | required_when_supported_by_validated_model |
| expansion_isentrope_curve | user_requirement | required_when_supported_by_validated_model |

Source-derived presentation families reflect the supplied layout/concepts,
not a claim that the examples contained those exact plots.
Reference comparisons, validation differences, shock adiabats, and expansion
isentropes are user requirements, not attributed example evidence.
The two curve families are `required_when_supported_by_validated_model`.
This checkpoint implements no graphs, numerical graph data, or curve calculations.
Parameter and structured-output references are checked for integrity; applicability
and property-by-property comparability still need later validation.

## Contract and checker

The draft 2020-12 [schema](schema/parameter-coverage.schema.json) uses closed
objects and nonblank text. The dependency-free validator applies the local
schema's structural keywords and then checks duplicate IDs, references, source
concept attribution, and dynamic-species consistency. It is not a general
JSON Schema engine; the tests fail if the local schema adds unsupported keywords.
Diagnostics follow schema field/array order; unexpected object keys are sorted.

Future reviewed source families can be registered without a version change:
IDs are not limited to the two current families. The checked specification
claims evidence only from those two families. Cheetah and BurnSim need reviewed
examples before coverage is added. Burn rate/time are future coverage ideas,
not observed CEA/EXPLO5 outputs or currently formalized requirements.

Run from the repository root:

```text
node validation/references/check-parameter-coverage.mjs validation/references/parameter-coverage.json
node --test validation/references/parameter-coverage.test.mjs
```

Checker success means metadata-contract validity only, not scientific validation.
Invalid JSON or metadata produces stderr, non-zero exit, and no success stdout.
