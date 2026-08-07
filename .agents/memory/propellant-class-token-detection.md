---
name: Propellant-class token detection
description: Snake_case propellant-class ids must register every underscore-split token, not just the joined form, or detection silently falls through to the wrong code path.
---

`_detect_propellant_class` (and similar classifiers) in `services/ballistics-engine/app/services/thermochem.py` tokenize a class id like `"melt_cast"` by splitting on `_`, producing `{"melt", "cast"}` — not the joined string `"meltcast"`. If a detection set only lists the joined form, the split tokens never match and detection silently falls through to the default code path (e.g. running RocketCEA instead of the correct not-applicable short-circuit for a non-gas-generating class).

**Why:** This caused a real bug — `melt_cast` propellants skipped their required not-applicable short-circuit and got scored with fabricated RocketCEA output instead. The failure was silent (no exception, just wrong numbers) because the fallback path is valid code, just the wrong one.

**How to apply:** When adding or auditing a new snake_case propellant-class id anywhere it's matched by token/substring logic, verify *every* underscore-split token is registered in the relevant detection set — not just the concatenated or joined form. Add a regression test asserting the specific class resolves to the correct code path.
