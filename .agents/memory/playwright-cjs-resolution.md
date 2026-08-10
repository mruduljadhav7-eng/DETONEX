---
name: Resolving the Playwright package from ad-hoc scripts in this pnpm monorepo
description: Bare `require('playwright')` fails from a /tmp or non-package script on Node 24 in this environment, even with NODE_PATH set.
---

Playwright (browsers + package) is present in the monorepo's pnpm store but is
not a plain global binary, and a bare `require('playwright')` from a script
outside any package directory (e.g. under `/tmp`) fails to resolve on Node 24
even with `NODE_PATH` set.

**Workable patterns:**
- Place the ad-hoc script inside an existing package directory that already
  has `playwright` resolvable from its `node_modules` (e.g. drop a temp
  `.cjs` file inside an artifact dir that depends on it, or one that shares
  the workspace root `node_modules`), OR
- `require()` the fully-qualified absolute path directly into the pnpm store,
  e.g. `require('/<workspace>/node_modules/.pnpm/playwright@<version>/node_modules/playwright/index.js')`.

If the Chromium browser binary itself isn't installed yet, run
`pnpm exec playwright install chromium` (plain, without `--with-deps` — that
flag tries to `apt-get` system packages which fails/isn't needed on this
Nix-based environment; plain `install chromium` downloads to a local
`.cache/ms-playwright` inside the workspace and works fine).

**Always delete any ad-hoc diagnostic scripts placed inside a real package
directory (e.g. `artifacts/<name>/tmp-*.cjs`) once done** — they are not part
of that artifact's product and must not be left behind.
