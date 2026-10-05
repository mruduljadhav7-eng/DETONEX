# Controlled N2 NASA7 provenance registry

`n2-nasa7-g8-02.json` identifies the existing embedded N2 coefficient tuple in
`app/services/thermo_nasa7.py`. It is a provenance record, not a scientific
dataset replacement, reference case, recorded output, comparison context, or benchmark result.
The record is not consumed by the solver or comparison gate.

## Structural relocation

Checkpoint 60A.5 moves the complete executable NASA7 table and entropy helper
into `services/ballistics-engine/app/services/thermo_nasa7.py`. The constants,
coefficient tokens, equations, operation order, fallback behavior, and branch
rules are unchanged. BKW and detonation retain their existing names through
imports; the table and its compatibility aliases reference one dictionary.
The neutral module has a pure import boundary: it does not load BKW,
detonation, NumPy, application state, or reactant data and does not calculate
properties during import.

This is a structural move only. Provenance uncertainties remain unresolved,
and the refactor authorizes no numerical comparison.

## Evidence and unresolved questions

The exact DETONEX coefficient tuple is reproducibly identified by the tests:
they read the actual `_NASA7["N2"]` table without importing Python services or
evaluating any thermodynamic property. Table storage is `(high, low)`; each
tuple is ordered `a1` through `a7`.

Checkpoint 60B.2A preserves the public documentary evidence established by
60B.2. The existing record structure is unchanged: `external_matches` holds the
Cantera revision, `original_source.notes` holds the published attribution, and
`standard_pressure.evidence` and `limitations` retain the qualified conventions.
`documentary_attributions` continues to describe only local repository comments.
No new fields, schema, or runtime behavior are introduced.

### Published coefficient record

Burcat and Ruscic's *Third Millennium Ideal Gas and Condensed Phase
Thermochemical Database for Combustion with Updates from Active Thermochemical
Tables*, ANL-05/20 / TAE 960 (2005), Table 4, printed page 259, publishes all
fourteen matching N2 coefficients, CAS `7727-37-9`, `G 8/02`, and `REF=TSIV`.
The latter annotation accompanies formation enthalpy; it does not establish the
entropy baseline. The report's legend attributes `G(L)` to NASA Glenn, formerly
Lewis. [Public report](https://publications.anl.gov/anlpubs/2005/07/53802.pdf).

This establishes published-record attribution only. Original source lineage,
the exact original NASA release, and DETONEX acquisition history remain
unresolved. It establishes neither entropy baseline identity nor NIST dataset
identity. The repository's McBride/Gordon and NIST-JANAF comments remain general
attributions, not exact source-record mappings.

### Pinned public representation

The official `Cantera/cantera` release `v3.2.0`, commit
`4a8358eb80cfeb50474386b5f9ec0b3a83519889`, contains the exact public representation
in `data/SiF4_NH3_mec.yaml`: N2, NASA7, note `G8/02`, temperature boundaries
200/1000/6000 K, and both matching coefficient arrays.
[Pinned source](https://github.com/Cantera/cantera/blob/4a8358eb80cfeb50474386b5f9ec0b3a83519889/data/SiF4_NH3_mec.yaml).

`external_exact_numerical_match` establishes coefficient identity only.
Cantera is not established as the original source or DETONEX acquisition source;
its default reference pressure is not inherited by DETONEX. The tests check the
preserved 60B.2 evidence offline; they do not fetch or execute external sources.
This checkpoint performs no new scientific comparison.

### State and sign qualification

The embedded record's exact standard pressure remains `unresolved`, with null
established value and unit. Complete standard-state definition and entropy
reference-state definition remain unresolved.

[NASA TM-4513 (1993)](https://ntrs.nasa.gov/api/citations/19940013151/downloads/19940013151.pdf)
and [NASA/TP-2002-211556 (2002)](https://ntrs.nasa.gov/api/citations/20020085330/downloads/20020085330.pdf)
provide family-level standard-state and thermodynamic conventions, including
gaseous standard states at 1 bar. Neither report is established as the exact
two-region NASA7 tuple source. The [Cantera 3.2 YAML convention](https://cantera.org/3.2/yaml/species.html)
defaults omitted `reference-pressure` to 1 atm. Neither pressure can be assigned
to this DETONEX record on the evidence established by 60B.2.

Reaction-direction / heat-release sign convention is not applicable to this
single-species standard molar entropy quantity. This is the narrow 60B.2 audit
qualification of the helper's documented standard entropy and the
[published NASA7 entropy expression, equation 3 (introduction revised April 2017)](https://respecth.elte.hu/burcat/Introduction%202005_.pdf).
It does not resolve pressure, standard-state pressure, entropy baseline, or
reference state. Recorded-output metadata remains unchanged.

Comparison-case association and scientific comparison eligibility remain not
established. Accuracy remains unestablished; no accuracy claim is made. Listing
NIST case files in the registry does not associate an execution with those cases.

## Dataset distinctions

- NIST Chemistry WebBook SRD 69 / Chase 1998 remains a separate dataset. The
  existing NIST cases declare a 1-bar gas standard state and molecular weight
  of 28.0134 g/mol. Those declarations are reference metadata, not calculated
  values or labels inherited by the embedded DETONEX record. Equivalence is
  `not_established`.
- The official Cantera `data/nasa_gas.yaml` N2 record is
  `not_equal_to_current_record`: its supplied low-temperature `a7` is
  `2.96747468`, while DETONEX contains `2.96747038`. No superiority is implied.
- Exact identity with the canonical NASA Glenn 2002 CEA dataset is
  `not_established`.

## Breakpoint behavior

The table declares low coefficients for 200-1000 K and high coefficients for
1000-6000 K, with a 1000 K breakpoint. Helper selection is separate:

| Helper | High tuple selected when | Tuple at exactly 1000 K |
| --- | --- | --- |
| `_nasa7_s0_J_mol_K` | `T_K > 1000.0` | Low |
| `_gibbs_mu_ideal` | `T >= 1000.0` | High |
| `_h_kj_mol` | `T >= 1000.0` | High |

The existing branches are unchanged. No continuity claim is made, and the
helpers do not enforce the table's declared temperature ranges.

## Contract and checks

For this single fixed record, strict field-set and semantic tests are sufficient;
there is no new schema framework, runtime validator, dependency, or CLI.
Unknown fields fail the tests. All 14 coefficients are checked against both the
supplied tuple and the current source table. In-memory negative tests exercise
the coefficient and provenance guards without editing source files or evaluating
properties. The provenance guards reject promotion of unresolved lineage,
pressure, reference state, NIST identity, original-source claims, and scientific
equivalence. They pin the Cantera commit and path. The baseline record comparison
permits only the three prior relocation paths and the enumerated 60B.2A metadata
changes; coefficients, model, field structure, and unrelated metadata stay fixed.

The tests pin the exact bytes of both NIST cases. They retain the original
scientific service hashes and read the pre-refactor source from Git commit
`5e4d60b9565586dd586ed0cf8aee8286d890b572`. Explicit relocation checks require
the moved definitions to remain identical and allow only the specified
deletions and compatibility imports in the original services. Python source
comparisons normalize only CRLF to LF; NIST artifact hashes cover exact bytes.
The focused Python tests also check fresh-process import isolation and exact
benign helper equivalence against the pinned implementation. These are
refactor-preservation checks, not scientific validation or accuracy evidence.
A checkout must retain that baseline Git object to run the identity checks.

```text
node --test validation/references/provenance/n2-nasa7-g8-02.test.mjs
```

No numerical comparison is authorized by this registry. No accuracy claim is
made. Passing these tests establishes the metadata contract and coefficient
identity only; it does not resolve scientific provenance or qualify a benchmark.
