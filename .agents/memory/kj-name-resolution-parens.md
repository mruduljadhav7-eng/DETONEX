---
name: KJ name resolution — primary names resolve via alias-graph BFS
description: How _resolve_kj handles paren/locant-qualified primary DB names; what breaks if the alias map or ambiguity guard is bypassed
---

# KJ resolution for paren/locant-qualified DB names

**Rule:** `_resolve_kj()` in detonation.py normalises only spaces/hyphens (parentheses KEPT), tries exact + two prefix passes, then falls back to a bounded BFS (depth 3, cycle-guarded) over `_KJ_ALIAS_MAP` — a reactants.json map of normalised primary name → that entry's aliases, excluding `_AMBIGUOUS_ALIAS_NORMS`. Chains like "Nano-RDX (ultra-fine)" → "nano RDX" (itself a duplicate row's primary) → "RDX" are why one level is not enough.

**Why:** The UI always sends the PRIMARY database name; many compounds are KJ-registered only under an alias ("BTTN", "Comp B"). Without the fallback these silently dropped out of the detonation path while an alias-based audit reported them as registered.

**How to apply:**
- The audit's `_has_kj` deliberately checks ONLY the primary name — keep it that way; it is what runtime receives.
- Ambiguous aliases are excluded from the map at build time; the two DB rows with chemically-wrong names ("4,6-Dinitroresorcinol (DDNP)", "Nitro-1,2,3-triazolone (ANTA)") are intentionally unregistered (documented KNOWN_UNRESOLVABLE in the registration-completeness tests) — runtime names them in the gate warning instead.
- `_build_kj_alias_map` swallows exceptions into an EMPTY map: a NameError from a load-order mistake silently disables the whole fallback. If primaries stop resolving, check `len(_KJ_ALIAS_MAP)` first.
- New `_KJ_PARAMS` keys: verify with `_resolve_kj(<primary DB name>)`, never with the alias.
