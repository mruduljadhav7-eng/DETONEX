/**
 * PrecedentPanel
 *
 * Queries the reaction precedent database for condition suggestions based on
 * the chemicals currently loaded in the lab.  Rendered as a tab inside
 * WorkspaceControls.
 *
 * The backend resolves chemical names → SMILES and returns:
 *  - support_level (strong / moderate / weak / no_support)
 *  - recommended conditions with labeled support
 *  - yield range
 *  - top reference DOIs
 */

import { useState, useEffect, useRef } from "react";
import {
  BookOpen, Loader2, AlertTriangle, CheckCircle2, Info,
  ChevronDown, ChevronUp, ExternalLink, FlaskConical,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

interface SupportBadgeProps {
  level: "strong" | "moderate" | "weak" | "no_support" | "exact_match"
       | "analog_supported" | "weakly_supported" | "unsupported" | string;
  compact?: boolean;
}

interface CondValue {
  value?: string | null;
  range?: [number, number];
  support?: string;
  reason?: string;
}

interface Recommendation {
  support_level: string;
  recommended_conditions?: {
    solvent?:       CondValue;
    temperature_c?: CondValue;
    time_min?:      CondValue;
    catalyst?:      CondValue;
    base?:          CondValue;
  };
  expected_yield_range?: [number, number];
  workup_hints?: string[];
  warnings?: string[];
  top_references?: string[];
}

interface AggregatedStats {
  n_precedents: number;
  support_level: string;
  reaction_types?: string[];
  common_solvents?: { smiles: string; count: number; pct: number }[];
  temperature_c?: { min: number; median: number; max: number; iqr_lo: number; iqr_hi: number };
  time_min?: { min: number; median: number; max: number; iqr_lo: number; iqr_hi: number };
  common_catalysts?: string[];
  common_bases?: string[];
  yield_range?: [number, number, number];
  top_references?: string[];
  warnings?: string[];
}

interface ConditionsResponse {
  aggregated: AggregatedStats;
  recommendation: Recommendation | null;
  hits: any[];
}

export interface PrecedentPanelProps {
  chemicalNames: string[];
  productSmiles?: string | null;
  reactantSmiles?: string[];
}

// ── Support badge ─────────────────────────────────────────────────────────────

function supportColor(level: string) {
  const l = level.toLowerCase();
  if (l === "strong" || l === "exact_match")      return "text-green-500 border-green-500/30 bg-green-500/10";
  if (l === "moderate" || l === "analog_supported") return "text-yellow-500 border-yellow-500/30 bg-yellow-500/10";
  if (l === "weak" || l === "weakly_supported")    return "text-orange-400 border-orange-400/30 bg-orange-400/10";
  return "text-muted-foreground border-border bg-muted/20"; // no_support / unsupported
}

function supportIcon(level: string) {
  const l = level.toLowerCase();
  if (l === "strong" || l === "exact_match")        return <CheckCircle2 className="w-3 h-3" />;
  if (l === "moderate" || l === "analog_supported")  return <Info className="w-3 h-3" />;
  return <AlertTriangle className="w-3 h-3" />;
}

function SupportBadge({ level, compact }: SupportBadgeProps) {
  const label = level
    .replace("_", " ")
    .replace("no support", "no support")
    .replace("analog supported", "analog")
    .replace("weakly supported", "weak")
    .replace("exact match", "exact match");

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-semibold uppercase tracking-wider",
        supportColor(level)
      )}
    >
      {supportIcon(level)}
      {!compact && label}
    </span>
  );
}

// ── Reaction type formatter ────────────────────────────────────────────────────

function fmtReactionType(rt: string): string {
  return rt
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// ── Solvent display name ──────────────────────────────────────────────────────

const SOLVENT_NAMES: Record<string, string> = {
  "ClCCl":       "DCM",
  "C1CCOC1":     "THF",
  "CO":          "MeOH",
  "CCO":         "EtOH",
  "CN(C)C=O":    "DMF",
  "CS(C)=O":     "DMSO",
  "CC(=O)C":     "Acetone",
  "CCN(CC)CC":   "Et₃N",
  "c1ccncc1":    "Pyridine",
  "Cc1ccccc1":   "Toluene",
  "ClCCC":       "1,2-DCE",
  "CC#N":        "MeCN",
  "O":           "H₂O",
};

function solventName(smiles: string): string {
  return SOLVENT_NAMES[smiles] ?? smiles.slice(0, 14);
}

// ── Reference formatter ───────────────────────────────────────────────────────

function Reference({ ref }: { ref: string }) {
  if (ref.startsWith("doi:")) {
    const doi = ref.slice(4);
    return (
      <a
        href={`https://doi.org/${doi}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-0.5 text-blue-400 hover:underline text-[11px]"
      >
        {ref.slice(0, 30)}…
        <ExternalLink className="w-2.5 h-2.5 flex-shrink-0" />
      </a>
    );
  }
  if (ref.startsWith("US-Patent") || ref.startsWith("US Patent")) {
    return <span className="text-[11px] text-muted-foreground">{ref}</span>;
  }
  return <span className="text-[11px] text-muted-foreground">{ref.slice(0, 40)}</span>;
}

// ── Main component ────────────────────────────────────────────────────────────

export function PrecedentPanel({ chemicalNames, productSmiles, reactantSmiles }: PrecedentPanelProps) {
  const [data, setData] = useState<ConditionsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHits, setShowHits] = useState(false);
  const lastKey = useRef<string>("");

  const queryKey = [
    ...(chemicalNames ?? []).sort(),
    productSmiles ?? "",
    ...(reactantSmiles ?? []).sort(),
  ].join("|");

  useEffect(() => {
    if (!chemicalNames?.length && !productSmiles && !reactantSmiles?.length) {
      setData(null);
      return;
    }
    if (queryKey === lastKey.current) return;
    lastKey.current = queryKey;

    const abortCtrl = new AbortController();
    setLoading(true);
    setError(null);

    fetch("/api/reactions/conditions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chemical_names:  chemicalNames,
        product_smiles:  productSmiles ?? null,
        reactant_smiles: reactantSmiles ?? [],
        use_llm: true,
        top_k: 12,
      }),
      signal: abortCtrl.signal,
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        if (!abortCtrl.signal.aborted) {
          setData(d);
          setLoading(false);
        }
      })
      .catch((e) => {
        if (!abortCtrl.signal.aborted) {
          setError(e.message);
          setLoading(false);
        }
      });

    return () => abortCtrl.abort();
  }, [queryKey]);

  // ── Empty state ─────────────────────────────────────────────────────────────
  if (!chemicalNames?.length && !productSmiles && !reactantSmiles?.length) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground gap-2">
        <FlaskConical className="w-8 h-8 opacity-30" />
        <p className="text-xs">Add chemicals to get precedent-based condition suggestions.</p>
      </div>
    );
  }

  // ── Loading ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span className="text-xs">Searching precedent database…</span>
      </div>
    );
  }

  // ── Error ───────────────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="flex items-center gap-2 py-4 text-xs text-orange-400">
        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
        <span>Could not reach precedent database: {error}</span>
      </div>
    );
  }

  // ── No data ──────────────────────────────────────────────────────────────────
  if (!data) return null;

  const { aggregated: agg, recommendation: rec, hits } = data;

  // ── No precedents found ──────────────────────────────────────────────────────
  if (agg.n_precedents === 0) {
    return (
      <div className="flex flex-col gap-2 py-4">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
          <span>No precedents found in the database for this reaction setup.</span>
        </div>
        <p className="text-[12px] text-muted-foreground/60">
          Try adding more chemicals or a product SMILES to improve matching.
          Use the ETL script to load more data (see <code>services/chem-engine/seed_precedents.py</code>).
        </p>
      </div>
    );
  }

  const sl = rec?.support_level ?? agg.support_level;
  const rc = rec?.recommended_conditions ?? {};

  return (
    <div className="flex flex-col gap-3 text-xs">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground flex-wrap">
          <BookOpen className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{agg.n_precedents} precedent{agg.n_precedents !== 1 ? "s" : ""} found</span>
          {agg.reaction_types?.length ? (
            <span className="opacity-70 truncate max-w-[140px]">
              · {agg.reaction_types.slice(0, 2).map(fmtReactionType).join(", ")}
            </span>
          ) : null}
        </div>
        <SupportBadge level={sl} />
      </div>

      {/* Warnings */}
      {(rec?.warnings ?? agg.warnings ?? []).map((w, i) => (
        <div key={i} className="flex items-start gap-1.5 text-[12px] text-orange-400 bg-orange-400/5 border border-orange-400/20 rounded px-2 py-1.5">
          <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />
          {w}
        </div>
      ))}

      {/* Recommended conditions grid */}
      {rec && (
        <div className="rounded border border-border/50 divide-y divide-border/30">
          {/* Solvent */}
          {rc.solvent?.value && (
            <Row label="Solvent" support={rc.solvent.support}>
              <span className="font-mono text-foreground">{rc.solvent.value}</span>
            </Row>
          )}
          {/* Temperature */}
          {rc.temperature_c?.range && (
            <Row label="Temperature" support={rc.temperature_c.support}>
              <span className="font-mono text-foreground">
                {rc.temperature_c.range[0]}–{rc.temperature_c.range[1]} °C
              </span>
            </Row>
          )}
          {/* Time */}
          {rc.time_min?.range && (
            <Row label="Time" support={rc.time_min.support}>
              <span className="font-mono text-foreground">
                {rc.time_min.range[0]}–{rc.time_min.range[1]} min
              </span>
            </Row>
          )}
          {/* Catalyst */}
          {rc.catalyst?.value && rc.catalyst.value !== "none" && (
            <Row label="Catalyst" support={rc.catalyst.support}>
              <span className="font-mono text-foreground">{rc.catalyst.value}</span>
            </Row>
          )}
          {/* Base */}
          {rc.base?.value && rc.base.value !== "none" && (
            <Row label="Base" support={rc.base.support}>
              <span className="font-mono text-foreground">{rc.base.value}</span>
            </Row>
          )}
        </div>
      )}

      {/* Raw stats fallback when no LLM rec */}
      {!rec && (
        <div className="rounded border border-border/50 divide-y divide-border/30">
          {agg.common_solvents?.length ? (
            <Row label="Solvents">
              <span className="font-mono">
                {agg.common_solvents
                  .slice(0, 3)
                  .map((s) => `${solventName(s.smiles)} (${s.pct}%)`)
                  .join(", ")}
              </span>
            </Row>
          ) : null}
          {agg.temperature_c && (
            <Row label="Temperature">
              <span className="font-mono">
                {agg.temperature_c.iqr_lo.toFixed(0)}–{agg.temperature_c.iqr_hi.toFixed(0)} °C
                <span className="text-muted-foreground ml-1">
                  (median {agg.temperature_c.median.toFixed(0)} °C)
                </span>
              </span>
            </Row>
          )}
          {agg.time_min && (
            <Row label="Time">
              <span className="font-mono">
                {agg.time_min.iqr_lo.toFixed(0)}–{agg.time_min.iqr_hi.toFixed(0)} min
              </span>
            </Row>
          )}
        </div>
      )}

      {/* Yield range */}
      {(rec?.expected_yield_range ?? agg.yield_range) && (
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-muted-foreground">Expected yield:</span>
          <span className="text-[12px] font-mono font-semibold text-foreground">
            {(() => {
              const yr = rec?.expected_yield_range ?? agg.yield_range;
              if (!yr) return "—";
              if (yr.length === 2) return `${yr[0].toFixed(0)}–${yr[1].toFixed(0)} %`;
              return `${yr[0].toFixed(0)}–${yr[2].toFixed(0)} % (median ${yr[1].toFixed(0)} %)`;
            })()}
          </span>
        </div>
      )}

      {/* Workup hints */}
      {rec?.workup_hints?.length ? (
        <div>
          <p className="text-[12px] text-muted-foreground uppercase tracking-wider mb-1">Workup hints</p>
          <ul className="space-y-0.5">
            {rec.workup_hints.map((h, i) => (
              <li key={i} className="text-[12px] text-muted-foreground flex items-start gap-1">
                <span className="mt-0.5 opacity-50">·</span>
                {h}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Top references */}
      {(rec?.top_references ?? agg.top_references)?.length ? (
        <div>
          <p className="text-[12px] text-muted-foreground uppercase tracking-wider mb-1">Key references</p>
          <div className="flex flex-col gap-0.5">
            {(rec?.top_references ?? agg.top_references ?? []).slice(0, 4).map((r, i) => (
              <Reference key={i} ref={r} />
            ))}
          </div>
        </div>
      ) : null}

      {/* Top hits collapsible */}
      {hits?.length > 0 && (
        <div className="border-t border-border/30 pt-2">
          <button
            onClick={() => setShowHits((v) => !v)}
            className="flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground w-full"
          >
            {showHits ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {hits.length} example precedent{hits.length !== 1 ? "s" : ""}
          </button>
          {showHits && (
            <div className="mt-2 space-y-2">
              {hits.map((h: any, i: number) => {
                const simPct = Math.max(h.similarity ?? 0, h.reactant_sim ?? 0);
                const isExact = simPct >= 0.99 || h.source === "curated";
                return (
                  <div key={i} className="rounded border border-border/40 bg-muted/10 p-2 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-foreground">
                        {h.reaction_type ? fmtReactionType(h.reaction_type) : "Reaction"}
                      </span>
                      <SupportBadge level={h.tier === 1 ? "strong" : h.tier === 2 ? "moderate" : "weak"} compact />
                    </div>
                    {h.conditions?.temperature_c != null && (
                      <p className="text-[11px] text-muted-foreground">
                        T: {Array.isArray(h.conditions.temperature_c)
                          ? `${h.conditions.temperature_c[0]}–${h.conditions.temperature_c[1]} °C`
                          : `${h.conditions.temperature_c} °C`}
                        {h.yield_pct != null && ` · Yield: ${h.yield_pct}%`}
                      </p>
                    )}
                    {h.reference && <Reference ref={h.reference} />}
                    <p className="text-[11px] text-muted-foreground/50">
                      {isExact ? "exact match" : `similarity ${(simPct * 100).toFixed(0)}%`}
                      {h.source === "production" && <span className="ml-1 opacity-60">· USPTO</span>}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <p className="text-[11px] text-muted-foreground/40 mt-1">
        Suggestions are data-backed; they are not guaranteed optimal or safe. Always verify conditions experimentally.
      </p>
    </div>
  );
}

// ── Row helper ────────────────────────────────────────────────────────────────

function Row({
  label,
  support,
  children,
}: {
  label: string;
  support?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between px-2.5 py-1.5 gap-2">
      <span className="text-[12px] text-muted-foreground min-w-[64px]">{label}</span>
      <div className="flex items-center gap-1.5 flex-1 justify-end">
        {children}
        {support && <SupportBadge level={support} compact />}
      </div>
    </div>
  );
}
