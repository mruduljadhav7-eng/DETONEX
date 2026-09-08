---
name: Dependency audit scanner quirks
description: Non-obvious behaviors of runDependencyAudit worth knowing before trusting a "still vulnerable" result at face value.
---

## Stale/unexplained findings can outlive a verified-fixed environment
`runDependencyAudit()` can keep reporting a vulnerable package+version (e.g. a Python package at an old version) even after every discoverable Python interpreter on the box (`which -a python3`, `.pythonlibs`, Nix-provided ones) reports only the patched version, and no `pyproject.toml`/`requirements*.txt`/`*.lock` file anywhere in the repo pins the old version. Root cause not found in one session (ruled out: duplicate venvs, Nix-store-bundled copies, per-service lockfiles, git-HEAD-vs-workdir caching — the latter ruled out because sibling packages fixed via the *same uncommitted* lockfile file cleared correctly).

**Why:** wastes significant time chasing a fix that already exists; important not to conclude the fix is wrong just because the scanner still flags it.

**How to apply:** before spending more than ~10-15 min re-chasing a single stubborn audit entry, do a direct install-state check (import the module in every discoverable interpreter, grep the whole repo for the exact version string) and if the real environment is clean, document the discrepancy for the user rather than continuing to guess at scanner internals.

## Scanner reads more than the "real" lockfiles
An old unused file like `attached_assets/requirements_*.txt` (not referenced by any code) with a stale pinned version can independently trigger an audit finding even though the actual project dependencies (uv.lock/pyproject.toml) are already fixed. Grep the whole repo (not just the obvious manifest) for the flagged package name before concluding a fix didn't take effect.
