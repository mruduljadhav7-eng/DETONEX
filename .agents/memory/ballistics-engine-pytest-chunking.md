---
name: Ballistics engine pytest suite must be chunked
description: Running the full services/ballistics-engine/tests/ suite (or backgrounding it) in one shell call is unreliable in this sandbox; split into file-list chunks run synchronously.
---

Running `python3 -m pytest tests/` for the full ballistics-engine suite (~41 files) in a single
foreground shell call frequently hits the tool's own execution timeout with zero captured output,
even though the suite does eventually pass. Backgrounding it (`nohup ... & disown`, `setsid`) is
also unreliable here — the process can vanish silently (empty log, no PID) between separate
ShellExec calls, likely because the sandbox does not preserve detached background processes
across tool-call boundaries.

**Why:** The full suite takes several minutes (BKW/Gibbs iterative solvers, golden-case harness),
which exceeds a single ShellExec timeout window, and there's no reliable way to keep a background
job alive across calls in this environment.

**How to apply:** Split `tests/*.py` into ~10-file chunks and run each chunk synchronously
(`python3 -m pytest tests/fileA.py tests/fileB.py ... -q --tb=short`) with a generous timeout
(e.g. 280s). Each chunk finishes in under a minute or two. Do this before relying on the
`engine-tests` workflow/validation step for a large change, so failures are caught chunk-by-chunk
rather than via one opaque timeout.
