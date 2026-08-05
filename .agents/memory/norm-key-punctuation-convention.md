---
name: _norm() key punctuation convention in detonation.py
description: Hand-curated override dict keys (_CHNO_FORMULA, _BINDER_DHF_KJ_G) must match _norm()'s current stripping rules exactly, or they silently stop matching.
---

## The rule
In `services/ballistics-engine/app/services/detonation.py`, several large hand-curated
override dicts (`_CHNO_FORMULA`, `_BINDER_DHF_KJ_G`, and similar name→value tables) are
keyed by `_norm(name)`. Every literal key written into these dicts must be written as
if it had already passed through the **current** `_norm()` implementation — not through
whatever `_norm()` used to strip in an earlier version of the file.

**Why:** `_norm()` was extended once already (to also strip parentheses, since a
database canonical name like `"Polyurethane (generic)"` didn't match a hand-typed key
`"polyurethanegeneric"`). Several dozen existing dict keys had been hand-typed to match
the *old* `_norm()` output and still contained literal `(`, `)` characters (e.g.
`"nitrocellulose(12.0%n)"`, `"kerosene(rp1)"`, `"ctpb(r45ctpb)"`). Extending `_norm()`
without also rewriting those keys broke every one of them silently — the override
stopped firing and the component fell back to being treated as chemically inert, with
no error, only a resurfaced "could not be resolved" warning downstream. A quick unit
test on `_norm()` alone did not catch this; only running the full existing test suite
(which mock-patches specific literal key strings) surfaced it.

**How to apply:** Any time `_norm()`'s stripping logic changes, grep the file for `"[^"]*[({]` (or the newly-stripped character) across every override dict keyed by `_norm()`,
and rewrite every matching key to drop that punctuation too. Then run the full engine
test suite (`bash scripts/run-engine-tests.sh`), not just a targeted test file — tests
elsewhere (e.g. `tests/test_kj_diluent_decomposition.py`) hardcode literal dict keys via
`mock.patch` and will only catch a stale key if actually executed.
