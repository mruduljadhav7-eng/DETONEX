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

The externally verified facts supplied by the user for checkpoint 60A.2 identify
an exact public numerical match in the official `Cantera/cantera` repository:
`data/SiF4_NH3_mec.yaml`, species `N2`, model `NASA7`, note `G8/02`, with
temperature boundaries 200, 1000, and 6000 K. Cantera is an independent public
code repository containing an exact numerical representation of this record.
No external file was fetched, vendored, or executed. No external commit/revision
was supplied, so the registry leaves it null. These tests check the supplied
documentary facts, not the current contents of a remote repository.

`external_exact_numerical_match` does not establish original scientific
authorship or the source of the DETONEX copy. Original-source provenance remains
`unresolved`. The repository's combined McBride/Gordon and NIST-JANAF source
comments are general attributions, not exact source-record mappings. `G8/02`
is the external record's note, not a newly established DETONEX source date.

The DETONEX embedded record's standard pressure also remains `unresolved`, with
null established value and unit. The supplied documentary facts distinguish
NASA Glenn 2002's gaseous standard state of 1 bar from Cantera NASA7 YAML's
default reference pressure of 1 atm when none is specified. Neither convention
can simply be assigned to this DETONEX tuple. A future adapter may document an
interpretation only after separate review.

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
the coefficient guard without editing source files or evaluating properties.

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
