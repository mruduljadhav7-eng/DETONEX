---
name: Python dependency installer side effects
description: Managed dependency installation can leave unrelated workspace configuration behind after a failed resolution.
---

When a managed Python package installation fails, inspect the workspace configuration before retrying or accepting the failure.

**Why:** A failed resolution can add broad package-source mappings and native-library declarations unrelated to the requested dependency, which complicates subsequent resolution and changes the runtime environment without delivering the requested upgrade.

**How to apply:** Check the project manifest and environment configuration immediately after a failed managed install. Revert unrelated additions through the approved configuration workflow, then prefer a lockfile-only transitive upgrade when the declared direct dependencies do not need to change.