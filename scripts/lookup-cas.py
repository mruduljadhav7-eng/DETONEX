#!/usr/bin/env python3
"""
Look up CAS Registry Numbers from the NIST Chemistry WebBook by compound name.

Usage
-----
  # Look up a single compound name and print its CAS:
  python3 scripts/lookup-cas.py "RDX"
  python3 scripts/lookup-cas.py "Ammonium perchlorate"

  # Preview which null-CAS entries in reactants.yaml would be filled:
  python3 scripts/lookup-cas.py --fill --dry-run

  # Fill null-CAS entries and write back to reactants.yaml:
  python3 scripts/lookup-cas.py --fill

  # Also attempt to fill entries currently marked "no CAS"
  # (use this when you suspect a compound now has a registered CAS):
  python3 scripts/lookup-cas.py --fill --include-no-cas --dry-run

NIST WebBook
------------
Queries https://webbook.nist.gov/cgi/cbook.cgi?Name=<name>&Units=SI.
A polite 0.5 s delay is inserted between requests.

If NIST returns a disambiguation page (multiple matches) or no match at all,
the entry is left unchanged and a warning is printed.

After running --fill, rebuild the JSON sidecars:
  python3 scripts/build-reactants-json.py

Run from the workspace root:
  python3 scripts/lookup-cas.py --fill --dry-run
"""

from __future__ import annotations

import argparse
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
YAML_SRC = ROOT / "services" / "ballistics-engine" / "data" / "reactants.yaml"

NIST_BASE = "https://webbook.nist.gov/cgi/cbook.cgi"
REQUEST_DELAY_S = 0.5  # be polite to NIST servers

CAS_PATTERN = re.compile(r"\d{1,7}-\d{2}-\d")


# ── NIST WebBook helpers ───────────────────────────────────────────────────────

def _fetch_nist(name: str) -> str | None:
    """Fetch the NIST WebBook page for *name*.  Returns page HTML or None on error."""
    params = urllib.parse.urlencode({"Name": name, "Units": "SI"})
    url = f"{NIST_BASE}?{params}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "DetonexCASLookup/1.0 (+scripts/lookup-cas.py; NIST data use)"},
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.read().decode("utf-8", errors="replace")
    except Exception as exc:
        print(f"  WARNING: network error for {name!r}: {exc}", file=sys.stderr)
        return None


def lookup_cas(name: str, verbose: bool = True) -> str | None:
    """
    Return the CAS RN for *name* from NIST WebBook, or None if not found.

    None is returned (and a warning printed when verbose=True) in these cases:
    - Network error
    - NIST "Name Not Found" page
    - Disambiguation page (multiple matches — narrow the name and try again)
    - CAS absent from the compound page (rare; no registered number)
    """
    html = _fetch_nist(name)
    if html is None:
        return None

    # ── Not found ─────────────────────────────────────────────────────────────
    if "Name Not Found" in html:
        if verbose:
            print(f"  INFO: NIST has no entry for {name!r}.", file=sys.stderr)
        return None

    # ── Disambiguation: NIST lists several candidates ─────────────────────────
    # The disambiguation page title is "Search Results" and contains a list of
    # compound links rather than a single compound data page.
    if re.search(r"<title>\s*Search Results", html, re.IGNORECASE):
        if verbose:
            print(
                f"  INFO: NIST returned multiple matches for {name!r}. "
                "Try a more specific name (e.g. include the IUPAC name or formula).",
                file=sys.stderr,
            )
        return None

    # ── Extract CAS RN ────────────────────────────────────────────────────────
    # Typical NIST markup:
    #   <li><strong>CAS Registry Number:</strong> 121-82-4</li>
    # The </strong> tag sits between "Number:" and the CAS digits, so we use
    # re.DOTALL + a non-greedy .*? to skip over any intervening HTML tags.
    m = re.search(
        r"CAS Registry Number:.*?(" + CAS_PATTERN.pattern + ")",
        html,
        re.DOTALL | re.IGNORECASE,
    )
    if m:
        return m.group(1)

    if verbose:
        print(
            f"  INFO: NIST page found for {name!r} but contains no CAS Registry Number "
            "(compound may be a mixture, polymer, or unregistered substance).",
            file=sys.stderr,
        )
    return None


# ── YAML helpers ──────────────────────────────────────────────────────────────

def _load_yaml_entries(path: Path) -> list[dict]:
    """Parse *path* with PyYAML and return the list of reactant dicts."""
    try:
        import yaml  # type: ignore[import]
    except ImportError:
        print("ERROR: PyYAML not installed — run: pip install pyyaml", file=sys.stderr)
        sys.exit(1)
    with path.open(encoding="utf-8") as fh:
        data = yaml.safe_load(fh)
    if not isinstance(data, list):
        print("ERROR: YAML root must be a list of reactant entries.", file=sys.stderr)
        sys.exit(1)
    return data


def _patch_cas_in_text(text: str, entry_name: str, new_cas: str) -> str:
    """
    Replace ``cas: null`` with ``cas: "<new_cas>"`` inside the entry block
    named *entry_name*, leaving all other text (including comments) unchanged.
    """
    # Locate the entry by its name line.  Names may contain special YAML chars
    # so we search for the exact string rather than parsing.
    needle = f"\n- name: {entry_name}\n"
    pos = text.find(needle)
    if pos == -1:
        # Try at start of file (first entry has no leading newline)
        needle_sof = f"- name: {entry_name}\n"
        if text.startswith(needle_sof):
            pos = 0
            needle = needle_sof
        else:
            return text  # entry not found — leave unchanged

    # Slice the entry block (from its start up to the next "- name:" marker)
    block_start = pos + len(needle) - (0 if pos == 0 else 1)
    # Find the next top-level list item
    next_item = text.find("\n- name:", block_start)
    if next_item == -1:
        block_end = len(text)
    else:
        block_end = next_item

    block = text[block_start:block_end]
    # Replace the first `cas: null` within this block only
    patched_block = re.sub(r"(  cas:) null\b", f'\\1 "{new_cas}"', block, count=1)
    return text[:block_start] + patched_block + text[block_end:]


# ── Main ──────────────────────────────────────────────────────────────────────

def main() -> None:
    parser = argparse.ArgumentParser(
        description="Look up CAS numbers from NIST WebBook for reactants.yaml.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=(
            "Examples:\n"
            "  python3 scripts/lookup-cas.py 'RDX'\n"
            "  python3 scripts/lookup-cas.py --fill --dry-run\n"
            "  python3 scripts/lookup-cas.py --fill --include-no-cas\n"
        ),
    )
    parser.add_argument(
        "name",
        nargs="?",
        help="Compound name for a single lookup (omit to use --fill mode).",
    )
    parser.add_argument(
        "--fill",
        action="store_true",
        help="Look up and fill all null-CAS entries in reactants.yaml.",
    )
    parser.add_argument(
        "--include-no-cas",
        action="store_true",
        help='Also attempt to fill entries whose CAS is currently "no CAS".',
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Show what would be changed without writing to disk (implies --fill).",
    )
    args = parser.parse_args()

    if args.dry_run:
        args.fill = True

    # ── Single-name mode ───────────────────────────────────────────────────────
    if args.name and not args.fill:
        print(f"Looking up {args.name!r} on NIST WebBook …")
        cas = lookup_cas(args.name, verbose=True)
        if cas:
            print(f"  CAS: {cas}")
        else:
            print("  No CAS found — check the name or look up manually on webbook.nist.gov")
        return

    if not args.fill:
        parser.print_help()
        sys.exit(0)

    # ── Fill mode ─────────────────────────────────────────────────────────────
    if not YAML_SRC.exists():
        print(f"ERROR: {YAML_SRC} not found.", file=sys.stderr)
        sys.exit(1)

    entries = _load_yaml_entries(YAML_SRC)

    candidates: list[str] = []
    for entry in entries:
        name = entry.get("name")
        cas_val = entry.get("cas")
        if not isinstance(name, str):
            continue
        if cas_val is None:
            candidates.append(name)
        elif args.include_no_cas and cas_val == "no CAS":
            candidates.append(name)

    if not candidates:
        qualifier = " (or \"no CAS\")" if args.include_no_cas else ""
        print(f"No null-CAS{qualifier} entries found — nothing to fill.")
        return

    print(f"Found {len(candidates)} entr{'y' if len(candidates)==1 else 'ies'} to look up:\n")
    for n in candidates:
        print(f"  - {n}")
    print()

    if args.dry_run:
        print("[dry-run] Querying NIST (no file will be written) …\n")
    else:
        print("Querying NIST …\n")

    yaml_text = YAML_SRC.read_text(encoding="utf-8")
    filled: list[tuple[str, str]] = []
    not_found: list[str] = []

    for compound_name in candidates:
        print(f"  {compound_name!r} … ", end="", flush=True)
        cas = lookup_cas(compound_name, verbose=False)
        time.sleep(REQUEST_DELAY_S)

        if cas:
            print(f"→ {cas}")
            if not args.dry_run:
                yaml_text = _patch_cas_in_text(yaml_text, compound_name, cas)
            filled.append((compound_name, cas))
        else:
            print("→ not found")
            not_found.append(compound_name)

    print(f"\nResults: {len(filled)} found, {len(not_found)} not found.")

    if not_found:
        print("\nNot found (manual lookup required — check webbook.nist.gov):")
        for n in not_found:
            print(f"  - {n}")

    if args.dry_run:
        if filled:
            print("\n[dry-run] Would write the following CAS updates:")
            for compound_name, cas in filled:
                print(f"  {compound_name!r}  →  {cas}")
            print("\nRe-run without --dry-run to apply, then rebuild JSON sidecars:")
            print("  python3 scripts/build-reactants-json.py")
        else:
            print("\n[dry-run] No CAS numbers found — no changes would be made.")
        return

    if filled:
        YAML_SRC.write_text(yaml_text, encoding="utf-8")
        print(f"\nWrote {len(filled)} CAS update(s) → {YAML_SRC.relative_to(ROOT)}")
        print("\nRemember to rebuild the JSON sidecars:")
        print("  python3 scripts/build-reactants-json.py")
    else:
        print("\nNo changes written.")


if __name__ == "__main__":
    main()
