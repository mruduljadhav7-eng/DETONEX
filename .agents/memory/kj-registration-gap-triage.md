---
name: KJ-registration gap triage convention
description: How to decide whether an unregistered detonating-role compound should get real KJ params or be allowlisted, and why reactants.json literature data for obscure primaries is unreliable.
---

## The problem
`audit_detonation_registration.py` flags every detonating-role compound with no `_KJ_PARAMS`/`_CHNO_FORMULA`/`_HF_KJ_MOL` entry — it silently skips the Kamlet-Jacobs/Gibbs path at runtime otherwise. For obscure/exotic primaries and blends, the literature data backing a fix is inconsistently reliable: missing ΔHf°, "(est.)"-flagged values, undefined formulas, or outright implausible values (e.g. an azide with a strongly negative ΔHf°, which is chemically wrong — azides are typically endothermic).

## Triage convention
Only register real KJ parameters (N/M/Q from a worked decomposition) when ALL of these hold:
- A real, single-compound chemical formula exists (not "N/A", not a blend/mixture placeholder)
- ΔHf° or heat-of-explosion comes from a genuine literature source, not an implausible or estimate-flagged value
- The decomposition stoichiometry is simple enough to derive defensibly (show the worked calculation in a code comment)

Otherwise, allowlist the entry in `KJ_GAP_ACCEPTED` (mirrors `PLACEHOLDER_ACCEPTED`/`CHNO_GAP_ACCEPTED`/`HF_GAP_ACCEPTED`) with one of four reason tags:
- `no_defined_composition` — blend/mixture with no single formula (e.g. black powder, dynamite, ANFO variants)
- `formula_undefined_in_db` — named single compound but formula field is "N/A"
- `kj_model_incompatible` — real formula but ~zero gaseous decomposition products (e.g. metal acetylides), so the KJ correlation doesn't apply
- `unreliable_source_data` — real formula but no verifiable/consistent ΔHf° or Q (includes at least one likely copy-paste error: Barium azide's stored ΔHf° is implausible for an azide)

**Why:** fabricating plausible-looking parameters for compounds without solid backing would produce confident-looking but wrong D/P/JWL numbers — worse than the current silent-skip, which at least surfaces as a visible warning. An explicit allowlist with a reason keeps the audit gate CRITICAL-clean while being honest about what's unresolved.

**How to apply:** when the audit's "no KJ params" list grows (new component added to `components_data.py` with a detonating role), triage each new entry into "register" vs one of the four allowlist reasons — don't leave it untriaged, since untriaged entries are a CRITICAL gate failure by design (added under task #898 to prevent silent recurrence of a 40-entry pile-up).
