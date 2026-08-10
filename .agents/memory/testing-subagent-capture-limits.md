---
name: Testing subagent screenshot capture — limits and escalation
description: How to actually get a persisted image file from a testing-subagent browser session, and when to stop retrying if the environment is unstable.
---

## Getting real files out of a tester's browser session

`viewImage({ id })` on a tester's screenshot evidence is **display-only** — it injects the
image into the agent's own vision context for inspection, and does not return bytes, a
data URL, or anything else usable in code. There is no documented way to extract raw
image bytes from screenshot evidence after the fact.

If a task needs an actual image *file* embedded somewhere (e.g. a real UI screenshot in a
marketing artifact), the only reliable path found so far is to explicitly instruct the
testing subagent, in its task prompt, to persist the image itself: ask it to use
Playwright's `page.screenshot({ path: '<workspace-relative-path>' })` (or
`element.screenshot({ path })` scoped to a specific element for a tight crop) to write
directly into the shared workspace filesystem, since the tester runs in the same
container. Then verify the file landed with a normal shell `ls`/size check — do not trust
the tester's self-report alone.

**How to apply:** when a deliverable needs a genuine interactive-state screenshot (not a
static page my own non-interactive `Screenshot` tool could take), write the file-save
instruction into the test plan from the start rather than discovering the gap after the
fact.

## When to stop retrying due to environment instability

If the workspace shows repeated full resets (all workflows drop to "not started"
independent of anything you did) and the testing subagent fails multiple times with a
genuine `"internal"` / "Replit infrastructure issue" error (as opposed to a real app bug
or a clear test-plan mistake), that is a container-level problem, not something a
differently-worded task prompt will fix.

**Why:** in one session the container reset at least 6 times over roughly an hour, each
reset killing in-flight tester browser sessions. Retrying the same dispatch pattern
immediately after each reset produced the same infra error every time; only the very
first attempt (before the instability started) made real progress. Continuing to retry
silently burns the user's compute/money without telling them why progress has stalled,
and shipping placeholder content as if it were the real deliverable to avoid admitting
the block would be dishonest.

**How to apply:** after a handful of genuinely different attempts (fresh dispatch,
follow-up, retried after confirming backend health, spaced out in time) all fail the same
infra way, stop. Do the maximum possible non-runtime-dependent work in the meantime (pure
file edits/layout), then report the concrete pattern (attempt count, error type, reset
evidence) to the user and ask how they want to proceed, instead of either looping
indefinitely or quietly substituting placeholders for a requirement the user was explicit
about (e.g. "real screenshots").
