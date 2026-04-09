import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import {
  ArrowLeft, Search, Loader2, AlertTriangle, Info,
  ChevronDown, ChevronUp, Download, BookOpen,
  Shield, FlaskConical, Microscope, FileText,
  CheckCircle2, AlertCircle, XCircle, Beaker,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Suggestion {
  display_name: string;
  primary_name: string;
  secondary_text: string;
  match_type: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
}

interface RetroStep {
  step_number: number;
  transformation: string;
  reagents: { name: string; equiv: number | null }[];
  conditions: { temperature_C: number; time_h: number; atmosphere: string; special_equipment: string[] };
  workup: string;
  expected_yield_percent: number;
  hazards: string[];
}

interface RetroRoute {
  route_id: string;
  label: string;
  origin_type: "LITERATURE" | "LITERATURE_ADAPTED" | "AI_PREDICTED";
  overall_score_0_to_100: number;
  rating_label: string;
  literature_support: { level: "HIGH" | "MEDIUM" | "LOW"; references: { citation_text: string; reference_type: string }[] };
  route_summary: string;
  starting_materials: { name: string; availability: string; cost_tier: string }[];
  steps: RetroStep[];
  sop_summary: { title: string; procedure_outline: string[]; characterisation_plan: string[] };
  teaching_notes?: string[];
}

interface RetroResult {
  routing: "OK" | "HUMAN_REVIEW_NEEDED";
  target_resolution: {
    input_query: string;
    resolved_name: string;
    synonyms: string[];
    molecular_formula: string;
    confidence: "HIGH" | "MEDIUM" | "LOW";
    ambiguity_note: string | null;
  };
  ui_status: {
    show_warning: boolean;
    warning_level: "none" | "info" | "warning" | "critical";
    warning_message: string | null;
  };
  routes: RetroRoute[];
  ranking_basis: { criteria: string[]; explanation: string };
  human_review: { needed: boolean; reason: string | null };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function originBadge(type: RetroRoute["origin_type"]) {
  const cfg = {
    LITERATURE: { label: "Literature", cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
    LITERATURE_ADAPTED: { label: "Literature Adapted", cls: "bg-sky-500/10 text-sky-400 border-sky-500/20" },
    AI_PREDICTED: { label: "AI Predicted", cls: "bg-violet-500/10 text-violet-400 border-violet-500/20" },
  }[type] ?? { label: type, cls: "bg-muted/50 text-muted-foreground border-border" };
  return <span className={cn("text-[9px] font-mono font-medium tracking-wider uppercase px-1.5 py-0.5 rounded border", cfg.cls)}>{cfg.label}</span>;
}

function litSupportBadge(level: "HIGH" | "MEDIUM" | "LOW") {
  const cfg = {
    HIGH: { cls: "text-emerald-400", label: "High literature support" },
    MEDIUM: { cls: "text-amber-400", label: "Moderate literature support" },
    LOW: { cls: "text-muted-foreground/60", label: "Limited literature support" },
  }[level];
  return <span className={cn("text-[9px] font-mono", cfg.cls)}>{cfg.label}</span>;
}

function ScoreBar({ label, value, pct }: { label: string; value?: number; pct: number }) {
  const c = pct >= 70 ? "bg-emerald-500/80" : pct >= 45 ? "bg-amber-500/80" : "bg-red-500/80";
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[9px] text-muted-foreground/60">
        <span>{label}</span>
        <span className="font-mono text-foreground/60">{pct}</span>
      </div>
      <div className="h-[3px] rounded-full bg-border overflow-hidden">
        <motion.div className={cn("h-full rounded-full", c)} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.5, ease: "easeOut" }} />
      </div>
    </div>
  );
}

// ── Warning Banner ────────────────────────────────────────────────────────────

function WarningBanner({ level, message }: { level: "info" | "warning" | "critical"; message: string }) {
  const cfg = {
    info: { cls: "bg-sky-950/30 border-sky-500/20 text-sky-300/80", Icon: Info },
    warning: { cls: "bg-amber-950/30 border-amber-500/20 text-amber-300/80", Icon: AlertTriangle },
    critical: { cls: "bg-red-950/30 border-red-500/20 text-red-300/80", Icon: XCircle },
  }[level];
  return (
    <div className={cn("flex items-start gap-2 px-3 py-2.5 rounded-lg border text-[11px] leading-relaxed", cfg.cls)}>
      <cfg.Icon className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
      {message}
    </div>
  );
}

// ── Route Card ────────────────────────────────────────────────────────────────

type RouteTab = "steps" | "sop" | "teaching";

function RouteCard({ route, rank, mode }: { route: RetroRoute; rank: number; mode: string }) {
  const [open, setOpen] = useState(rank === 0);
  const [tab, setTab] = useState<RouteTab>("steps");
  const score = route.overall_score_0_to_100;
  const scoreColor = score >= 75 ? "text-emerald-400" : score >= 55 ? "text-amber-400" : "text-red-400";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: rank * 0.06 }}
      className="border border-border/60 rounded-lg bg-card overflow-hidden"
    >
      {/* Header row */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-start gap-4 px-4 py-3.5 text-left hover:bg-muted/20 transition-colors group"
      >
        {/* Rank + Score */}
        <div className="flex-shrink-0 flex flex-col items-center pt-0.5 w-11">
          <div className="text-[9px] font-mono text-muted-foreground/40">#{rank + 1}</div>
          <div className={cn("text-2xl font-bold tabular-nums leading-tight", scoreColor)}>{score}</div>
          <div className="text-[8px] text-muted-foreground/30 font-mono">/100</div>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-foreground">{route.label}</span>
            {originBadge(route.origin_type)}
          </div>
          <p className="text-[11px] text-muted-foreground/70 leading-relaxed line-clamp-2">{route.route_summary}</p>
          <div className="flex items-center gap-2.5 text-[10px] text-muted-foreground/45 font-mono flex-wrap">
            <span>{route.steps.length} step{route.steps.length !== 1 ? "s" : ""}</span>
            <span>·</span>
            <span>{route.starting_materials.length} starting material{route.starting_materials.length !== 1 ? "s" : ""}</span>
            <span>·</span>
            {litSupportBadge(route.literature_support.level)}
            <span>·</span>
            <span className="text-foreground/40">{route.rating_label}</span>
          </div>
        </div>

        <div className="flex-shrink-0 text-muted-foreground/30 group-hover:text-muted-foreground/60 transition-colors mt-1">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {/* Expanded */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="border-t border-border/40 px-4 pt-3.5 pb-4 space-y-3.5">
              {/* Score bar (single overall) */}
              <ScoreBar label="Overall Feasibility Score" pct={score} />

              {/* Starting materials */}
              <div>
                <div className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-1.5">Starting Materials</div>
                <div className="flex flex-wrap gap-1.5">
                  {route.starting_materials.map((sm, i) => (
                    <div key={i} className="flex items-center gap-1.5 px-2 py-1 bg-muted/30 border border-border/50 rounded text-[10px]">
                      <Beaker className="w-2.5 h-2.5 text-primary/50 flex-shrink-0" />
                      <span className="text-foreground/80">{sm.name}</span>
                      <span className="text-muted-foreground/40">{sm.availability}</span>
                      <span className={cn("font-mono text-[9px]",
                        sm.cost_tier === "low" ? "text-emerald-400/60" :
                        sm.cost_tier === "high" ? "text-red-400/60" : "text-amber-400/60"
                      )}>{sm.cost_tier?.toUpperCase()}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tabs */}
              <div>
                <div className="flex gap-0 border-b border-border/40 mb-3">
                  {([
                    { id: "steps" as RouteTab, label: "Synthetic Steps", icon: FlaskConical },
                    { id: "sop" as RouteTab, label: "SOP Summary", icon: FileText },
                    ...(mode === "TEACHING_DETAILED" && route.teaching_notes?.length ? [{ id: "teaching" as RouteTab, label: "Teaching Notes", icon: BookOpen }] : []),
                  ]).map(t => (
                    <button key={t.id} onClick={() => setTab(t.id)}
                      className={cn(
                        "flex items-center gap-1 px-3 py-2 text-[10px] font-medium border-b-2 transition-colors -mb-px",
                        tab === t.id ? "border-primary text-primary" : "border-transparent text-muted-foreground/50 hover:text-muted-foreground"
                      )}
                    >
                      <t.icon className="w-3 h-3" />{t.label}
                    </button>
                  ))}
                </div>

                {/* Steps tab */}
                {tab === "steps" && (
                  <div className="space-y-2.5">
                    {route.steps.map((step, si) => (
                      <div key={si} className="flex gap-3">
                        <div className="flex-shrink-0 w-5 h-5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[9px] font-mono font-bold flex items-center justify-center mt-0.5">{step.step_number}</div>
                        <div className="flex-1 min-w-0 bg-muted/20 border border-border/40 rounded-md p-3 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[11px] font-medium text-foreground">{step.transformation}</p>
                            <div className="flex-shrink-0 text-right">
                              <div className="text-xs font-semibold text-emerald-400">{step.expected_yield_percent}%</div>
                              <div className="text-[8px] text-muted-foreground/40">yield</div>
                            </div>
                          </div>

                          {/* Reagents */}
                          <div className="flex flex-wrap gap-1">
                            {step.reagents.map((r, ri) => (
                              <span key={ri} className="text-[9px] px-1.5 py-0.5 bg-card border border-border/50 rounded font-mono text-foreground/60">
                                {r.name}{r.equiv !== null ? ` ×${r.equiv}` : ""}
                              </span>
                            ))}
                          </div>

                          {/* Conditions */}
                          <div className="flex flex-wrap gap-2.5 text-[9px] font-mono text-muted-foreground/50">
                            <span>{step.conditions.temperature_C}°C</span>
                            <span>{step.conditions.time_h} h</span>
                            <span>{step.conditions.atmosphere}</span>
                            {step.conditions.special_equipment.map((e, ei) => <span key={ei} className="text-primary/40">{e}</span>)}
                          </div>

                          <p className="text-[9px] text-muted-foreground/50 italic">{step.workup}</p>

                          {step.hazards.length > 0 && (
                            <div className="space-y-0.5 pt-0.5 border-t border-border/30">
                              {step.hazards.map((h, hi) => (
                                <div key={hi} className="flex items-start gap-1 text-[9px] text-amber-400/70">
                                  <AlertTriangle className="w-2.5 h-2.5 flex-shrink-0 mt-px" />{h}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* SOP tab */}
                {tab === "sop" && (
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-foreground">{route.sop_summary.title}</div>
                    <div>
                      <div className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-1.5">Procedure Outline</div>
                      <ol className="space-y-1 list-decimal list-inside">
                        {route.sop_summary.procedure_outline.map((p, pi) => (
                          <li key={pi} className="text-[11px] text-foreground/70 leading-relaxed">{p}</li>
                        ))}
                      </ol>
                    </div>
                    {route.sop_summary.characterisation_plan.length > 0 && (
                      <div>
                        <div className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-1.5">Characterisation Plan</div>
                        <ul className="space-y-1">
                          {route.sop_summary.characterisation_plan.map((c, ci) => (
                            <li key={ci} className="flex items-start gap-1.5 text-[10px] text-muted-foreground/65">
                              <Microscope className="w-3 h-3 text-primary/40 flex-shrink-0 mt-0.5" />{c}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {route.literature_support.references.length > 0 && (
                      <div>
                        <div className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-1.5">Literature References</div>
                        <ul className="space-y-1">
                          {route.literature_support.references.map((ref, ri) => (
                            <li key={ri} className="flex items-start gap-1.5 text-[10px] text-muted-foreground/55">
                              <BookOpen className="w-3 h-3 text-primary/30 flex-shrink-0 mt-0.5" />
                              <span>{ref.citation_text}</span>
                              <span className="text-muted-foreground/30 font-mono">[{ref.reference_type}]</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Teaching tab */}
                {tab === "teaching" && route.teaching_notes && (
                  <div className="space-y-2">
                    {route.teaching_notes.map((n, ni) => (
                      <div key={ni} className="flex items-start gap-2 p-2.5 bg-primary/5 border border-primary/15 rounded-md text-[11px] text-foreground/70 leading-relaxed">
                        <BookOpen className="w-3.5 h-3.5 text-primary/40 flex-shrink-0 mt-0.5" />{n}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Autocomplete Combobox ──────────────────────────────────────────────────────

function MoleculeAutocomplete({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (name: string) => void;
}) {
  const [inputText, setInputText] = useState(value);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [noMatch, setNoMatch] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const fetchSuggestions = useCallback(async (q: string) => {
    if (q.trim().length < 2) {
      setSuggestions([]);
      setNoMatch(false);
      setOpen(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/reactions/autocomplete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, limit: 8 }),
      });
      const data = await res.json();
      const suggs: Suggestion[] = data.suggestions ?? [];
      setSuggestions(suggs);
      setNoMatch(suggs.length === 0);
      setOpen(true);
      setActiveIndex(-1);
    } catch {
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const q = e.target.value;
    setInputText(q);
    onSelect(q); // keep parent synced for direct-type submit
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => fetchSuggestions(q), 340);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex(i => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(i => Math.max(i - 1, -1));
    } else if (e.key === "Enter") {
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        e.preventDefault();
        pick(suggestions[activeIndex].primary_name);
      } else {
        setOpen(false);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  function pick(name: string) {
    setInputText(name);
    onSelect(name);
    setOpen(false);
    setSuggestions([]);
    setNoMatch(false);
    inputRef.current?.focus();
  }

  // Scroll active item into view
  useEffect(() => {
    if (activeIndex >= 0 && listRef.current) {
      const item = listRef.current.children[activeIndex] as HTMLElement;
      item?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex]);

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/40 pointer-events-none" />
        {loading && <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground/40 animate-spin pointer-events-none" />}
        <input
          ref={inputRef}
          value={inputText}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="e.g. paracetamol, aspirin, caffeine"
          className="w-full bg-input border border-border/70 rounded-md pl-8 pr-8 py-2 text-xs text-foreground placeholder:text-muted-foreground/35 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/15 transition-all"
        />
      </div>
      <p className="text-[9px] text-muted-foreground/40 mt-1 font-mono">
        Search by common name, IUPAC name, or synonym
      </p>

      {/* Dropdown */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute z-50 w-full mt-1 bg-popover border border-border/60 rounded-lg shadow-xl overflow-hidden"
          >
            {noMatch ? (
              <div className="px-3 py-2.5 text-[10px] text-muted-foreground/55 italic">
                No exact match — press Enter to search this query directly.
              </div>
            ) : (
              <ul ref={listRef} className="max-h-48 overflow-y-auto py-1">
                {suggestions.map((s, i) => (
                  <li key={i}
                    onMouseDown={() => pick(s.primary_name)}
                    className={cn(
                      "px-3 py-2 cursor-pointer transition-colors",
                      activeIndex === i ? "bg-primary/10" : "hover:bg-muted/40"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium text-foreground">{s.display_name}</span>
                      {s.confidence === "HIGH" && <CheckCircle2 className="w-3 h-3 text-emerald-500/60 flex-shrink-0" />}
                    </div>
                    <div className="text-[9px] text-muted-foreground/50 font-mono mt-0.5">{s.secondary_text}</div>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Max Steps Control ─────────────────────────────────────────────────────────

function MaxStepsControl({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const MIN = 1;
  const MAX = 30;

  function clamp(n: number) {
    return Math.max(MIN, Math.min(MAX, Math.round(n)));
  }

  function handleSlider(e: React.ChangeEvent<HTMLInputElement>) {
    onChange(Number(e.target.value));
  }

  function handleInput(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = parseInt(e.target.value, 10);
    if (!isNaN(raw)) onChange(clamp(raw));
  }

  function handleInputBlur(e: React.FocusEvent<HTMLInputElement>) {
    const raw = parseInt(e.target.value, 10);
    onChange(isNaN(raw) ? value : clamp(raw));
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/40">Max Steps</label>
        <input
          type="number"
          min={MIN}
          max={MAX}
          value={value}
          onChange={handleInput}
          onBlur={handleInputBlur}
          className="w-12 text-right bg-input border border-border/60 rounded px-1.5 py-0.5 text-xs font-mono text-foreground focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/10 transition-all"
        />
      </div>
      <input
        type="range"
        min={MIN}
        max={MAX}
        value={value}
        onChange={handleSlider}
        className="w-full cursor-pointer"
      />
      <p className="text-[9px] text-muted-foreground/35 font-mono">Preferred maximum number of synthetic steps</p>
    </div>
  );
}

// ── Amount + Unit Control ──────────────────────────────────────────────────────

type AmountUnit = "mg" | "g" | "kg" | "mmol" | "mol";
const AMOUNT_UNITS: AmountUnit[] = ["mg", "g", "kg", "mmol", "mol"];

function AmountControl({
  amount,
  unit,
  onAmountChange,
  onUnitChange,
}: {
  amount: string;
  unit: AmountUnit;
  onAmountChange: (v: string) => void;
  onUnitChange: (u: AmountUnit) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/40">Target Amount</label>
      <div className="flex gap-1.5">
        <input
          type="number"
          min={0}
          step="any"
          value={amount}
          onChange={e => onAmountChange(e.target.value)}
          placeholder="optional"
          className="flex-1 min-w-0 bg-input border border-border/60 rounded px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/10 transition-all"
        />
        <select
          value={unit}
          onChange={e => onUnitChange(e.target.value as AmountUnit)}
          className="bg-input border border-border/60 rounded px-2 py-1.5 text-xs font-mono text-foreground focus:outline-none focus:border-primary/40 cursor-pointer"
        >
          {AMOUNT_UNITS.map(u => <option key={u} value={u}>{u}</option>)}
        </select>
      </div>
      <p className="text-[9px] text-muted-foreground/35 font-mono">Used for route practicality, scale, and SOP planning</p>
    </div>
  );
}

// ── Sidebar form input ─────────────────────────────────────────────────────────

function SidebarLabel({ children }: { children: React.ReactNode }) {
  return <div className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-1.5">{children}</div>;
}

function SidebarSection({ children }: { children: React.ReactNode }) {
  return <div className="space-y-1.5">{children}</div>;
}

const AVOID_FLAGS = [
  { id: "explosives", label: "Explosives" },
  { id: "highly_toxic", label: "Highly Toxic" },
  { id: "carcinogenic", label: "Carcinogenic" },
  { id: "highly_halogenated_solvents", label: "Halogenated Solvents" },
];

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function RetroPage() {
  const [, navigate] = useLocation();

  // Form state
  const [resolvedQuery, setResolvedQuery] = useState("");
  const [context, setContext] = useState("");
  const [mode, setMode] = useState<"STANDARD" | "TEACHING_DETAILED" | "QUICK_OVERVIEW">("STANDARD");
  const [scale, setScale] = useState<"lab" | "pilot" | "production">("lab");
  const [maxSteps, setMaxSteps] = useState(8);
  const [amount, setAmount] = useState("");
  const [amountUnit, setAmountUnit] = useState<AmountUnit>("g");
  const [avoidFlags, setAvoidFlags] = useState<Set<string>>(new Set());
  const [avoidReagents, setAvoidReagents] = useState("");

  // Results
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RetroResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggleAvoid(id: string) {
    setAvoidFlags(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
  }

  async function runSearch() {
    if (!resolvedQuery.trim()) return;
    setLoading(true);
    setResult(null);
    setError(null);

    const body = {
      target: {
        query: resolvedQuery.trim(),
        context: context.trim() || undefined,
        amount: amount !== "" ? Number(amount) : undefined,
        amount_unit: amountUnit,
        max_steps: maxSteps,
        mode,
        scale,
        avoid_hazard_classes: [...avoidFlags],
        avoid_reagents: avoidReagents.split(",").map(s => s.trim()).filter(Boolean),
      },
    };

    try {
      const res = await fetch("/api/reactions/retrosynthesis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const raw = await res.json() as any;

      // Normalize: handle both new (target_resolution) and old (target_normalised) API shapes
      if (!raw.target_resolution) {
        const tn = raw.target_normalised ?? {};
        raw.target_resolution = {
          input_query: resolvedQuery,
          resolved_name: tn.name_normalised ?? resolvedQuery,
          synonyms: [],
          molecular_formula: "",
          confidence: tn.uncertainty_level === "LOW" ? "LOW" : tn.uncertainty_level === "MEDIUM" ? "MEDIUM" : "HIGH",
          ambiguity_note: null,
        };
      }
      if (!raw.ui_status) {
        raw.ui_status = { show_warning: false, warning_level: "none", warning_message: null };
      }
      if (!raw.human_review) {
        raw.human_review = { needed: raw.routing === "HUMAN_REVIEW_NEEDED", reason: (raw.warnings ?? [])[0] ?? null };
      }
      if (!raw.ranking_basis && raw.ranking_explanation) {
        raw.ranking_basis = { criteria: [], explanation: raw.ranking_explanation };
      }

      setResult(raw as RetroResult);
    } catch (e: any) {
      setError(e?.message ?? "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }

  function downloadJSON() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `retro_${resolvedQuery.replace(/\s+/g, "_").toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const canSubmit = resolvedQuery.trim().length > 0 && !loading;

  return (
    <div className="min-h-screen w-full bg-background flex flex-col overflow-auto">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/95 border-b border-border/60 flex items-center px-5 h-12 gap-3">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-1.5 text-[11px] text-muted-foreground/60 hover:text-foreground transition-colors font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Virtual Lab
        </button>
        <div className="w-px h-4 bg-border" />
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-primary/70" />
          <span className="text-sm font-semibold text-foreground tracking-tight">Retrosynthesis</span>
          <span className="text-[9px] text-muted-foreground/40 font-mono tracking-wide">& Route Explorer</span>
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          {result && (
            <button
              onClick={downloadJSON}
              className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground/60 hover:text-foreground transition-colors border border-border/60 rounded px-2 py-1"
            >
              <Download className="w-3 h-3" /> Export JSON
            </button>
          )}
          <span className="text-[9px] font-mono px-1.5 py-0.5 bg-muted/40 border border-border rounded text-muted-foreground/40 tracking-widest">SANDBOX</span>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <aside className="w-64 flex-shrink-0 border-r border-border/50 bg-card/30 px-4 py-5 space-y-4 overflow-y-auto">

          {/* Molecule search */}
          <SidebarSection>
            <SidebarLabel>Target Molecule</SidebarLabel>
            <MoleculeAutocomplete value={resolvedQuery} onSelect={setResolvedQuery} />
          </SidebarSection>

          {/* Context */}
          <SidebarSection>
            <SidebarLabel>Context (optional)</SidebarLabel>
            <textarea
              value={context}
              onChange={e => setContext(e.target.value)}
              placeholder="e.g. academic lab, high purity required, low solvent…"
              rows={2}
              className="w-full bg-input border border-border/60 rounded-md px-2.5 py-2 text-xs text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/10 transition-all resize-none"
            />
          </SidebarSection>

          {/* Mode */}
          <SidebarSection>
            <SidebarLabel>Analysis Mode</SidebarLabel>
            <div className="space-y-0.5">
              {([
                ["STANDARD", "Standard"],
                ["TEACHING_DETAILED", "Teaching / Detailed"],
                ["QUICK_OVERVIEW", "Quick Overview"],
              ] as [typeof mode, string][]).map(([val, label]) => (
                <button key={val} onClick={() => setMode(val)}
                  className={cn(
                    "w-full text-left px-2.5 py-1.5 rounded text-xs transition-colors border",
                    mode === val
                      ? "bg-primary/10 text-primary border-primary/20"
                      : "text-muted-foreground/60 border-transparent hover:bg-muted/30 hover:text-foreground/70"
                  )}
                >{label}</button>
              ))}
            </div>
          </SidebarSection>

          {/* Scale */}
          <SidebarSection>
            <SidebarLabel>Scale</SidebarLabel>
            <div className="flex gap-1">
              {(["lab", "pilot", "production"] as typeof scale[]).map(s => (
                <button key={s} onClick={() => setScale(s)}
                  className={cn(
                    "flex-1 py-1 rounded text-[10px] font-mono capitalize border transition-colors",
                    scale === s ? "bg-primary/10 text-primary border-primary/20" : "text-muted-foreground/40 border-border/50 hover:border-border"
                  )}
                >{s}</button>
              ))}
            </div>
          </SidebarSection>

          {/* Max Steps */}
          <MaxStepsControl value={maxSteps} onChange={setMaxSteps} />

          {/* Amount */}
          <AmountControl
            amount={amount}
            unit={amountUnit}
            onAmountChange={setAmount}
            onUnitChange={setAmountUnit}
          />

          {/* Avoid hazard classes */}
          <SidebarSection>
            <SidebarLabel>Avoid Hazard Classes</SidebarLabel>
            <div className="space-y-1">
              {AVOID_FLAGS.map(f => (
                <label key={f.id} className="flex items-center gap-2 cursor-pointer">
                  <div
                    onClick={() => toggleAvoid(f.id)}
                    className={cn(
                      "w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer",
                      avoidFlags.has(f.id) ? "bg-primary border-primary" : "border-border/60 hover:border-primary/40"
                    )}
                  >
                    {avoidFlags.has(f.id) && <CheckCircle2 className="w-2.5 h-2.5 text-background" />}
                  </div>
                  <span className="text-[10px] text-muted-foreground/60 hover:text-muted-foreground/80 transition-colors select-none" onClick={() => toggleAvoid(f.id)}>{f.label}</span>
                </label>
              ))}
            </div>
          </SidebarSection>

          {/* Avoid reagents */}
          <SidebarSection>
            <SidebarLabel>Avoid Reagents</SidebarLabel>
            <input
              value={avoidReagents}
              onChange={e => setAvoidReagents(e.target.value)}
              placeholder="e.g. phosgene, HF (comma-separated)"
              className="w-full bg-input border border-border/60 rounded-md px-2.5 py-2 text-xs text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/10 transition-all"
            />
          </SidebarSection>

          {/* Submit */}
          <button
            onClick={runSearch}
            disabled={!canSubmit}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-md bg-primary/15 border border-primary/25 text-primary text-xs font-semibold hover:bg-primary/22 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {loading
              ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Generating routes…</>
              : <><Search className="w-3.5 h-3.5" />Generate Routes</>}
          </button>
        </aside>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-6">

          {/* Idle state */}
          {!loading && !result && !error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center py-20 gap-4 text-center">
              <div className="w-12 h-12 rounded-xl bg-primary/8 border border-primary/15 flex items-center justify-center">
                <FlaskConical className="w-6 h-6 text-primary/40" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground/70">Retrosynthesis & Route Explorer</h2>
                <p className="text-xs text-muted-foreground/45 mt-1.5 max-w-xs leading-relaxed">
                  Search for a target molecule to generate ranked synthetic routes with step-by-step conditions, SOP drafts, literature support, and safety profiles.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2.5 mt-2">
                {([
                  ["Literature Routes", BookOpen],
                  ["AI-Predicted Routes", FlaskConical],
                  ["Safety Profiles", Shield],
                ] as [string, any][]).map(([label, Icon]) => (
                  <div key={label} className="flex flex-col items-center gap-1.5 px-3 py-2.5 border border-border/40 rounded-lg text-[9px] text-muted-foreground/40">
                    <Icon className="w-4 h-4 text-primary/25" />{label}
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Loading */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <div className="flex items-center gap-2 text-foreground/70">
                <Loader2 className="w-4 h-4 animate-spin text-primary/70" />
                <span className="text-sm font-medium">Generating routes for <span className="text-primary/80 font-semibold">{resolvedQuery}</span></span>
              </div>
              <div className="w-48 h-0.5 bg-border rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-primary/60 rounded-full"
                  animate={{ x: ["-100%", "100%"] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                />
              </div>
              <p className="text-[10px] text-muted-foreground/40 font-mono">AI analysis in progress…</p>
            </div>
          )}

          {/* Error */}
          {error && !loading && (
            <div className="flex flex-col items-center justify-center py-20 gap-2.5">
              <AlertCircle className="w-6 h-6 text-destructive/60" />
              <p className="text-sm text-foreground/60">{error}</p>
              <button onClick={runSearch} className="text-xs text-primary/60 hover:text-primary transition-colors">Retry</button>
            </div>
          )}

          {/* Results */}
          {result && !loading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">

              {/* Target header */}
              <div className="pb-4 border-b border-border/40">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-base font-semibold text-foreground">
                        {result.target_resolution?.resolved_name ?? resolvedQuery}
                      </h2>
                      {result.target_resolution?.molecular_formula && (
                        <span className="text-xs font-mono text-muted-foreground/50 bg-muted/30 px-1.5 py-0.5 rounded border border-border/40">
                          {result.target_resolution.molecular_formula}
                        </span>
                      )}
                      {result.target_resolution?.confidence && (
                        <span className={cn("text-[9px] px-1.5 py-0.5 rounded border font-mono",
                          result.target_resolution.confidence === "HIGH" ? "bg-emerald-500/8 text-emerald-400 border-emerald-500/15" :
                          result.target_resolution.confidence === "MEDIUM" ? "bg-amber-500/8 text-amber-400 border-amber-500/15" :
                          "bg-red-500/8 text-red-400/80 border-red-500/15"
                        )}>{result.target_resolution.confidence} confidence</span>
                      )}
                    </div>
                    {(result.target_resolution?.synonyms?.length ?? 0) > 0 && (
                      <p className="text-[10px] text-muted-foreground/50">
                        Also known as: {result.target_resolution!.synonyms.slice(0, 3).join(", ")}
                      </p>
                    )}
                    {result.target_resolution?.ambiguity_note && (
                      <p className="text-[10px] text-amber-400/60 italic">{result.target_resolution.ambiguity_note}</p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-[10px] text-muted-foreground/40 font-mono">{result.routes?.length ?? 0} routes</div>
                  </div>
                </div>
              </div>

              {/* Warning banner */}
              {result.ui_status?.show_warning && result.ui_status.warning_level !== "none" && result.ui_status.warning_message && (
                <WarningBanner
                  level={result.ui_status.warning_level as "info" | "warning" | "critical"}
                  message={result.ui_status.warning_message}
                />
              )}

              {/* Human review */}
              {result.human_review?.needed && result.human_review.reason && (
                <WarningBanner level="critical" message={result.human_review.reason} />
              )}

              {/* Ranking basis */}
              {result.ranking_basis?.explanation && (
                <div className="flex items-start gap-2 px-3 py-2 bg-muted/15 border border-border/30 rounded-lg text-[10px] text-muted-foreground/55">
                  <Info className="w-3 h-3 text-primary/30 flex-shrink-0 mt-0.5" />
                  {result.ranking_basis.explanation}
                </div>
              )}

              {/* Routes */}
              <div className="space-y-2.5">
                {(result.routes ?? []).map((route, i) => (
                  <RouteCard key={route.route_id} route={route} rank={i} mode={mode} />
                ))}
              </div>
            </motion.div>
          )}
        </main>
      </div>
    </div>
  );
}
