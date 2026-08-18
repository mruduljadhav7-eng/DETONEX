---
name: Python interpreter resolution regression
description: Bare `python`/`python3` can silently resolve to an ABI-incompatible interpreter after adding native-build Nix packages; breaks workflows, scripts, and pytest itself.
---

## The regression
Adding Nix packages with native build deps (e.g. rdkit/pyscf: cairo, eigen, libxc,
libcint, inchi, maeparser, catch2, coordgenlibs, rapidjson, xcfun) can shift what
bare `python3`/`python` resolves to on PATH — landing on a generic Nix-provided
Python (e.g. 3.12) instead of the project's pinned `.pythonlibs` interpreter
(e.g. 3.11). Compiled native extensions (pydantic_core, numpy, rdkit) are ABI-tied
to the interpreter they were built for, so this surfaces as
`ModuleNotFoundError: No module named 'numpy.core._multiarray_umath'` or similar,
in contexts that were working before — workflow commands, CI-style test-runner
shell scripts, and even `subprocess.run(["python3", ...])` calls made *from
inside* a correctly-running pytest process.

**Why:** the exact PATH resolution order depends on what's currently installed;
it is not a fixed, permanent fact about the sandbox, so a project can work for a
long time and then regress the moment a new native-dependency package is added.

**How to apply:** whenever a Python service/workflow/script starts failing with
an ABI/native-extension import error right after a package-management action
(install or uninstall), suspect interpreter resolution before suspecting the
code change:
- Fix workflow commands and shell-script invocations to call the explicit
  interpreter path (`/home/runner/workspace/.pythonlibs/bin/python3`) rather
  than bare `python`/`python3`.
- Fix any `subprocess.run([...])` call *inside* Python test/app code that
  shells out to `python3` by using `sys.executable` instead — that guarantees
  the subprocess uses the same interpreter as the parent, regardless of PATH.
- Separately: `installLanguagePackages`/`uninstallLanguagePackages` calls
  reboot ALL workflows, and a `uv sync` triggered by *any* dependency change
  can silently drop packages that were present in `.pythonlibs` but never
  declared in `pyproject.toml` (e.g. pytest installed ad hoc earlier in a
  session). If a previously-working tool now reports "No module named X",
  check whether X is an actual declared dependency; if not, add it via
  `installLanguagePackages` rather than assuming a one-off `pip install` will
  persist.
