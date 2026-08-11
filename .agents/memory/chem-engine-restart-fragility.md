---
name: Chemistry Engine restart fragility
description: This sandbox runs at ~150-200MB free RAM at steady state once Chemistry Engine's reaction DB is warm; restarts of it (or of anything else) can crash it or other services.
---

Chemistry Engine (`services/chem-engine`) loads its full reaction/precedent database into memory (~5.2GB RSS), leaving the whole sandbox at only ~150-200MB free RAM once warm. This is expected steady state, not a bug — but it means:

- Any restart of Chemistry Engine goes through a multi-minute warm-up window with elevated memory churn; it can fail/crash mid-warm-up for reasons that look unrelated to what you're doing (observed it die during otherwise-idle `sleep`, and during a concurrent api-server restart).
- Restarting two services around the same time (e.g. Chemistry Engine + another workflow) is more likely to trigger a crash than restarting them sequentially with a wait in between.

**How to apply:** after restarting Chemistry Engine, poll `GET http://localhost:8090/admin/cache-status` and `free -h` until `ready:true` / memory stabilizes before doing other memory-sensitive work (other restarts, `tsc` typechecks, etc.). If it fails, just restart it again — this has resolved every time so far. Do not attempt to fix Chemistry Engine's memory footprint itself unless a task explicitly asks for it — it's a known, accepted tradeoff of keeping the reaction DB fully in-memory.
