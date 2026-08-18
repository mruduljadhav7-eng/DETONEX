---
name: NC bare name vs grade-qualified name
description: Always specify nitrocellulose by its %N-qualified grade name in formulations, never a bare "nitrocellulose"/"NC" string.
---

Nitrocellulose's elemental composition depends on nitration degree (%N), so
any formulation, test fixture, or default should name it by its specific
%N-qualified grade (e.g. "13.15% N"), not a bare "nitrocellulose"/"NC"
string.

**Why:** A bare, ungraded name is ambiguous about which real nitration grade
is meant, and in this engine that ambiguity showed up as a silent partial
result (detonation temperature came back null while the run still reported
success) rather than a clear error — so the grade qualifier is load-bearing,
not cosmetic.

**How to apply:** When adding or reviewing any propellant formulation
involving nitrocellulose, check that the component name carries an explicit
%N grade.
