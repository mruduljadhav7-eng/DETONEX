---
name: Time-based asymptotic progress bar for coarse SSE stages
description: Pattern for showing a smooth determinate progress bar/ETA when the backend only emits a few discrete stage-change events (no fine-grained percentage).
---

When a long-running SSE flow only reports a handful of discrete stage transitions (e.g. `physics` → `ai` → `evaluating`) with no fine-grained percentage — and rearchitecting the dominant step (e.g. a single LLM completion) to stream token-level progress is out of scope — drive the progress bar from elapsed time instead:

- Assign each stage a "typical duration" weight (seconds), sized roughly proportional to how long it actually takes; the dominant stage gets the largest weight.
- Within the *current* stage, compute `fraction = elapsedInStage / (elapsedInStage + typicalDuration)`. This asymptotically approaches but never reaches 100%, so the bar keeps creeping forward even if the stage runs far longer than typical, and never has to jump backward or freeze.
- Overall percent = (sum of completed stages' typical weights + fraction × current stage's typical weight) / total typical weight, clamped to a max like 99% until the real "done" event arrives.
- If a stage *does* have exact progress available cheaply (e.g. wrapping a `Promise.all` to report `N of M` items as each resolves), prefer that over the time-based guess for that stage only — mix exact and estimated stages freely.
- Add a "running long" degraded state (e.g. total elapsed > 1.5× total typical) that swaps the ETA text for a neutral "taking longer than usual" message instead of showing a misleading countdown.
- Drive the animation with a client-side `setInterval` tick (~250ms) while loading, not just on server SSE events, so the bar visibly creeps between infrequent server messages.
- Log per-stage durations server-side (`elapsed_ms` per stage) even if you don't have time to calibrate the typical-duration constants precisely — it's cheap and lets a future pass tune them against real traffic instead of a one-off code-comment estimate.

**Why:** avoids rearchitecting a slow, unstreamed backend call just to get a progress bar, while still giving users a bar that reads as "alive" and an ETA that degrades honestly instead of lying when a run is abnormally slow.

**How to apply:** any UI that shows progress for a multi-stage async operation where only stage-change (not percentage) events are available from the server, and streaming the dominant step is explicitly out of scope.
