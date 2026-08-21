import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Search, X, Download, ChevronUp, ChevronDown, ChevronsUpDown,
  Database, AlertTriangle, Loader2, Filter, ExternalLink,
  ChevronLeft, ChevronRight, FlaskConical, SlidersHorizontal, Plus, Link, ArrowRight,
} from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useShell } from "@/components/shell/AppShell";
import { getRecoveryDraft } from "@/lib/formulation-storage";

const PENDING_INGREDIENT_KEY = "detonex:pending_ingredient:v1";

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
  // Extended properties (null when not available in literature)
  impact_sensitivity_h50_cm: number | null;
  friction_sensitivity_n: number | null;
  esd_mj: number | null;
  melting_point_c: number | null;
  decomp_onset_c: number | null;
  heat_of_explosion_kj_g: number | null;
  cea_species: string | null;
  // "extended" when the literature OB% uses the oxide-formation convention
  // rather than the standard C-H-O-N formula.  Set in the YAML on all
  // metal_fuel entries and specific inorganic compounds (NTO, Ba(NO₃)₂,
  // NaClO₄).  This is the primary flag checked by isExtendedOb().
  ob_convention: string | null;
  // Free-text note for entries where an explicit derivation discrepancy has
  // been documented (e.g. conflicting OB% values across reference sources).
  ob_note: string | null;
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

// Source key → full citation label (for tooltip / panel display)
const SOURCE_LABELS: Record<string, string> = {
  Dobratz1985:  "Dobratz & Crawford, LLNL Explosives Handbook (1985)",
  Dobratz1985b: "Dobratz, LLNL Properties of Chemical Explosives (1972/1985)",
  Meyer2007:    "Meyer, Köhler & Homburg, Explosives 6th ed. (2007)",
  Cooper1996:   "Cooper, Explosives Engineering (1996)",
  Kubota2015:   "Kubota, Propellants and Explosives 3rd ed. (2015)",
  NIST:         "NIST Chemistry WebBook",
  Akhavan2011:  "Akhavan, The Chemistry of Explosives 3rd ed. (2011)",
  Agrawal2010:  "Agrawal, High Energy Materials (2010)",
  Sutton2016:   "Sutton & Biblarz, Rocket Propulsion Elements 9th ed. (2016)",
  ICT2002:      "ICT Thermochemical Tables, Fraunhofer ICT (2002)",
  Teipel2005:   "Teipel, Energetic Materials (2005)",
};

// External links for each source key (NIST is built dynamically from CAS; null = no link)
const SOURCE_URLS: Record<string, string | null> = {
  Dobratz1985:  "https://www.osti.gov/biblio/6952898",
  Dobratz1985b: "https://www.osti.gov/biblio/4167224",
  Meyer2007:    "https://search.worldcat.org/search?q=Meyer+Kohler+Homburg+Explosives+6th+edition",
  Cooper1996:   "https://search.worldcat.org/search?q=Cooper+Explosives+Engineering+Wiley+1996",
  Kubota2015:   "https://search.worldcat.org/search?q=Kubota+Propellants+Explosives+thermochemical+3rd",
  NIST:         null,
  Akhavan2011:  "https://search.worldcat.org/search?q=Akhavan+Chemistry+Explosives+3rd+RSC",
  Agrawal2010:  "https://search.worldcat.org/search?q=Agrawal+High+Energy+Materials+Wiley+2010",
  Sutton2016:   "https://search.worldcat.org/search?q=Sutton+Biblarz+Rocket+Propulsion+Elements+9th",
  ICT2002:      "https://search.worldcat.org/search?q=ICT+Thermochemical+Tables+Fraunhofer",
  Teipel2005:   "https://search.worldcat.org/search?q=Teipel+Energetic+Materials+Wiley+2005",
};

const COLUMNS: { key: SortKey; label: string; title: string; align: "left" | "right" | "center"; width: string }[] = [
  { key: "name",               label: "Name",        title: "Compound name",                  align: "left",   width: "w-48"  },
  { key: "class",              label: "Class",       title: "Functional class",               align: "left",   width: "w-36"  },
  { key: "formula",            label: "Formula",     title: "Molecular formula",              align: "left",   width: "w-28"  },
  { key: "cas",                label: "CAS",         title: "CAS Registry Number",            align: "left",   width: "w-24"  },
  { key: "hf_kj_mol",          label: "Hf (kJ/mol)", title: "Standard enthalpy of formation", align: "right",  width: "w-24"  },
  { key: "density_g_cm3",      label: "ρ (g/cm³)",   title: "Density at 20 °C",              align: "right",  width: "w-20"  },
  { key: "oxygen_balance_pct", label: "OB%",         title: "Oxygen balance — † oxide-formation convention (metal fuels and selected inorganic compounds; hover cell for details)", align: "right",  width: "w-16"  },
  { key: "sources",            label: "Sources",     title: "Literature sources",             align: "left",   width: "w-44"  },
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

// Returns true when the literature OB% was not computed with the standard
// C-H-O-N expression (1600/MW)*(nO − 2nC − nH/2).
// Primary signal: ob_convention === "extended" (set in YAML for all metal fuels
// and specific inorganic compounds: NTO, Ba(NO₃)₂, NaClO₄).
// Secondary fallback: class === "metal_fuel" catches any metal entry that
// pre-dates the ob_convention field.
// ob_note alone is NOT sufficient — it documents source discrepancies, not
// necessarily a formula change.
function isExtendedOb(r: ReactantEntry): boolean {
  return r.ob_convention === "extended" || r.class === "metal_fuel";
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

// Return a NIST WebBook URL for a CAS number (or null if no valid CAS)
function nistUrl(cas: string | null): string | null {
  if (!cas || cas === "no CAS" || !/^\d/.test(cas)) return null;
  return `https://webbook.nist.gov/cgi/cbook.cgi?ID=${encodeURIComponent(cas)}&Units=SI`;
}

// ── Data loading ──────────────────────────────────────────────────────────────

let _cachedAll: ReactantEntry[] | null = null;

async function loadAllReactants(base: string): Promise<ReactantEntry[]> {
  if (_cachedAll !== null) return _cachedAll;

  // Try live API first
  try {
    const resp = await fetch(`${base}/api/ballistics/database/reactants?limit=2000`, { signal: AbortSignal.timeout(8000) });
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

// ── Detail panel ──────────────────────────────────────────────────────────────

interface DetailPanelProps {
  entry: ReactantEntry;
  idx: number;
  total: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onAddToFormulation: (entry: ReactantEntry) => void;
  hasActive: boolean;
}

function DetailPanel({ entry: r, idx, total, onClose, onPrev, onNext, onAddToFormulation, hasActive }: DetailPanelProps) {
  const [copied, setCopied] = useState(false);
  function handleCopyLink() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  }

  const hfColor = r.hf_kj_mol == null ? "text-muted-foreground/40"
    : r.hf_kj_mol > 0 ? "text-orange-600 dark:text-orange-400"
    : "text-blue-600 dark:text-blue-400";

  const obColor = r.oxygen_balance_pct == null ? "text-muted-foreground/40"
    : r.oxygen_balance_pct > 0 ? "text-emerald-600 dark:text-emerald-400"
    : r.oxygen_balance_pct < -30 ? "text-red-600 dark:text-red-400"
    : "text-foreground/70";

  const classCls = r.class ? (CLASS_COLORS[r.class] ?? "bg-muted/10 border-border/30 text-foreground/50") : "";
  const nist = nistUrl(r.cas);

  function Row({ label, children }: { label: string; children: React.ReactNode }) {
    return (
      <div className="flex items-start gap-3 py-2.5 border-b border-border/20 last:border-0">
        <span className="w-28 flex-shrink-0 text-[11px] font-medium text-muted-foreground/60 pt-px leading-snug">{label}</span>
        <span className="flex-1 text-sm leading-snug">{children}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background border-l border-border/50">
      {/* Panel header */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border/40 bg-muted/20 flex-shrink-0">
        <FlaskConical className="w-3.5 h-3.5 text-sky-500 flex-shrink-0" />
        <span className="text-xs font-semibold text-foreground/70 flex-1 truncate" title={r.name}>
          {r.name}
        </span>

        {/* Navigation */}
        <div className="flex items-center gap-1">
          <button
            onClick={onPrev}
            disabled={idx === 0}
            title="Previous entry (↑)"
            className="p-1 rounded text-muted-foreground/50 hover:text-foreground hover:bg-muted/50 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] font-mono text-muted-foreground/40 w-14 text-center">
            {idx + 1} / {total}
          </span>
          <button
            onClick={onNext}
            disabled={idx === total - 1}
            title="Next entry (↓)"
            className="p-1 rounded text-muted-foreground/50 hover:text-foreground hover:bg-muted/50 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Copy link */}
        <button
          onClick={handleCopyLink}
          title="Copy link to this compound"
          className="p-1 rounded text-muted-foreground/50 hover:text-foreground hover:bg-muted/50 transition-colors"
        >
          {copied
            ? <span className="text-[10px] text-emerald-500 font-medium px-0.5 leading-none">Copied!</span>
            : <Link className="w-3.5 h-3.5" />
          }
        </button>

        {/* Add to formulation (quick icon) */}
        <button
          onClick={() => onAddToFormulation(r)}
          title={hasActive ? "Add to formulation" : "Start formulation with this compound"}
          className="p-1 rounded text-sky-500 hover:text-sky-400 hover:bg-sky-500/10 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onClose}
          title="Close (Esc)"
          className="p-1 rounded text-muted-foreground/50 hover:text-foreground hover:bg-muted/50 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Panel body */}
      <div className="flex-1 overflow-y-auto px-4 py-3">

        {/* Name + class */}
        <div className="mb-4">
          <h2 className="text-base font-semibold text-foreground leading-tight mb-2">{r.name}</h2>
          {r.class && (
            <span className={cn("px-2 py-0.5 text-[11px] font-semibold rounded border", classCls)}>
              {CLASS_LABELS[r.class] ?? r.class}
            </span>
          )}
        </div>

        {/* Identity section */}
        <div className="mb-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40 mb-1">Identity</p>
          <div>
            <Row label="Formula">
              {r.formula
                ? <span className="font-mono text-foreground/80">{r.formula}</span>
                : <span className="text-muted-foreground/35 italic text-xs">polymer / undefined MW</span>
              }
            </Row>
            <Row label="CAS Number">
              {r.cas && r.cas !== "no CAS" ? (
                <span className="flex items-center gap-2">
                  <span className="font-mono text-foreground/80">{r.cas}</span>
                  {nist && (
                    <a
                      href={nist}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-0.5 text-[11px] text-sky-500 hover:text-sky-400 transition-colors"
                    >
                      NIST <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </span>
              ) : (
                <span className="text-muted-foreground/35 italic text-xs">
                  {r.cas === "no CAS" ? "no registry number" : "—"}
                </span>
              )}
            </Row>
            <Row label="CEA Species">
              {r.cea_species
                ? <span className="font-mono text-foreground/80">{r.cea_species}</span>
                : <span className="text-muted-foreground/35 italic text-xs">not in CEA database</span>
              }
            </Row>
          </div>
        </div>

        {/* Thermochemical properties */}
        <div className="mt-4 mb-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40 mb-1">Thermochemical Properties</p>
          <div>
            <Row label="Hf (kJ/mol)">
              <span className={cn("font-mono tabular-nums", hfColor)}>
                {fmt(r.hf_kj_mol, 1, true)}
              </span>
              {r.hf_kj_mol != null && (
                <span className="ml-2 text-[11px] text-muted-foreground/40">
                  standard enthalpy of formation at 298 K
                </span>
              )}
            </Row>
            <Row label="Density (g/cm³)">
              <span className="font-mono tabular-nums text-foreground/80">
                {fmt(r.density_g_cm3, 3)}
              </span>
              {r.density_g_cm3 != null && (
                <span className="ml-2 text-[11px] text-muted-foreground/40">
                  crystal / bulk density
                </span>
              )}
            </Row>
            <Row label="Oxygen Balance">
              <span className={cn("font-mono tabular-nums", obColor)}>
                {r.oxygen_balance_pct != null ? `${fmt(r.oxygen_balance_pct, 1, true)} %` : "—"}
              </span>
              {r.oxygen_balance_pct != null && (
                <span className={cn("ml-2 text-[11px]", isExtendedOb(r) ? "text-amber-600 dark:text-amber-400 font-medium" : "text-muted-foreground/40")}>
                  {isExtendedOb(r) ? "oxide convention †" : "CO₂ basis"}
                </span>
              )}
            </Row>
          </div>
        </div>

        {/* OB colour legend inline */}
        {r.oxygen_balance_pct != null && (
          <div className="flex items-center gap-3 mb-2 mt-1 px-1">
            <span className={cn("text-[10px] font-medium px-2 py-0.5 rounded", obColor,
              r.oxygen_balance_pct > 0
                ? "bg-emerald-500/8"
                : r.oxygen_balance_pct < -30
                  ? "bg-red-500/8"
                  : "bg-muted/20"
            )}>
              {r.oxygen_balance_pct > 0
                ? "Oxygen-rich — can act as an oxidiser"
                : r.oxygen_balance_pct > -15
                  ? "Near-stoichiometric"
                  : r.oxygen_balance_pct < -80
                    ? "Highly oxygen-deficient"
                    : "Oxygen-deficient"
              }
            </span>
          </div>
        )}

        {/* OB% formula-convention callout */}
        {isExtendedOb(r) && r.oxygen_balance_pct != null && (
          <div className="flex items-start gap-2 mb-4 px-2 py-2 rounded bg-amber-500/8 border border-amber-500/20">
            <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0 text-amber-500 dark:text-amber-400" />
            <p className="text-[11px] leading-snug text-amber-700 dark:text-amber-400">
              <span className="font-semibold">† Extended OB% formula — </span>
              {r.class === "metal_fuel"
                ? "OB% assumes complete oxidation to the most stable metal oxide (e.g. 4Al + 3O₂ → 2Al₂O₃). The standard C-H-O-N expression (1600/MW)×(nO − 2nC − nH/2) does not apply to elemental metals."
                : (r.ob_note ?? "The OB% formula convention for this compound differs from the standard C-H-O-N expression.")}
            </p>
          </div>
        )}

        {/* Physical Properties */}
        <div className="mt-4 mb-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40 mb-1">Physical Properties</p>
          <div>
            <Row label="Melting Point">
              {r.melting_point_c != null
                ? <span className="font-mono tabular-nums text-foreground/80">{fmt(r.melting_point_c, 1)} °C</span>
                : <span className="text-muted-foreground/35">—</span>
              }
            </Row>
            <Row label="Decomp. Onset">
              {r.decomp_onset_c != null
                ? <span className="font-mono tabular-nums text-foreground/80">{fmt(r.decomp_onset_c, 0)} °C</span>
                : <span className="text-muted-foreground/35">—</span>
              }
            </Row>
            <Row label="Heat of Expl.">
              {r.heat_of_explosion_kj_g != null
                ? <span className="font-mono tabular-nums text-foreground/80">{fmt(r.heat_of_explosion_kj_g, 2)} kJ/g</span>
                : <span className="text-muted-foreground/35">—</span>
              }
            </Row>
          </div>
        </div>

        {/* Sensitivity */}
        <div className="mt-4 mb-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40 mb-1">Sensitivity (BAM)</p>
          <div>
            <Row label="Impact h₅₀">
              {r.impact_sensitivity_h50_cm != null
                ? <span className="font-mono tabular-nums text-foreground/80">{fmt(r.impact_sensitivity_h50_cm, 1)} cm</span>
                : <span className="text-muted-foreground/35">—</span>
              }
            </Row>
            <Row label="Friction">
              {r.friction_sensitivity_n != null
                ? <span className="font-mono tabular-nums text-foreground/80">{fmt(r.friction_sensitivity_n, 0)} N</span>
                : <span className="text-muted-foreground/35">—</span>
              }
            </Row>
            <Row label="ESD">
              {r.esd_mj != null
                ? <span className="font-mono tabular-nums text-foreground/80">
                    {r.esd_mj < 1 ? r.esd_mj.toFixed(r.esd_mj < 0.01 ? 4 : 3) : fmt(r.esd_mj, 0)} mJ
                  </span>
                : <span className="text-muted-foreground/35">—</span>
              }
            </Row>
          </div>
        </div>

        {/* Sources */}
        <div className="mt-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40 mb-2">Literature Sources</p>
          {r.sources.length === 0 ? (
            <p className="text-xs text-muted-foreground/35 italic">No sources recorded</p>
          ) : (
            <ul className="space-y-1.5">
              {r.sources.map((s, i) => {
                const label = SOURCE_LABELS[s];
                const link = s === "NIST" ? nist : (SOURCE_URLS[s] ?? null);
                return (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-0.5 font-mono text-[10px] bg-muted/30 border border-border/30 rounded px-1.5 py-0 text-muted-foreground/60 flex-shrink-0">
                      {s}
                    </span>
                    <span className="text-xs text-muted-foreground/55 leading-snug">
                      {label ?? s}
                      {link && (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-1.5 inline-flex items-center gap-0.5 text-sky-500 hover:text-sky-400 transition-colors"
                        >
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Add to formulation CTA */}
        <div className="mt-5">
          <button
            onClick={() => onAddToFormulation(r)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-medium bg-sky-500 hover:bg-sky-400 active:bg-sky-600 text-white transition-colors shadow-sm"
          >
            {hasActive ? (
              <>
                <Plus className="w-4 h-4 flex-shrink-0" />
                Add to formulation
              </>
            ) : (
              <>
                <ArrowRight className="w-4 h-4 flex-shrink-0" />
                Start formulation with this compound
              </>
            )}
          </button>
        </div>

        {/* Keyboard hint */}
        <div className="mt-4 pt-3 border-t border-border/20 flex items-center gap-3 text-[10px] text-muted-foreground/30">
          <span><kbd className="font-mono bg-muted/40 border border-border/40 rounded px-1">↑</kbd><kbd className="font-mono bg-muted/40 border border-border/40 rounded px-1 ml-0.5">↓</kbd> navigate</span>
          <span><kbd className="font-mono bg-muted/40 border border-border/40 rounded px-1">Esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}

// ── Range input helper ────────────────────────────────────────────────────────

function RangeInput({
  label, min, max, onMin, onMax, step = "any", unit = "",
}: {
  label: string; min: string; max: string;
  onMin: (v: string) => void; onMax: (v: string) => void;
  step?: string; unit?: string;
}) {
  const inputCls = "w-20 px-2 py-1 text-xs font-mono bg-background border border-border/60 rounded focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/40 text-center placeholder:text-muted-foreground/30 placeholder:font-sans";
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[11px] font-medium text-muted-foreground/55 whitespace-nowrap">
        {label}{unit && <span className="text-muted-foreground/35"> ({unit})</span>}
      </span>
      <input type="number" value={min} onChange={e => onMin(e.target.value)}
        placeholder="min" step={step} className={inputCls} />
      <span className="text-muted-foreground/30 text-xs select-none">–</span>
      <input type="number" value={max} onChange={e => onMax(e.target.value)}
        placeholder="max" step={step} className={inputCls} />
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function ReactantDatabasePage() {
  const { setStatusMessage, topOffset, bottomOffset, isDirty, setPendingNavAction } = useShell();
  const [, navigate] = useLocation();

  const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");

  // ── Add to formulation ────────────────────────────────────────────────────
  function handleAddToFormulation(entry: ReactantEntry) {
    const doIt = () => {
      try {
        sessionStorage.setItem(PENDING_INGREDIENT_KEY, JSON.stringify({ name: entry.name }));
      } catch { /* ignore quota errors */ }
      navigate("/");
    };

    if (isDirty) {
      setPendingNavAction(doIt);
    } else {
      doIt();
    }
  }

  // ── Data state ──────────────────────────────────────────────────────────────
  const [allRows, setAllRows]       = useState<ReactantEntry[]>([]);
  const [loading, setLoading]       = useState(true);
  const [offline, setOffline]       = useState(false);
  const [error, setError]           = useState<string | null>(null);

  // ── Filter state ────────────────────────────────────────────────────────────
  const [search, setSearch]           = useState("");
  const [classFilter, setClassFilter] = useState<string>("");
  const [elementFilter, setElementFilter] = useState("");

  // ── Range filter state ───────────────────────────────────────────────────────
  const [showRanges, setShowRanges]   = useState(false);
  const [hfMin, setHfMin]             = useState("");
  const [hfMax, setHfMax]             = useState("");
  const [rhoMin, setRhoMin]           = useState("");
  const [rhoMax, setRhoMax]           = useState("");
  const [obMin, setObMin]             = useState("");
  const [obMax, setObMax]             = useState("");

  // ── Server-side range result (live mode only) ────────────────────────────────
  // When the engine is reachable, range filters are applied on the server and
  // the result is stored here.  null → use allRows + client-side range checks.
  const [serverRangeRows, setServerRangeRows] = useState<ReactantEntry[] | null>(null);

  // ── Sort state ──────────────────────────────────────────────────────────────
  const [sortKey, setSortKey]       = useState<SortKey>("name");
  const [sortDir, setSortDir]       = useState<SortDir>("asc");

  // ── Pagination state ─────────────────────────────────────────────────────────
  const PAGE_SIZE = 50;
  const [page, setPage] = useState(1);

  // ── Detail panel state ───────────────────────────────────────────────────────
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [notFoundName, setNotFoundName] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const selectedRowRef = useRef<HTMLTableRowElement>(null);
  // Holds the ?compound= name read from the URL on mount; resolved after data loads
  const pendingCompoundRef = useRef<string | null>(
    new URLSearchParams(window.location.search).get("compound")
  );

  // ── Load data ───────────────────────────────────────────────────────────────
  useEffect(() => {
    setLoading(true);
    setError(null);
    let isLive = true;

    const tryLoad = async () => {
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

  // ── Server-side range fetch (live mode, debounced) ───────────────────────────
  useEffect(() => {
    // Only delegate to the server when we know the engine is reachable
    if (offline) {
      setServerRangeRows(null);
      return;
    }
    const anyRange = hfMin !== "" || hfMax !== "" || rhoMin !== "" || rhoMax !== "" || obMin !== "" || obMax !== "";
    if (!anyRange) {
      setServerRangeRows(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ limit: "2000" });
        if (hfMin  !== "") params.set("min_hf",      hfMin);
        if (hfMax  !== "") params.set("max_hf",      hfMax);
        if (rhoMin !== "") params.set("min_density", rhoMin);
        if (rhoMax !== "") params.set("max_density", rhoMax);
        if (obMin  !== "") params.set("min_ob",      obMin);
        if (obMax  !== "") params.set("max_ob",      obMax);
        const resp = await fetch(`${base}/api/ballistics/database/reactants?${params}`, {
          signal: AbortSignal.timeout(5000),
        });
        if (!resp.ok || cancelled) return;
        const d = await resp.json();
        if (!cancelled && Array.isArray(d?.items)) {
          setServerRangeRows(d.items as ReactantEntry[]);
        }
      } catch {
        // Server unreachable mid-session — fall back to client-side
        if (!cancelled) setServerRangeRows(null);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [offline, base, hfMin, hfMax, rhoMin, rhoMax, obMin, obMax]);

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

    // In live mode with active ranges the server already applied the range
    // bounds; use its result as the base and skip client-side range checks.
    const useServerRanges = serverRangeRows !== null;
    const baseRows = useServerRanges ? serverRangeRows : allRows;

    const hfMinN  = (!useServerRanges && hfMin  !== "") ? parseFloat(hfMin)  : null;
    const hfMaxN  = (!useServerRanges && hfMax  !== "") ? parseFloat(hfMax)  : null;
    const rhoMinN = (!useServerRanges && rhoMin !== "") ? parseFloat(rhoMin) : null;
    const rhoMaxN = (!useServerRanges && rhoMax !== "") ? parseFloat(rhoMax) : null;
    const obMinN  = (!useServerRanges && obMin  !== "") ? parseFloat(obMin)  : null;
    const obMaxN  = (!useServerRanges && obMax  !== "") ? parseFloat(obMax)  : null;

    return baseRows
      .filter(r => {
        if (classFilter && r.class !== classFilter) return false;
        if (hfMinN  !== null && (r.hf_kj_mol          === null || r.hf_kj_mol          < hfMinN))  return false;
        if (hfMaxN  !== null && (r.hf_kj_mol          === null || r.hf_kj_mol          > hfMaxN))  return false;
        if (rhoMinN !== null && (r.density_g_cm3      === null || r.density_g_cm3      < rhoMinN)) return false;
        if (rhoMaxN !== null && (r.density_g_cm3      === null || r.density_g_cm3      > rhoMaxN)) return false;
        if (obMinN  !== null && (r.oxygen_balance_pct === null || r.oxygen_balance_pct < obMinN))  return false;
        if (obMaxN  !== null && (r.oxygen_balance_pct === null || r.oxygen_balance_pct > obMaxN))  return false;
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
  }, [allRows, serverRangeRows, search, classFilter, elementFilter, hfMin, hfMax, rhoMin, rhoMax, obMin, obMax, sortKey, sortDir]);

  // Close panel when filters change and selected entry is no longer in results
  useEffect(() => {
    if (selectedIdx !== null && selectedIdx >= filteredRows.length) {
      setSelectedIdx(null);
    }
  }, [filteredRows, selectedIdx]);

  // Reset to page 1 whenever any filter or sort changes
  useEffect(() => {
    setPage(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, classFilter, elementFilter, hfMin, hfMax, rhoMin, rhoMax, obMin, obMax, sortKey, sortDir]);

  // When selectedIdx changes (keyboard nav, URL deep-link), jump to its page
  useEffect(() => {
    if (selectedIdx === null) return;
    setPage(Math.floor(selectedIdx / PAGE_SIZE) + 1);
  }, [selectedIdx, PAGE_SIZE]);

  // ── Paged rows ────────────────────────────────────────────────────────────────
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage   = Math.min(page, totalPages);
  const pageStart  = (safePage - 1) * PAGE_SIZE;
  const pagedRows  = filteredRows.slice(pageStart, pageStart + PAGE_SIZE);

  // ── Keyboard navigation ───────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (selectedIdx === null) return;

      if (e.key === "Escape") {
        e.preventDefault();
        setSelectedIdx(null);
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIdx(i => Math.min((i ?? 0) + 1, filteredRows.length - 1));
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIdx(i => Math.max((i ?? 0) - 1, 0));
        return;
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selectedIdx, filteredRows.length]);

  // Scroll selected row into view when navigating with keyboard
  useEffect(() => {
    selectedRowRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedIdx]);

  // Auto-select compound from ?compound= URL param once data has loaded.
  // Uses a ref so this only fires for the original page-load URL, not subsequent navigations.
  useEffect(() => {
    if (allRows.length === 0 || pendingCompoundRef.current === null) return;
    const name = pendingCompoundRef.current;
    pendingCompoundRef.current = null; // consume it — only runs once
    const idx = filteredRows.findIndex(r => r.name === name);
    if (idx >= 0) {
      setSelectedIdx(idx);
    } else {
      const exists = allRows.some(r => r.name === name);
      if (!exists) {
        // Name not in database at all — stale link
        setNotFoundName(name);
        const url = new URL(window.location.href);
        url.searchParams.delete("compound");
        window.history.replaceState(null, "", url.toString());
      }
      // else: exists in allRows but filtered out — user can clear filters
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allRows]);

  // Keep URL ?compound= in sync with the selected entry
  useEffect(() => {
    const url = new URL(window.location.href);
    if (selectedIdx !== null && filteredRows[selectedIdx]) {
      url.searchParams.set("compound", filteredRows[selectedIdx].name);
    } else {
      url.searchParams.delete("compound");
    }
    window.history.replaceState(null, "", url.toString());
  }, [selectedIdx, filteredRows]);

  // ── Sort icon ────────────────────────────────────────────────────────────────
  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronsUpDown className="w-3 h-3 opacity-30 ml-0.5 flex-shrink-0" />;
    return sortDir === "asc"
      ? <ChevronUp className="w-3 h-3 opacity-80 ml-0.5 flex-shrink-0 text-primary" />
      : <ChevronDown className="w-3 h-3 opacity-80 ml-0.5 flex-shrink-0 text-primary" />;
  }

  const activeRanges = (hfMin !== "" || hfMax !== "" ? 1 : 0)
    + (rhoMin !== "" || rhoMax !== "" ? 1 : 0)
    + (obMin  !== "" || obMax  !== "" ? 1 : 0);
  const activeFilters = (search.trim() ? 1 : 0) + (classFilter ? 1 : 0) + (elementFilter.trim() ? 1 : 0) + activeRanges;
  const panelOpen = selectedIdx !== null && selectedIdx < filteredRows.length;

  // Whether the ballistics formulation builder has any non-empty ingredient rows.
  // Checked each time the panel opens by reading the auto-saved recovery draft.
  const hasActiveFormulation = useMemo(() => {
    try {
      const draft = getRecoveryDraft();
      return draft?.compositionRows?.some(r => r.component.trim() !== "") ?? false;
    } catch {
      return false;
    }
  }, [panelOpen]);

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

        {/* Range filter toggle */}
        <button
          onClick={() => setShowRanges(v => !v)}
          title="Toggle numeric range filters (Hf, density, OB%)"
          className={cn(
            "flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border transition-colors",
            showRanges || activeRanges > 0
              ? "border-primary/50 bg-primary/8 text-primary"
              : "border-border/60 bg-muted/30 text-muted-foreground/70 hover:bg-muted/60"
          )}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Ranges{activeRanges > 0 ? ` (${activeRanges})` : ""}
        </button>

        {/* Clear filters */}
        {activeFilters > 0 && (
          <button
            onClick={() => {
              setSearch(""); setClassFilter(""); setElementFilter("");
              setHfMin(""); setHfMax(""); setRhoMin(""); setRhoMax(""); setObMin(""); setObMax("");
            }}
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

      {/* ── Range filter bar ─────────────────────────────────────────────────── */}
      {showRanges && (
        <div className="flex-shrink-0 flex flex-wrap items-center gap-x-8 gap-y-2 px-4 py-2.5 border-b border-border/30 bg-muted/10">
          <RangeInput label="Hf" unit="kJ/mol" step="1"
            min={hfMin} max={hfMax} onMin={setHfMin} onMax={setHfMax} />
          <RangeInput label="ρ" unit="g/cm³" step="0.01"
            min={rhoMin} max={rhoMax} onMin={setRhoMin} onMax={setRhoMax} />
          <div className="flex items-center gap-2">
            <RangeInput label="OB%" step="1"
              min={obMin} max={obMax} onMin={setObMin} onMax={setObMax} />
            <button
              onClick={() => { setObMin("0"); setObMax(""); }}
              title="Show only oxygen-positive compounds (OB% ≥ 0)"
              className={cn(
                "text-[10px] px-2 py-1 rounded border transition-colors whitespace-nowrap",
                obMin === "0" && obMax === ""
                  ? "border-emerald-500/60 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                  : "border-emerald-500/30 text-emerald-600/80 dark:text-emerald-500/80 hover:bg-emerald-500/8"
              )}
            >
              Oxygen-rich (≥ 0)
            </button>
            <button
              onClick={() => { setObMin(""); setObMax("0"); }}
              title="Show only oxygen-deficient compounds (OB% ≤ 0)"
              className={cn(
                "text-[10px] px-2 py-1 rounded border transition-colors whitespace-nowrap",
                obMin === "" && obMax === "0"
                  ? "border-red-500/60 bg-red-500/12 text-red-600 dark:text-red-400"
                  : "border-red-500/30 text-red-600/80 dark:text-red-500/80 hover:bg-red-500/8"
              )}
            >
              Oxygen-deficient (≤ 0)
            </button>
          </div>
        </div>
      )}

      {/* ── Active range chips ───────────────────────────────────────────────── */}
      {activeRanges > 0 && (
        <div className="flex-shrink-0 flex items-center gap-1.5 flex-wrap px-4 py-1.5 border-b border-border/25 bg-muted/8">
          {([
            { label: "Hf",  unit: "kJ/mol", op: "≥" as const, val: hfMin,  clear: () => setHfMin("") },
            { label: "Hf",  unit: "kJ/mol", op: "≤" as const, val: hfMax,  clear: () => setHfMax("") },
            { label: "ρ",   unit: "g/cm³",  op: "≥" as const, val: rhoMin, clear: () => setRhoMin("") },
            { label: "ρ",   unit: "g/cm³",  op: "≤" as const, val: rhoMax, clear: () => setRhoMax("") },
            { label: "OB%", unit: "",        op: "≥" as const, val: obMin,  clear: () => setObMin("") },
            { label: "OB%", unit: "",        op: "≤" as const, val: obMax,  clear: () => setObMax("") },
          ] as const).filter(c => c.val !== "").map(c => (
            <span
              key={`${c.label}${c.op}`}
              className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full text-[11px] font-medium bg-primary/10 border border-primary/25 text-primary/80"
            >
              <span className="font-mono">{c.label}&nbsp;{c.op}&nbsp;{c.val}{c.unit ? ` ${c.unit}` : ""}</span>
              <button
                onClick={c.clear}
                title={`Clear ${c.label} ${c.op} ${c.val}`}
                className="w-3.5 h-3.5 flex items-center justify-center rounded-full hover:bg-primary/20 transition-colors text-primary/50 hover:text-primary"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* ── Body: table + optional flyout panel ─────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Table area ──────────────────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Stale-link warning */}
          {notFoundName && (
            <div className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs">
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Compound <strong className="font-semibold">"{notFoundName}"</strong> was not found — this link may be stale.</span>
              <button
                onClick={() => setNotFoundName(null)}
                title="Dismiss"
                className="ml-auto p-0.5 rounded text-amber-600/60 hover:text-amber-600 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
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
                {/* ── Column headers ─────────────────────────────────────────── */}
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
                    <th className="w-10 px-2 py-2 text-center font-semibold text-muted-foreground/50" title="Add to formulation" />
                  </tr>
                </thead>

                {/* ── Body ──────────────────────────────────────────────────── */}
                <tbody>
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={COLUMNS.length + 2} className="px-4 py-10 text-center text-muted-foreground/40 italic">
                        No entries match your filters.
                      </td>
                    </tr>
                  ) : (
                    pagedRows.map((r, localIdx) => {
                      const globalIdx = pageStart + localIdx;
                      const isSelected = globalIdx === selectedIdx;
                      const classCls = r.class ? (CLASS_COLORS[r.class] ?? "bg-muted/10 border-border/30 text-foreground/50") : "";
                      const hfColor  = r.hf_kj_mol == null ? "" : r.hf_kj_mol > 0 ? "text-orange-600 dark:text-orange-400" : "text-blue-600 dark:text-blue-400";
                      const obColor  = r.oxygen_balance_pct == null ? "" : r.oxygen_balance_pct > 0 ? "text-emerald-600 dark:text-emerald-400" : r.oxygen_balance_pct < -30 ? "text-red-600 dark:text-red-400" : "text-foreground/70";

                      return (
                        <tr
                          key={`${r.name}-${globalIdx}`}
                          ref={isSelected ? selectedRowRef : undefined}
                          onClick={() => setSelectedIdx(isSelected ? null : globalIdx)}
                          className={cn(
                            "border-b border-border/20 transition-colors cursor-pointer group",
                            isSelected
                              ? "bg-primary/8 ring-1 ring-inset ring-primary/25"
                              : globalIdx % 2 === 0
                                ? "bg-background hover:bg-primary/4"
                                : "bg-muted/5 hover:bg-primary/4",
                          )}
                          title="Click to view details"
                        >
                          {/* Row number */}
                          <td className="px-2 py-2 text-right text-muted-foreground/25 font-mono border-r border-border/10 tabular-nums">
                            {globalIdx + 1}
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
                            {r.cas && r.cas !== "no CAS"
                              ? r.cas
                              : <span className="text-muted-foreground/30">{r.cas === "no CAS" ? "no CAS" : "—"}</span>
                            }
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
                            <span className="inline-flex items-baseline justify-end gap-0.5">
                              {fmt(r.oxygen_balance_pct, 1, true)}
                              {isExtendedOb(r) && r.oxygen_balance_pct != null && (
                                <span
                                  title={r.class === "metal_fuel"
                                    ? "OB% uses oxide-formation convention (metal → highest stable oxide). Standard C-H-O-N formula not applicable to elemental metals."
                                    : (r.ob_note ?? "OB% formula convention may differ from standard")}
                                  className="text-[9px] text-amber-500 dark:text-amber-400 cursor-help leading-none"
                                >†</span>
                              )}
                            </span>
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

                          {/* Add to formulation */}
                          <td className="px-2 py-2 text-center">
                            <button
                              title={`Add ${r.name} to formulation`}
                              onClick={e => { e.stopPropagation(); handleAddToFormulation(r); }}
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 inline-flex items-center justify-center w-6 h-6 rounded text-sky-500 hover:text-sky-400 hover:bg-sky-500/10 transition-all"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ── Footer: entry count + pagination + status ────────────────── */}
          {!loading && !error && (
            <div className="flex-shrink-0 flex items-center gap-3 px-4 py-1.5 border-t border-border/30 bg-muted/10 text-[11px] text-muted-foreground/50">
              {/* Entry count */}
              <span className="font-mono tabular-nums">
                {filteredRows.length.toLocaleString()} of {allRows.length.toLocaleString()} entries
              </span>
              {activeFilters > 0 && (
                <span>{activeFilters} filter{activeFilters > 1 ? "s" : ""} active</span>
              )}
              {panelOpen && (
                <span className="text-primary/60">
                  Row {(selectedIdx ?? 0) + 1} selected — ↑↓ navigate · Esc close
                </span>
              )}

              <span className="flex-1" />

              {/* Pagination controls — only shown when more than one page */}
              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    className="inline-flex items-center justify-center w-6 h-5 rounded border border-border/40 bg-background/60 hover:bg-muted/60 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    title="Previous page"
                  >
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                  <span className="font-mono tabular-nums px-1.5">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    className="inline-flex items-center justify-center w-6 h-5 rounded border border-border/40 bg-background/60 hover:bg-muted/60 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    title="Next page"
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              )}

              {!panelOpen && totalPages <= 1 && (
                <span className="text-muted-foreground/30 italic">Click any row to view details</span>
              )}
              {offline
                ? <span className="text-amber-500/70">Offline bundle — live data unavailable</span>
                : <span className="text-emerald-500/70">Live data</span>
              }
            </div>
          )}
        </div>

        {/* ── Detail flyout panel ──────────────────────────────────────────────── */}
        {panelOpen && selectedIdx !== null && (
          <div className="w-72 flex-shrink-0 overflow-hidden border-l border-border/40">
            <DetailPanel
              entry={filteredRows[selectedIdx]}
              idx={selectedIdx}
              total={filteredRows.length}
              onClose={() => setSelectedIdx(null)}
              onPrev={() => setSelectedIdx(i => Math.max((i ?? 1) - 1, 0))}
              onNext={() => setSelectedIdx(i => Math.min((i ?? 0) + 1, filteredRows.length - 1))}
              onAddToFormulation={handleAddToFormulation}
              hasActive={hasActiveFormulation}
            />
          </div>
        )}
      </div>
    </div>
  );
}
