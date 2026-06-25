import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Search, X, Download, ChevronUp, ChevronDown, ChevronsUpDown,
  Database, AlertTriangle, Loader2, Filter,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useShell } from "@/components/shell/AppShell";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ReactantEntry {
  name: string;
  cas: string | null;
  formula: string | null;
  hf_kj_mol: number | null;
  density_g_cm3: number | null;
  oxygen_balance_pct: number | null;
  class: string | null;
  sources: string[];
}

type SortKey = "name" | "class" | "formula" | "cas" | "hf_kj_mol" | "density_g_cm3" | "oxygen_balance_pct" | "sources";
type SortDir = "asc" | "desc";

// ── Constants ─────────────────────────────────────────────────────────────────

const ALL_CLASSES = [
  "HE_primary", "HE_secondary", "oxidiser", "metal_fuel", "binder",
  "plasticiser_energetic", "plasticiser_inert", "burn_rate_modifier",
  "stabiliser", "bonding_agent", "curing_agent", "nanomaterial",
  "pyrotechnic", "specialty",
];

const CLASS_LABELS: Record<string, string> = {
  HE_primary:            "HE Primary",
  HE_secondary:          "HE Secondary",
  oxidiser:              "Oxidiser",
  metal_fuel:            "Metal Fuel",
  binder:                "Binder",
  plasticiser_energetic: "Plasticiser (E)",
  plasticiser_inert:     "Plasticiser (I)",
  burn_rate_modifier:    "Burn-rate Modifier",
  stabiliser:            "Stabiliser",
  bonding_agent:         "Bonding Agent",
  curing_agent:          "Curing Agent",
  nanomaterial:          "Nanomaterial",
  pyrotechnic:           "Pyrotechnic",
  specialty:             "Specialty",
};

const CLASS_COLORS: Record<string, string> = {
  HE_primary:            "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400",
  HE_secondary:          "bg-orange-500/10 border-orange-500/30 text-orange-700 dark:text-orange-400",
  oxidiser:              "bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-400",
  metal_fuel:            "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400",
  binder:                "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400",
  plasticiser_energetic: "bg-violet-500/10 border-violet-500/30 text-violet-700 dark:text-violet-400",
  plasticiser_inert:     "bg-purple-500/10 border-purple-500/30 text-purple-700 dark:text-purple-400",
  burn_rate_modifier:    "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-400",
  stabiliser:            "bg-lime-500/10 border-lime-500/30 text-lime-700 dark:text-lime-400",
  bonding_agent:         "bg-teal-500/10 border-teal-500/30 text-teal-700 dark:text-teal-400",
  curing_agent:          "bg-cyan-500/10 border-cyan-500/30 text-cyan-700 dark:text-cyan-400",
  nanomaterial:          "bg-indigo-500/10 border-indigo-500/30 text-indigo-700 dark:text-indigo-400",
  pyrotechnic:           "bg-yellow-500/10 border-yellow-500/30 text-yellow-700 dark:text-yellow-400",
  specialty:             "bg-slate-500/10 border-slate-500/30 text-slate-700 dark:text-slate-400",
};

const COLUMNS: { key: SortKey; label: string; title: string; align: "left" | "right" | "center"; width: string }[] = [
  { key: "name",               label: "Name",       title: "Compound name",                  align: "left",   width: "w-48"  },
  { key: "class",              label: "Class",      title: "Functional class",               align: "left",   width: "w-36"  },
  { key: "formula",            label: "Formula",    title: "Molecular formula",              align: "left",   width: "w-28"  },
  { key: "cas",                label: "CAS",        title: "CAS Registry Number",            align: "left",   width: "w-24"  },
  { key: "hf_kj_mol",          label: "Hf (kJ/mol)", title: "Standard enthalpy of formation", align: "right",  width: "w-24"  },
  { key: "density_g_cm3",      label: "ρ (g/cm³)",  title: "Density at 20 °C",              align: "right",  width: "w-20"  },
  { key: "oxygen_balance_pct", label: "OB%",        title: "Oxygen balance (CO₂ basis)",     align: "right",  width: "w-16"  },
  { key: "sources",            label: "Sources",    title: "Literature sources",             align: "left",   width: "w-44"  },
];

// ── Utility ───────────────────────────────────────────────────────────────────

function normText(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9₀-₉]/g, "");
}

function fmt(v: number | null, decimals = 1, sign = false): string {
  if (v == null) return "—";
  const s = v.toFixed(decimals);
  return sign && v > 0 ? `+${s}` : s;
}

function exportCsv(rows: ReactantEntry[]) {
  const headers = ["Name", "Class", "Formula", "CAS", "Hf_kJ_mol", "Density_g_cm3", "OB_pct", "Sources"];
  const lines = [
    headers.join(","),
    ...rows.map(r => [
      JSON.stringify(r.name),
      JSON.stringify(r.class ?? ""),
      JSON.stringify(r.formula ?? ""),
      JSON.stringify(r.cas ?? ""),
      r.hf_kj_mol ?? "",
      r.density_g_cm3 ?? "",
      r.oxygen_balance_pct ?? "",
      JSON.stringify(r.sources.join("; ")),
    ].join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `detonex-reactants-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Data loading ──────────────────────────────────────────────────────────────

let _cachedAll: ReactantEntry[] | null = null;

async function loadAllReactants(base: string): Promise<ReactantEntry[]> {
  if (_cachedAll !== null) return _cachedAll;

  // Try live API first
  try {
    const resp = await fetch(`${base}/api/ballistics/database/reactants?limit=500`, { signal: AbortSignal.timeout(4000) });
    if (resp.ok) {
      const d = await resp.json();
      if (Array.isArray(d?.items) && d.items.length > 0) {
        _cachedAll = d.items as ReactantEntry[];
        return _cachedAll;
      }
    }
  } catch {
    // fall through to offline bundle
  }

  // Offline fallback — bundled public/reactants.json
  const resp = await fetch(`${base}/reactants.json`);
  const d = await resp.json();
  const items: ReactantEntry[] = Array.isArray(d)
    ? d
    : Array.isArray(d?.items)
      ? d.items
      : Array.isArray(d?.reactants)
        ? d.reactants
        : [];
  _cachedAll = items;
  return _cachedAll;
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function ReactantDatabasePage() {
  const { setStatusMessage, topOffset, bottomOffset } = useShell();

  const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");

  // ── Data state ──────────────────────────────────────────────────────────────
  const [allRows, setAllRows]       = useState<ReactantEntry[]>([]);
  const [loading, setLoading]       = useState(true);
  const [offline, setOffline]       = useState(false);
  const [error, setError]           = useState<string | null>(null);

  // ── Filter state ────────────────────────────────────────────────────────────
  const [search, setSearch]         = useState("");
  const [classFilter, setClassFilter] = useState<string>("");
  const [elementFilter, setElementFilter] = useState("");

  // ── Sort state ──────────────────────────────────────────────────────────────
  const [sortKey, setSortKey]       = useState<SortKey>("name");
  const [sortDir, setSortDir]       = useState<SortDir>("asc");

  const searchInputRef = useRef<HTMLInputElement>(null);

  // ── Load data ───────────────────────────────────────────────────────────────
  useEffect(() => {
    setLoading(true);
    setError(null);
    let isLive = true;

    const tryLoad = async () => {
      // Check if API is reachable
      let apiOk = false;
      try {
        const probe = await fetch(`${base}/api/ballistics/database/reactants?limit=1`, { signal: AbortSignal.timeout(3000) });
        apiOk = probe.ok;
      } catch { /* offline */ }

      const rows = await loadAllReactants(base);
      if (!isLive) return;
      setAllRows(rows);
      setOffline(!apiOk);
      setLoading(false);
    };

    tryLoad().catch(e => {
      if (!isLive) return;
      setError(String(e));
      setLoading(false);
    });

    return () => { isLive = false; };
  }, [base]);

  // ── Status bar ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (loading) { setStatusMessage("Loading reactant database…"); return; }
    if (error)   { setStatusMessage("Error loading database"); return; }
    setStatusMessage(offline ? "Reactant database (offline bundle)" : "Reactant database (live)");
  }, [loading, error, offline, setStatusMessage]);

  // ── Sort toggle ──────────────────────────────────────────────────────────────
  const handleSort = useCallback((key: SortKey) => {
    setSortKey(prev => {
      if (prev === key) {
        setSortDir(d => d === "asc" ? "desc" : "asc");
        return key;
      }
      setSortDir("asc");
      return key;
    });
  }, []);

  // ── Filtered + sorted rows ───────────────────────────────────────────────────
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const elem = elementFilter.trim();
    const elemNorm = elem ? (elem[0].toUpperCase() + elem.slice(1).toLowerCase()) : "";

    return allRows
      .filter(r => {
        if (classFilter && r.class !== classFilter) return false;
        if (elemNorm) {
          const formulaAscii = (r.formula ?? "").replace(/[₀-₉]/g, c => String("₀₁₂₃₄₅₆₇₈₉".indexOf(c)));
          const tokens = new Set((formulaAscii.match(/[A-Z][a-z]?/g) ?? []));
          if (!tokens.has(elemNorm)) return false;
        }
        if (!q) return true;
        const name = r.name.toLowerCase();
        const formula = (r.formula ?? "").toLowerCase();
        const cas = (r.cas ?? "").toLowerCase();
        const cls = (r.class ?? "").toLowerCase();
        return name.includes(q) || formula.includes(q) || cas.includes(q) || cls.includes(q)
          || normText(r.name).includes(normText(q));
      })
      .sort((a, b) => {
        let av: string | number | null;
        let bv: string | number | null;
        switch (sortKey) {
          case "name":               av = a.name;               bv = b.name;               break;
          case "class":              av = a.class ?? "";        bv = b.class ?? "";         break;
          case "formula":            av = a.formula ?? "";      bv = b.formula ?? "";       break;
          case "cas":                av = a.cas ?? "";          bv = b.cas ?? "";           break;
          case "hf_kj_mol":          av = a.hf_kj_mol;         bv = b.hf_kj_mol;           break;
          case "density_g_cm3":      av = a.density_g_cm3;     bv = b.density_g_cm3;       break;
          case "oxygen_balance_pct": av = a.oxygen_balance_pct; bv = b.oxygen_balance_pct; break;
          case "sources":            av = a.sources.length;    bv = b.sources.length;      break;
          default:                   av = a.name;               bv = b.name;
        }
        if (av == null && bv == null) return 0;
        if (av == null) return 1;
        if (bv == null) return -1;
        const cmp = typeof av === "string"
          ? av.localeCompare(bv as string)
          : (av as number) - (bv as number);
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [allRows, search, classFilter, elementFilter, sortKey, sortDir]);

  // ── Sort icon ────────────────────────────────────────────────────────────────
  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronsUpDown className="w-3 h-3 opacity-30 ml-0.5 flex-shrink-0" />;
    return sortDir === "asc"
      ? <ChevronUp className="w-3 h-3 opacity-80 ml-0.5 flex-shrink-0 text-primary" />
      : <ChevronDown className="w-3 h-3 opacity-80 ml-0.5 flex-shrink-0 text-primary" />;
  }

  const activeFilters = (search.trim() ? 1 : 0) + (classFilter ? 1 : 0) + (elementFilter.trim() ? 1 : 0);

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div
      className="flex flex-col bg-background text-foreground overflow-hidden"
      style={{ paddingTop: topOffset, paddingBottom: bottomOffset, height: "100vh" }}
    >
      {/* ── Toolbar ─────────────────────────────────────────────────────────── */}
      <div className="flex-shrink-0 flex items-center gap-3 px-4 py-2.5 border-b border-border/50 bg-muted/20">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-sky-500" />
          <span className="text-sm font-semibold text-foreground/80">Reactant Database</span>
          {!loading && (
            <span className="text-xs text-muted-foreground/50 font-mono">
              {filteredRows.length.toLocaleString()}
              {filteredRows.length !== allRows.length ? ` / ${allRows.length.toLocaleString()}` : ""} entries
            </span>
          )}
          {offline && !loading && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded px-1.5 py-0.5">
              <AlertTriangle className="w-2.5 h-2.5" /> offline
            </span>
          )}
        </div>

        <div className="flex-1" />

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/40 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search name, formula, CAS…"
            className="pl-8 pr-7 py-1.5 w-64 bg-background border border-border/60 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 placeholder:text-muted-foreground/35"
          />
          {search && (
            <button
              onClick={() => { setSearch(""); searchInputRef.current?.focus(); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground/40 hover:text-muted-foreground/80 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Class dropdown */}
        <div className="relative">
          <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground/40 pointer-events-none" />
          <select
            value={classFilter}
            onChange={e => setClassFilter(e.target.value)}
            className="pl-7 pr-6 py-1.5 bg-background border border-border/60 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-primary/30 appearance-none cursor-pointer min-w-[140px]"
          >
            <option value="">All classes</option>
            {ALL_CLASSES.map(c => (
              <option key={c} value={c}>{CLASS_LABELS[c] ?? c}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground/40 pointer-events-none" />
        </div>

        {/* Element filter */}
        <div className="relative">
          <input
            type="text"
            value={elementFilter}
            onChange={e => setElementFilter(e.target.value.slice(0, 2))}
            placeholder="Element…"
            maxLength={2}
            title="Filter by element symbol (e.g. N, Cl, Al)"
            className="px-2.5 py-1.5 w-24 bg-background border border-border/60 rounded-md text-xs text-center font-mono focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 placeholder:text-muted-foreground/35 placeholder:font-sans placeholder:text-center"
          />
        </div>

        {/* Clear filters */}
        {activeFilters > 0 && (
          <button
            onClick={() => { setSearch(""); setClassFilter(""); setElementFilter(""); }}
            className="flex items-center gap-1 text-[11px] text-muted-foreground/60 hover:text-muted-foreground/90 border border-border/40 rounded px-2 py-1.5 transition-colors"
            title="Clear all filters"
          >
            <X className="w-3 h-3" />
            Clear {activeFilters > 1 ? `(${activeFilters})` : ""}
          </button>
        )}

        {/* CSV export */}
        <button
          onClick={() => exportCsv(filteredRows)}
          disabled={loading || filteredRows.length === 0}
          className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md border border-border/60 bg-muted/30 hover:bg-muted/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Export filtered results as CSV"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* ── Table area ──────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center gap-3 text-muted-foreground/50">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Loading reactant database…</span>
        </div>
      ) : error ? (
        <div className="flex-1 flex items-center justify-center gap-3 text-destructive/60">
          <AlertTriangle className="w-5 h-5" />
          <span className="text-sm">Failed to load database: {error}</span>
        </div>
      ) : (
        <div className="flex-1 overflow-auto">
          <table className="w-full text-xs border-collapse min-w-[900px]">
            {/* ── Column headers ─────────────────────────────────────────────── */}
            <thead className="sticky top-0 z-10 bg-muted/80 backdrop-blur border-b border-border/50">
              <tr>
                <th className="w-8 px-2 py-2 text-left font-semibold text-muted-foreground/50 border-r border-border/20">#</th>
                {COLUMNS.map(col => (
                  <th
                    key={col.key}
                    className={cn(
                      "px-3 py-2 font-semibold text-muted-foreground/70 select-none cursor-pointer",
                      "hover:text-foreground hover:bg-muted/60 transition-colors border-r border-border/20",
                      col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left",
                      col.width,
                    )}
                    title={`Sort by ${col.title}`}
                    onClick={() => handleSort(col.key)}
                  >
                    <span className={cn("inline-flex items-center gap-0.5", col.align === "right" ? "flex-row-reverse" : "")}>
                      {col.label}
                      <SortIcon col={col.key} />
                    </span>
                  </th>
                ))}
              </tr>
            </thead>

            {/* ── Body ──────────────────────────────────────────────────────── */}
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={COLUMNS.length + 1} className="px-4 py-10 text-center text-muted-foreground/40 italic">
                    No entries match your filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r, idx) => {
                  const classCls = r.class ? (CLASS_COLORS[r.class] ?? "bg-muted/10 border-border/30 text-foreground/50") : "";
                  const hfColor  = r.hf_kj_mol == null ? "" : r.hf_kj_mol > 0 ? "text-orange-600 dark:text-orange-400" : "text-blue-600 dark:text-blue-400";
                  const obColor  = r.oxygen_balance_pct == null ? "" : r.oxygen_balance_pct > 0 ? "text-emerald-600 dark:text-emerald-400" : r.oxygen_balance_pct < -30 ? "text-red-600 dark:text-red-400" : "text-foreground/70";

                  return (
                    <tr
                      key={`${r.name}-${idx}`}
                      className={cn(
                        "border-b border-border/20 transition-colors",
                        idx % 2 === 0 ? "bg-background" : "bg-muted/5",
                        "hover:bg-primary/4",
                      )}
                    >
                      {/* Row number */}
                      <td className="px-2 py-2 text-right text-muted-foreground/25 font-mono border-r border-border/10 tabular-nums">
                        {idx + 1}
                      </td>

                      {/* Name */}
                      <td className="px-3 py-2 font-medium text-foreground leading-snug border-r border-border/10">
                        {r.name}
                      </td>

                      {/* Class */}
                      <td className="px-3 py-2 border-r border-border/10">
                        {r.class ? (
                          <span className={cn("px-1.5 py-0.5 text-[11px] font-semibold rounded border", classCls)}>
                            {CLASS_LABELS[r.class] ?? r.class}
                          </span>
                        ) : <span className="text-muted-foreground/30">—</span>}
                      </td>

                      {/* Formula */}
                      <td className="px-3 py-2 font-mono text-foreground/70 border-r border-border/10">
                        {r.formula ?? <span className="text-muted-foreground/30">—</span>}
                      </td>

                      {/* CAS */}
                      <td className="px-3 py-2 font-mono text-muted-foreground/60 border-r border-border/10">
                        {r.cas ?? <span className="text-muted-foreground/30">—</span>}
                      </td>

                      {/* Hf */}
                      <td className={cn("px-3 py-2 text-right font-mono tabular-nums border-r border-border/10", hfColor)}>
                        {fmt(r.hf_kj_mol, 1, true)}
                      </td>

                      {/* ρ */}
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground/70 border-r border-border/10">
                        {fmt(r.density_g_cm3, 3)}
                      </td>

                      {/* OB% */}
                      <td className={cn("px-3 py-2 text-right font-mono tabular-nums border-r border-border/10", obColor)}>
                        {fmt(r.oxygen_balance_pct, 1, true)}
                      </td>

                      {/* Sources */}
                      <td className="px-3 py-2 text-muted-foreground/55">
                        {r.sources.length === 0
                          ? <span className="text-muted-foreground/25">—</span>
                          : r.sources.map((s, i) => (
                            <span key={i} className="inline-block mr-1 mb-0.5 px-1 py-0 text-[10px] bg-muted/30 border border-border/30 rounded font-mono">{s}</span>
                          ))
                        }
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Footer summary ────────────────────────────────────────────────────── */}
      {!loading && !error && (
        <div className="flex-shrink-0 flex items-center gap-4 px-4 py-1.5 border-t border-border/30 bg-muted/10 text-[11px] text-muted-foreground/50">
          <span className="font-mono">{filteredRows.length.toLocaleString()} of {allRows.length.toLocaleString()} entries</span>
          {activeFilters > 0 && (
            <span>{activeFilters} filter{activeFilters > 1 ? "s" : ""} active</span>
          )}
          <span className="flex-1" />
          {offline
            ? <span className="text-amber-500/70">Offline bundle — live data unavailable</span>
            : <span className="text-emerald-500/70">Live data</span>
          }
        </div>
      )}
    </div>
  );
}
