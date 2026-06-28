#!/usr/bin/env node
/**
 * check-offline-compliance.mjs
 *
 * Post-build offline compliance guard.  Walks the Vite dist directory and
 * exits with code 1 if any file contains a reference to a third-party CDN
 * hostname — fonts, scripts, or stylesheets alike.  Intended to be chained
 * from the chem-lab build script and from the desktop build .bat files so
 * CDN regressions are caught before packaging.
 *
 * Covered hostnames:
 *   fonts.googleapis.com  — Google Fonts CSS
 *   fonts.gstatic.com     — Google Fonts static assets
 *   cdnjs.cloudflare.com  — Cloudflare CDN library hosting
 *   unpkg.com             — npm package CDN
 *   jsdelivr.net          — jsDelivr CDN
 *   cdn.skypack.dev       — Skypack module CDN
 *
 * Usage (from workspace root):
 *   node scripts/check-offline-compliance.mjs <dist-dir>
 *
 * Usage (from chem-lab dir, via package.json build script):
 *   node ../../scripts/check-offline-compliance.mjs dist/public
 */

import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";

const CDN_PATTERNS = [
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "cdnjs.cloudflare.com",
  "unpkg.com",
  "jsdelivr.net",
  "cdn.skypack.dev",
];

const EXTENSIONS = /\.(js|mjs|cjs|css|html)$/;

const distDir = process.argv[2] || "dist/public";

async function* walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(full);
    } else if (entry.isFile() && EXTENSIONS.test(entry.name)) {
      yield full;
    }
  }
}

async function main() {
  try {
    await stat(distDir);
  } catch {
    console.error(`[cdn-guard] ERROR: directory not found: ${distDir}`);
    process.exit(1);
  }

  let violations = 0;

  for await (const file of walk(distDir)) {
    const content = await readFile(file, "utf8");
    for (const pattern of CDN_PATTERNS) {
      if (content.includes(pattern)) {
        console.error(`[cdn-guard] FAIL  ${file}`);
        console.error(`             ↳ contains: "${pattern}"`);
        violations++;
      }
    }
  }

  if (violations > 0) {
    console.error(
      `\n[cdn-guard] ${violations} external CDN reference(s) found — build blocked.`,
    );
    console.error(
      "  All scripts, stylesheets, and fonts must be bundled locally.\n" +
      "  Remove any CDN @import / <script src> references and ensure\n" +
      "  all third-party libraries are installed via npm/pnpm.\n",
    );
    process.exit(1);
  }

  console.log(`[cdn-guard] OK — no external CDN references in ${distDir}`);
}

main().catch((err) => {
  console.error("[cdn-guard] Unexpected error:", err);
  process.exit(1);
});
