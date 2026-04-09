import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import {
  Search, ArrowLeft, FlaskConical, ChevronDown, ChevronUp,
  Shield, BookOpen, Zap, Leaf, Clock, DollarSign, BarChart3,
  AlertTriangle, CheckCircle2, FileText, Microscope, Loader2,
  ChevronRight, Info, Download, ArrowUpRight, Beaker,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

interface RetroTarget {
  name: string;
  identifier_type: "NAME";
  desired_amount_g?: number;
  purity_requirement_percent?: number;
  context?: string;
}

interface RetroConstraints {
  max_steps: number;
  avoid: { hazard_classes: string[]; reagents: string[] };
  priorities: { yield: number; step_count: number; safety: number; cost: number; greenness: number };
  allowed_starting_materials: "COMMERCIAL_GENERAL";
  scale: "lab" | "pilot" | "production";
}

interface RetroReagent { name: string; equiv: number | null; role?: string }
interface RetroStep {
  step_number: number;
  transformation_summary: string;
  reaction_type: string;
  limiting_reagent: string;
  reagents: RetroReagent[];
  conditions: { temperature_C: number; time_h: number; atmosphere: string; pressure_bar: number; special_equipment: string[] };
  workup_purification: string;
  expected_yield_percent: number;
  hazards_step: string[];
  evidence: { has_literature_precedent: boolean; references: { type: string; citation: string; evidence_strength: string }[] };
}
interface RetroRoute {
  route_id: string;
  label: string;
  origin_type: "LITERATURE" | "LITERATURE_ADAPTED" | "AI_PREDICTED";
  novelty_comment: string;
  overall_score_0_to_100: number;
  scores_breakdown: { yield: number; step_count: number; safety: number; cost: number; greenness: number; overall_index: number };
  summary: string;
  starting_materials: { name: string; availability: string; estimated_cost_tier: string }[];
  steps: RetroStep[];
  route_level_hazards: { overall_safety_index_0_to_1: number; key_flags: string[] };
  sop_draft: { title: string; scope: string; steps: { step_number: number; instruction: string; equipment: string[]; safety_notes: string[] }[]; characterisation_plan: string[] };
  mj_labs_virtualisation_hint: { can_be_imported_to_virtual_lab: boolean; recommended_virtual_steps: any[] };
  teaching_notes?: string[];
}
interface RetroResult {
  routing: "OK" | "HUMAN_REVIEW_NEEDED";
  target_normalised: { name_normalised: string; suspected_structure_description: string; uncertainty_level: "LOW" | "MEDIUM" | "HIGH" };
  routes: RetroRoute[];
  ranking_explanation: string;
  warnings: string[];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function originBadge(type: RetroRoute["origin_type"]) {
  const cfg = {
    LITERATURE: { label: "Literature", cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20" },
    LITERATURE_ADAPTED: { label: "Literature Adapted", cls: "bg-sky-500/15 text-sky-400 border-sky-500/20" },
    AI_PREDICTED: { label: "AI Predicted", cls: "bg-violet-500/15 text-violet-400 border-violet-500/20" },
  }[type] ?? { label: type, cls: "bg-white/10 text-white/60 border-white/10" };
  return <span className={cn("text-[9px] font-mono font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded border", cfg.cls)}>{cfg.label}</span>;
}

function evidenceBadge(strength: string) {
  const cfg = { HIGH: "text-emerald-400", MEDIUM: "text-amber-400", LOW: "text-red-400" }[strength] ?? "text-white/40";
  return <span className={cn("text-[9px] font-mono", cfg)}>{strength}</span>;
}

function ScoreBar({ label, icon: Icon, value }: { label: string; icon: any; value: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const color = pct >= 70 ? "bg-emerald-500" : pct >= 45 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[10px]">
        <span className="flex items-center gap-1 text-muted-foreground/70">
          <Icon className="w-2.5 h-2.5" />{label}
        </span>
        <span className="font-mono text-foreground/80">{pct}</span>
      </div>
      <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
        <motion.div className={cn("h-full rounded-full", color)} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: "easeOut" }} />
      </div>
    </div>
  );
}

function BigScore({ value }: { value: number }) {
  const color = value >= 70 ? "text-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.35)]"
    : value >= 50 ? "text-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.35)]"
    : "text-red-400 shadow-[0_0_14px_rgba(248,113,113,0.35)]";
  return (
    <div className={cn("text-3xl font-display font-bold tabular-nums", color)}>{value}</div>
  );
}

type RouteTab = "steps" | "sop" | "hazards" | "teaching";

// ── Route Card ────────────────────────────────────────────────────────────────

function RouteCard({ route, rank, mode }: { route: RetroRoute; rank: number; mode: string }) {
  const [open, setOpen] = useState(rank === 0);
  const [tab, setTab] = useState<RouteTab>("steps");
  const sb = route.scores_breakdown;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: rank * 0.08 }}
      className="border border-white/[0.07] rounded-xl bg-white/[0.025] overflow-hidden"
    >
      {/* Header row */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-start gap-4 px-5 py-4 text-left hover:bg-white/[0.03] transition-colors group"
      >
        {/* Rank + score */}
        <div className="flex flex-col items-center gap-0.5 flex-shrink-0 pt-0.5 w-12">
          <div className="text-[10px] font-mono text-muted-foreground/40">#{rank + 1}</div>
          <BigScore value={route.overall_score_0_to_100} />
          <div className="text-[9px] text-muted-foreground/40 font-mono">/ 100</div>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-foreground">{route.label}</span>
            {originBadge(route.origin_type)}
            <span className="text-[9px] text-muted-foreground/40 font-mono">{route.route_id}</span>
          </div>
          <p className="text-[11px] text-muted-foreground/70 leading-relaxed line-clamp-2">{route.summary}</p>
          <div className="flex items-center gap-3 text-[10px] font-mono text-muted-foreground/50">
            <span>{route.steps.length} step{route.steps.length !== 1 ? "s" : ""}</span>
            <span>·</span>
            <span>{route.starting_materials.length} starting material{route.starting_materials.length !== 1 ? "s" : ""}</span>
            <span>·</span>
            <span className="italic">{route.novelty_comment}</span>
          </div>
        </div>

        {/* Chevron */}
        <div className="flex-shrink-0 mt-1 text-muted-foreground/40 group-hover:text-muted-foreground/70 transition-colors">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {/* Expanded detail */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="border-t border-white/[0.06] px-5 pt-4 pb-5 space-y-4">
              {/* Score bars */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 p-3 bg-black/20 rounded-lg border border-white/[0.05]">
                <ScoreBar label="Yield" icon={BarChart3} value={sb.yield} />
                <ScoreBar label="Steps" icon={Clock} value={sb.step_count} />
                <ScoreBar label="Safety" icon={Shield} value={sb.safety} />
                <ScoreBar label="Cost" icon={DollarSign} value={sb.cost} />
                <ScoreBar label="Green" icon={Leaf} value={sb.greenness} />
              </div>

              {/* Starting materials */}
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground/50 mb-2">Starting Materials</div>
                <div className="flex flex-wrap gap-2">
                  {route.starting_materials.map((sm, i) => (
                    <div key={i} className="flex items-center gap-1.5 px-2.5 py-1 bg-white/[0.04] border border-white/[0.07] rounded-md text-[10px]">
                      <Beaker className="w-3 h-3 text-primary/60 flex-shrink-0" />
                      <span className="text-foreground/80">{sm.name}</span>
                      <span className="text-muted-foreground/40">{sm.availability}</span>
                      <span className={cn("font-mono",
                        sm.estimated_cost_tier === "LOW" ? "text-emerald-400/70" :
                        sm.estimated_cost_tier === "HIGH" ? "text-red-400/70" : "text-amber-400/70"
                      )}>{sm.estimated_cost_tier}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tabs */}
              <div>
                <div className="flex gap-1 border-b border-white/[0.06] mb-3">
                  {([
                    { id: "steps", label: "Steps", icon: FlaskConical },
                    { id: "sop", label: "SOP Draft", icon: FileText },
                    { id: "hazards", label: "Hazards", icon: Shield },
                    ...(mode === "TEACHING_DETAILED" && route.teaching_notes?.length ? [{ id: "teaching", label: "Teaching Notes", icon: BookOpen }] : []),
                  ] as { id: RouteTab; label: string; icon: any }[]).map(t => (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-2 text-[10px] font-medium border-b-2 transition-colors -mb-px",
                        tab === t.id
                          ? "border-primary text-primary"
                          : "border-transparent text-muted-foreground/50 hover:text-muted-foreground"
                      )}
                    >
                      <t.icon className="w-3 h-3" />{t.label}
                    </button>
                  ))}
                </div>

                {/* Steps tab */}
                {tab === "steps" && (
                  <div className="space-y-3">
                    {route.steps.map((step, si) => (
                      <div key={si} className="flex gap-3">
                        <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-mono font-bold flex items-center justify-center mt-0.5">
                          {step.step_number}
                        </div>
                        <div className="flex-1 min-w-0 space-y-2 bg-black/20 rounded-lg border border-white/[0.05] p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-medium text-foreground">{step.transformation_summary}</p>
                              <p className="text-[10px] text-muted-foreground/50 font-mono mt-0.5">{step.reaction_type} · Limiting: {step.limiting_reagent}</p>
                            </div>
                            <div className="flex-shrink-0 text-right">
                              <div className="text-xs font-bold text-emerald-400">{step.expected_yield_percent}%</div>
                              <div className="text-[9px] text-muted-foreground/40">yield</div>
                            </div>
                          </div>

                          {/* Reagents */}
                          <div className="flex flex-wrap gap-1.5">
                            {step.reagents.map((r, ri) => (
                              <span key={ri} className="text-[9px] px-1.5 py-0.5 rounded bg-white/[0.06] text-foreground/70 font-mono">
                                {r.name}{r.equiv !== null ? ` (×${r.equiv})` : ""}{r.role ? ` [${r.role}]` : ""}
                              </span>
                            ))}
                          </div>

                          {/* Conditions */}
                          <div className="flex flex-wrap gap-3 text-[9px] font-mono text-muted-foreground/60">
                            <span>{step.conditions.temperature_C}°C</span>
                            <span>{step.conditions.time_h} h</span>
                            <span>{step.conditions.atmosphere}</span>
                            <span>{step.conditions.pressure_bar} bar</span>
                            {step.conditions.special_equipment.map((e, ei) => (
                              <span key={ei} className="text-primary/50">{e}</span>
                            ))}
                          </div>

                          {/* Workup */}
                          <p className="text-[10px] text-muted-foreground/60 italic">{step.workup_purification}</p>

                          {/* Hazards */}
                          {step.hazards_step.length > 0 && (
                            <div className="space-y-0.5">
                              {step.hazards_step.map((h, hi) => (
                                <div key={hi} className="flex items-start gap-1.5 text-[9px] text-amber-400/80">
                                  <AlertTriangle className="w-2.5 h-2.5 flex-shrink-0 mt-0.5" />{h}
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Evidence */}
                          <div className="flex items-center gap-1.5 text-[9px]">
                            <span className={cn("font-mono", step.evidence.has_literature_precedent ? "text-emerald-400/70" : "text-violet-400/70")}>
                              {step.evidence.has_literature_precedent ? "Literature precedent" : "AI-predicted"}
                            </span>
                            {step.evidence.references.map((ref, ri) => (
                              <span key={ri} className="text-muted-foreground/40">· {ref.citation} [{evidenceBadge(ref.evidence_strength)}]</span>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* SOP tab */}
                {tab === "sop" && (
                  <div className="space-y-3">
                    <div>
                      <div className="text-xs font-semibold text-foreground mb-0.5">{route.sop_draft.title}</div>
                      <div className="text-[10px] text-muted-foreground/60">{route.sop_draft.scope}</div>
                    </div>
                    <div className="space-y-2">
                      {route.sop_draft.steps.map((s, si) => (
                        <div key={si} className="flex gap-3 bg-black/20 rounded-lg border border-white/[0.05] p-3">
                          <div className="w-5 h-5 rounded bg-primary/10 text-primary text-[10px] font-mono font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{s.step_number}</div>
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <p className="text-[11px] text-foreground/80 leading-relaxed">{s.instruction}</p>
                            {s.equipment.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {s.equipment.map((e, ei) => (
                                  <span key={ei} className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary/70 font-mono">{e}</span>
                                ))}
                              </div>
                            )}
                            {s.safety_notes.map((n, ni) => (
                              <div key={ni} className="flex items-start gap-1 text-[9px] text-amber-400/70">
                                <AlertTriangle className="w-2.5 h-2.5 flex-shrink-0 mt-0.5" />{n}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    {route.sop_draft.characterisation_plan.length > 0 && (
                      <div>
                        <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground/50 mb-1.5">Characterisation Plan</div>
                        <ul className="space-y-1">
                          {route.sop_draft.characterisation_plan.map((c, ci) => (
                            <li key={ci} className="flex items-start gap-1.5 text-[10px] text-muted-foreground/70">
                              <Microscope className="w-3 h-3 text-primary/40 flex-shrink-0 mt-0.5" />{c}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Hazards tab */}
                {tab === "hazards" && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 p-3 bg-black/20 rounded-lg border border-white/[0.05]">
                      <div className="space-y-0.5">
                        <div className="text-[9px] text-muted-foreground/50 font-mono uppercase tracking-wider">Overall Safety Index</div>
                        <div className="flex items-baseline gap-1.5">
                          <span className={cn("text-2xl font-bold font-display",
                            route.route_level_hazards.overall_safety_index_0_to_1 >= 0.7 ? "text-emerald-400" :
                            route.route_level_hazards.overall_safety_index_0_to_1 >= 0.45 ? "text-amber-400" : "text-red-400"
                          )}>
                            {Math.round(route.route_level_hazards.overall_safety_index_0_to_1 * 100)}
                          </span>
                          <span className="text-muted-foreground/40 text-xs">/ 100</span>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      {route.route_level_hazards.key_flags.map((f, fi) => (
                        <div key={fi} className="flex items-start gap-2 p-2.5 bg-amber-950/20 border border-amber-500/15 rounded-lg text-[10px] text-amber-300/80">
                          <AlertTriangle className="w-3 h-3 text-amber-500 flex-shrink-0 mt-0.5" />{f}
                        </div>
                      ))}
                    </div>
                    {/* Per-step hazard rollup */}
                    <div className="space-y-1">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground/40 mb-1">Per-Step Hazards</div>
                      {route.steps.filter(s => s.hazards_step.length > 0).map(s => (
                        <div key={s.step_number} className="text-[10px] pl-2 border-l border-white/[0.05] space-y-0.5">
                          <div className="text-muted-foreground/50 font-mono">Step {s.step_number}</div>
                          {s.hazards_step.map((h, hi) => (
                            <div key={hi} className="text-amber-400/70">{h}</div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Teaching notes tab */}
                {tab === "teaching" && route.teaching_notes && (
                  <div className="space-y-2">
                    {route.teaching_notes.map((n, ni) => (
                      <div key={ni} className="flex items-start gap-2 p-3 bg-primary/5 border border-primary/15 rounded-lg text-[11px] text-foreground/75 leading-relaxed">
                        <BookOpen className="w-3.5 h-3.5 text-primary/50 flex-shrink-0 mt-0.5" />{n}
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

// ── Main Page ─────────────────────────────────────────────────────────────────

const AVOID_FLAGS = [
  { id: "explosives", label: "Explosives" },
  { id: "highly_toxic", label: "Highly Toxic" },
  { id: "carcinogenic", label: "Carcinogenic" },
  { id: "highly_halogenated_solvents", label: "Halogenated Solvents" },
];

export default function RetroPage() {
  const [, navigate] = useLocation();

  // Search form state
  const [targetName, setTargetName] = useState("");
  const [context, setContext] = useState("");
  const [mode, setMode] = useState<"STANDARD" | "TEACHING_DETAILED" | "QUICK_OVERVIEW">("STANDARD");
  const [scale, setScale] = useState<"lab" | "pilot" | "production">("lab");
  const [maxSteps, setMaxSteps] = useState(8);
  const [amountG, setAmountG] = useState<number | "">("");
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
    if (!targetName.trim()) return;
    setLoading(true);
    setResult(null);
    setError(null);

    const body = {
      target: {
        name: targetName.trim(),
        identifier_type: "NAME",
        ...(amountG !== "" ? { desired_amount_g: Number(amountG) } : {}),
        ...(context.trim() ? { context: context.trim() } : {}),
      },
      constraints: {
        max_steps: maxSteps,
        avoid: {
          hazard_classes: [...avoidFlags],
          reagents: avoidReagents.split(",").map(s => s.trim()).filter(Boolean),
        },
        priorities: { yield: 0.3, step_count: 0.2, safety: 0.2, cost: 0.15, greenness: 0.15 },
        allowed_starting_materials: "COMMERCIAL_GENERAL",
        scale,
      },
      mode,
    };

    try {
      const res = await fetch("/api/reactions/retrosynthesis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: RetroResult = await res.json();
      setResult(data);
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
    a.href = url; a.download = `retro_${targetName.replace(/\s+/g, "_")}.json`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen w-full bg-background flex flex-col overflow-auto">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-black/80 backdrop-blur-md border-b border-white/[0.06] flex items-center px-6 h-14 gap-4">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground/60 hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Virtual Lab
        </button>
        <div className="w-px h-4 bg-white/10" />
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
          <span className="font-display text-sm font-bold tracking-widest text-white">RETROSYNTHESIS</span>
          <span className="text-[9px] text-primary/50 font-mono tracking-wider uppercase">& Route Explorer</span>
        </div>
        <div className="ml-auto flex items-center gap-3">
          {result && (
            <button onClick={downloadJSON} className="flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground/60 hover:text-foreground transition-colors border border-white/[0.08] rounded px-2.5 py-1">
              <Download className="w-3 h-3" /> Export JSON
            </button>
          )}
          <span className="text-[10px] font-mono px-2 py-0.5 bg-primary/10 border border-primary/20 rounded text-primary/70">ENV: SANDBOX</span>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* ── Left sidebar ── */}
        <aside className="w-72 flex-shrink-0 border-r border-white/[0.06] bg-black/30 p-5 space-y-5 overflow-y-auto">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-3">Target Molecule</div>
            <input
              value={targetName}
              onChange={e => setTargetName(e.target.value)}
              onKeyDown={e => e.key === "Enter" && runSearch()}
              placeholder="e.g. paracetamol, aspirin, caffeine"
              className="w-full bg-black/40 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/15 transition-all"
            />
          </div>

          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-2">Context (optional)</div>
            <textarea
              value={context}
              onChange={e => setContext(e.target.value)}
              placeholder="e.g. small-scale academic lab, high purity required"
              rows={2}
              className="w-full bg-black/40 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/15 transition-all resize-none"
            />
          </div>

          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-2">Mode</div>
            <div className="space-y-1">
              {([
                ["STANDARD", "Standard"],
                ["TEACHING_DETAILED", "Teaching / Detailed"],
                ["QUICK_OVERVIEW", "Quick Overview"],
              ] as [typeof mode, string][]).map(([val, label]) => (
                <button key={val} onClick={() => setMode(val)}
                  className={cn("w-full text-left px-2.5 py-1.5 rounded text-[11px] transition-colors",
                    mode === val ? "bg-primary/15 text-primary border border-primary/25" : "text-muted-foreground/60 hover:bg-white/[0.04] border border-transparent"
                  )}
                >{label}</button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-2">Scale</div>
            <div className="flex gap-1">
              {(["lab", "pilot", "production"] as typeof scale[]).map(s => (
                <button key={s} onClick={() => setScale(s)}
                  className={cn("flex-1 py-1 rounded text-[10px] font-mono transition-colors capitalize border",
                    scale === s ? "bg-primary/15 text-primary border-primary/25" : "text-muted-foreground/40 border-white/[0.06] hover:border-white/[0.1]"
                  )}
                >{s}</button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-2">
              <span>Max Steps</span><span className="text-foreground/60">{maxSteps}</span>
            </div>
            <input type="range" min={2} max={12} value={maxSteps} onChange={e => setMaxSteps(Number(e.target.value))}
              className="w-full accent-primary h-1 cursor-pointer" />
          </div>

          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-2">Target Amount (g)</div>
            <input type="number" min={0} value={amountG} onChange={e => setAmountG(e.target.value === "" ? "" : Number(e.target.value))}
              placeholder="optional"
              className="w-full bg-black/40 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary/40 transition-all" />
          </div>

          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-2">Avoid Hazard Classes</div>
            <div className="space-y-1">
              {AVOID_FLAGS.map(f => (
                <label key={f.id} className="flex items-center gap-2 cursor-pointer group">
                  <div onClick={() => toggleAvoid(f.id)}
                    className={cn("w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0 transition-colors",
                      avoidFlags.has(f.id) ? "bg-primary border-primary" : "border-white/20 group-hover:border-white/40"
                    )}
                  >
                    {avoidFlags.has(f.id) && <CheckCircle2 className="w-2.5 h-2.5 text-black" />}
                  </div>
                  <span className="text-[10px] text-muted-foreground/60 group-hover:text-muted-foreground/80 transition-colors select-none" onClick={() => toggleAvoid(f.id)}>{f.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground/40 mb-1.5">Avoid Specific Reagents</div>
            <input value={avoidReagents} onChange={e => setAvoidReagents(e.target.value)}
              placeholder="e.g. phosgene, HF (comma-separated)"
              className="w-full bg-black/40 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary/40 transition-all" />
          </div>

          <button
            onClick={runSearch}
            disabled={!targetName.trim() || loading}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-primary/20 border border-primary/30 text-primary text-xs font-semibold hover:bg-primary/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {loading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating routes…</> : <><Search className="w-3.5 h-3.5" /> Generate Routes</>}
          </button>
        </aside>

        {/* ── Main content ── */}
        <main className="flex-1 overflow-y-auto p-6">
          {/* Idle state */}
          {!loading && !result && !error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-full flex flex-col items-center justify-center gap-4 text-center py-20">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <FlaskConical className="w-8 h-8 text-primary/50" />
              </div>
              <div>
                <h2 className="text-lg font-display font-bold text-foreground/80 tracking-wider">Retrosynthesis Explorer</h2>
                <p className="text-xs text-muted-foreground/50 mt-1 max-w-xs leading-relaxed">
                  Enter a target molecule name on the left. The engine will propose ranked synthetic routes with full step-by-step conditions, SOP drafts, and hazard profiles.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 mt-4 text-[10px] text-muted-foreground/40">
                {[["Literature Routes", BookOpen], ["AI-Predicted Routes", Zap], ["Safety Scoring", Shield]].map(([label, Icon]: any) => (
                  <div key={label} className="flex flex-col items-center gap-1.5 p-3 border border-white/[0.05] rounded-lg">
                    <Icon className="w-4 h-4 text-primary/30" />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Loading */}
          {loading && (
            <div className="h-full flex flex-col items-center justify-center gap-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
                <FlaskConical className="w-6 h-6 text-primary/60 absolute inset-0 m-auto" />
              </div>
              <div className="text-center">
                <p className="text-sm font-display tracking-wider text-foreground/70 animate-pulse">ANALYSING TARGET</p>
                <p className="text-[10px] text-muted-foreground/40 font-mono mt-1">Generating synthetic routes for <span className="text-primary/60">{targetName}</span>…</p>
              </div>
            </div>
          )}

          {/* Error */}
          {error && !loading && (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <AlertTriangle className="w-8 h-8 text-destructive/60" />
              <p className="text-sm text-destructive/80">{error}</p>
              <button onClick={runSearch} className="text-[10px] font-mono text-muted-foreground/60 hover:text-foreground transition-colors">Try again</button>
            </div>
          )}

          {/* Results */}
          {result && !loading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
              {/* Target header */}
              <div className="flex items-start gap-4 pb-4 border-b border-white/[0.06]">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-display font-bold text-foreground tracking-wide">{result.target_normalised.name_normalised}</h2>
                    <span className={cn("text-[9px] px-1.5 py-0.5 rounded border font-mono",
                      result.target_normalised.uncertainty_level === "LOW" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                      result.target_normalised.uncertainty_level === "MEDIUM" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" :
                      "bg-red-500/10 text-red-400 border-red-500/20"
                    )}>{result.target_normalised.uncertainty_level} CONFIDENCE</span>
                    {result.routing === "HUMAN_REVIEW_NEEDED" && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded border bg-red-500/10 text-red-400 border-red-500/20 font-mono">HUMAN REVIEW REQUIRED</span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground/60 mt-0.5">{result.target_normalised.suspected_structure_description}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-[10px] text-muted-foreground/40 font-mono">{result.routes.length} route{result.routes.length !== 1 ? "s" : ""} generated</div>
                </div>
              </div>

              {/* Warnings */}
              {result.warnings?.length > 0 && (
                <div className="space-y-1.5">
                  {result.warnings.map((w, wi) => (
                    <div key={wi} className="flex items-start gap-2 p-3 bg-red-950/30 border border-red-500/20 rounded-lg text-[10px] text-red-300/80">
                      <AlertTriangle className="w-3 h-3 text-red-500 flex-shrink-0 mt-0.5" />{w}
                    </div>
                  ))}
                </div>
              )}

              {/* Ranking explanation */}
              {result.ranking_explanation && (
                <div className="flex items-start gap-2 p-3 bg-white/[0.02] border border-white/[0.06] rounded-lg text-[10px] text-muted-foreground/60">
                  <Info className="w-3 h-3 text-primary/40 flex-shrink-0 mt-0.5" />{result.ranking_explanation}
                </div>
              )}

              {/* Routes */}
              <div className="space-y-3">
                {result.routes.map((route, i) => (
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
