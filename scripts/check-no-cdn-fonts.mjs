#!/usr/bin/env node
/**
 * check-no-cdn-fonts.mjs
 *
 * Post-build CDN font guard.  Walks the Vite dist directory and exits with
 * code 1 if any file contains a reference to fonts.googleapis.com or
 * fonts.gstatic.com.  Intended to be chained from the chem-lab build script
 * and from the desktop build .bat files so CDN regressions are caught before
 * packaging.
 *
 * Usage (from workspace root):
 *   node scripts/check-no-cdn-fonts.mjs <dist-dir>
 *
 * Usage (from chem-lab dir, via package.json build script):
 *   node ../../scripts/check-no-cdn-fonts.mjs dist/public
 */

import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";

const CDN_PATTERNS = [
  "fonts.googleapis.com",
  "fonts.gstatic.com",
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
      `\n[cdn-guard] ${violations} CDN font reference(s) found — build blocked.`,
    );
    console.error(
      "  Remove all @import url(https://fonts.googleapis.com/...) lines and\n" +
      "  ensure all fonts are bundled via @fontsource/* before packaging.\n",
    );
    process.exit(1);
  }

  console.log(`[cdn-guard] OK — no CDN font references in ${distDir}`);
}

main().catch((err) => {
  console.error("[cdn-guard] Unexpected error:", err);
  process.exit(1);
});
