import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import { useShell } from "@/components/shell/AppShell";
import {
  ArrowLeft, Search, Loader2, AlertTriangle, Info,
  ChevronDown, ChevronUp, Download, BookOpen,
  Shield, FlaskConical, Microscope, FileText,
  CheckCircle2, AlertCircle, XCircle, Beaker,
  ExternalLink, Copy, ClipboardCheck, Thermometer, Clock,
  Wind, Wrench, Play, Zap, ArrowRight, Link2, ChevronRight,
  Lock, ShieldAlert, Eye, Building2,
  ThumbsUp, ThumbsDown, Minus, RotateCcw, X, Pencil, Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { GuideChat } from "@/components/lab/guide-chat";
import { useToast } from "@/hooks/use-toast";
import { setPendingImport, buildImportPayloadFromRoute } from "@/lib/routeImport";
import jsPDF from "jspdf";
import {
  saveRetroRecoveryDraft,
  getRetroRecoveryDraft,
  clearRetroRecoveryDraft,
  type RetroRecoveryDraft,
} from "@/lib/formulation-storage";
import { useLabName } from "@/hooks/use-lab-name";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Suggestion {
  display_name: string;
  primary_name: string;
  secondary_text: string;
  match_type: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
}

interface SopMaterial {
  name: string;
  role?: string;
  amount?: number | null;
  unit?: string;
  mmol?: number | null;
  equiv?: number | null;
  concentration_or_grade?: string;
}

interface SopEquipmentItem {
  equipment_name?: string;
  name?: string;
  size?: string;
  purpose?: string;
  settings?: string;
  required?: boolean;
}

interface SopStep {
  step_number: number;
  step_title?: string;
  transformation?: string;
  scale_basis?: { limiting_reagent: SopMaterial };
  materials?: SopMaterial[];
  equipment?: SopEquipmentItem[];
  equipment_parameters?: Record<string, string | number>;
  conditions?: {
    temperature_C?: string | number;
    time?: string;
    time_h?: number;
    atmosphere?: string;
    pressure?: string;
    light_sensitive?: boolean;
    moisture_sensitive?: boolean;
  };
  procedure?: string[];
  monitoring?: string[];
  quench_and_workup?: string[];
  purification?: string[];
  expected_step_yield_percent?: number;
  safety_notes?: string[];
  waste_notes?: string[];
  characterisation_for_step?: string[];
  literature_links?: LiteratureRef[];
}

interface DetailedSop {
  title?: string;
  basis_of_scaling?: {
    target_product_amount?: number;
    target_product_unit?: string;
    estimated_product_mmol?: number;
  };
  general_requirements?: {
    fume_hood_required?: boolean;
    dry_glassware_required?: boolean;
    inert_atmosphere_required?: boolean;
    special_handling_notes?: string[];
  };
  route_level_equipment?: SopEquipmentItem[];
  steps?: SopStep[];
  final_product_handling?: { drying?: string; storage?: string };
  final_characterisation_plan?: { technique: string; purpose: string }[];
}

interface LiteratureRef {
  title: string;
  url?: string;
  citation_text?: string;
  support_level?: string;
  type?: string;
  reference_type?: string;
  /** Set by attachCitations: true if doc has a DOI, false if title-only */
  verified?: boolean;
  /** Corpus doc_id — present only on corpus-backed refs */
  doc_id?: string;
  journal?: string;
  year?: number;
  source_type?: string;
}

interface RouteMetrics {
  step_count?: number;
  expected_overall_yield_percent?: number;
  literature_support_level?: string;
  safety_level?: string;
}

interface RetroRoute {
  route_id: string;
  label: string;
  origin_type: "LITERATURE" | "LITERATURE_ADAPTED" | "AI_PREDICTED";
  overall_score_0_to_100: number;
  rating_label?: string;
  summary?: string;
  route_summary?: string;
  starting_materials: { name: string; availability: string; cost_tier: string }[];
  route_metrics?: RouteMetrics;
  detailed_sop?: DetailedSop;
  literature_references?: LiteratureRef[];
  literature_support?: { level: "HIGH" | "MEDIUM" | "LOW"; references: LiteratureRef[] };
  teaching_notes?: string[];
  engine_source?: "RDKIT_TEMPLATE";
  engine_score?: number;
  engine_yield_pct?: number;
  engine_route_id?: string;
  review_flags?: string[];
  tier?: {
    level: 1 | 2 | 3 | 4;
    label: string;
    description: string;
    penalties: string[];
    base_score: number;
    tier_adjusted_score: number;
    has_verified_literature: boolean;
    has_template_match: boolean;
  };
}

interface EngineInfo {
  python_service_available: boolean;
  target_smiles: string | null;
  python_routes_found: number;
  engine: string;
}

interface RetroResult {
  routing: "OK" | "HUMAN_REVIEW_NEEDED" | "BLOCKED" | "AUTHORIZED_RESEARCH_MODE";
  message?: string;
  target_resolution: {
    input_query?: string;
    resolved_name: string;
    synonyms: string[];
    molecular_formula?: string;
    formula?: string;
    confidence: "HIGH" | "MEDIUM" | "LOW";
    ambiguity_note?: string | null;
    classification?: "explosive" | "regulated_precursor" | "normal_target";
  };
  ui_status: {
    show_warning: boolean;
    warning_level: "none" | "info" | "warning" | "critical" | "high";
    warning_message: string | null;
  };
  access_control?: {
    mode: "PUBLIC_MODE" | "AUTHORIZED_RESEARCH_MODE";
    permission_required: boolean;
    audit_logging: boolean;
    warning_level: "critical" | "high" | "medium" | "none";
    permissions?: {
      routes: boolean;
      sop: boolean;
      export: boolean;
    };
  };
  restricted_research?: {
    allowed: boolean;
    note: string;
  };
  routes: RetroRoute[];
  engine_info?: EngineInfo;
  ranking_basis?: { criteria: string[]; explanation: string };
  human_review?: { needed: boolean; reason: string | null };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function originBadge(type: RetroRoute["origin_type"]) {
  const cfg = {
    LITERATURE: { label: "Literature", cls: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30" },
    LITERATURE_ADAPTED: { label: "Literature Adapted", cls: "bg-sky-500/15 text-sky-600 border-sky-500/30" },
    AI_PREDICTED: { label: "AI Predicted", cls: "bg-violet-500/15 text-violet-600 border-violet-500/30" },
  }[type] ?? { label: type, cls: "bg-muted/50 text-muted-foreground border-border" };
  return (
    <span className={cn("text-[12px] font-mono font-semibold tracking-wider uppercase px-2 py-0.5 rounded border", cfg.cls)}>
      {cfg.label}
    </span>
  );
}

function engineBadge(route: RetroRoute) {
  if (!route.engine_source) return null;
  return (
    <span className={cn(
      "text-[12px] font-mono font-semibold tracking-wider uppercase px-2 py-0.5 rounded border",
      "bg-amber-500/15 text-amber-600 border-amber-500/30"
    )}>
      RDKit Engine
    </span>
  );
}

function tierBadge(tier?: RetroRoute["tier"]) {
  if (!tier) return null;
  const cfg = {
    1: { label: "Tier 1 · Literature-exact", cls: "bg-emerald-500/15 text-emerald-700 border-emerald-500/40 dark:text-emerald-300" },
    2: { label: "Tier 2 · Template-grounded", cls: "bg-sky-500/15 text-sky-700 border-sky-500/40 dark:text-sky-300" },
    3: { label: "Tier 3 · Analog-supported", cls: "bg-violet-500/15 text-violet-700 border-violet-500/40 dark:text-violet-300" },
    4: { label: "Tier 4 · AI speculative", cls: "bg-orange-500/15 text-orange-700 border-orange-500/40 dark:text-orange-300" },
  }[tier.level];
  return (
    <span
      className={cn("text-[13px] font-bold tracking-wide px-2 py-0.5 rounded border", cfg.cls)}
      title={tier.description}
    >
      {cfg.label}
    </span>
  );
}

function litLevelBadge(level: "HIGH" | "MEDIUM" | "LOW" | string) {
  const cfg = {
    HIGH: { cls: "text-emerald-600", label: "High literature support" },
    MEDIUM: { cls: "text-amber-600", label: "Moderate literature support" },
    LOW: { cls: "text-muted-foreground/80", label: "Limited literature support" },
  }[level] ?? { cls: "text-muted-foreground/70", label: level };
  return <span className={cn("text-[13px] font-mono font-medium", cfg.cls)}>{cfg.label}</span>;
}

function ScoreBar({ label, pct }: { label: string; pct: number }) {
  const c = pct >= 70 ? "bg-emerald-500/80" : pct >= 45 ? "bg-amber-500/80" : "bg-red-500/80";
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[13px] text-muted-foreground/80">
        <span className="font-medium">{label}</span>
        <span className="font-mono font-semibold text-foreground/80">{pct}</span>
      </div>
      <div className="h-[4px] rounded-full bg-border overflow-hidden">
        <motion.div className={cn("h-full rounded-full", c)} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.5, ease: "easeOut" }} />
      </div>
    </div>
  );
}

// ── Warning Banner ─────────────────────────────────────────────────────────────

function WarningBanner({ level, message }: { level: "info" | "warning" | "critical"; message: string }) {
  const cfg = {
    info: { cls: "bg-sky-500/10 border-sky-500/30 text-sky-700", Icon: Info },
    warning: { cls: "bg-amber-500/10 border-amber-500/30 text-amber-700", Icon: AlertTriangle },
    critical: { cls: "bg-red-500/10 border-red-500/30 text-red-700", Icon: XCircle },
  }[level];
  return (
    <div className={cn("flex items-start gap-2.5 px-3.5 py-3 rounded-lg border text-xs font-medium leading-relaxed", cfg.cls)}>
      <cfg.Icon className="w-4 h-4 flex-shrink-0 mt-0.5" />
      {message}
    </div>
  );
}

// ── Molecule Image (PubChem 2D structure) ─────────────────────────────────────

function MoleculeImage({ name, size = 120 }: { name: string; size?: number }) {
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(name)}/PNG`;

  return (
    <div
      className="rounded-lg overflow-hidden bg-muted/20 border border-border/40 flex items-center justify-center flex-shrink-0"
      style={{ width: size, height: size }}
    >
      {status === "loading" && (
        <Loader2 className="w-4 h-4 text-muted-foreground/30 animate-spin" />
      )}
      {status === "error" && (
        <div className="flex flex-col items-center gap-1 p-2 text-center">
          <Beaker className="w-4 h-4 text-muted-foreground/25" />
          <span className="text-[11px] text-muted-foreground/30 font-mono leading-tight">no structure</span>
        </div>
      )}
      <img
        src={url}
        alt={`2D structure of ${name}`}
        width={size}
        height={size}
        className={cn("object-contain p-1", status !== "ok" && "hidden")}
        onLoad={() => setStatus("ok")}
        onError={() => setStatus("error")}
      />
    </div>
  );
}

// ── Route Feedback Widget ─────────────────────────────────────────────────────

type FeedbackRating = "good" | "acceptable" | "unrealistic";

function RouteFeedback({ retroId, routeId }: { retroId: string | null; routeId: string }) {
  const [selected, setSelected] = useState<FeedbackRating | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);

  if (!retroId) return null;

  const ratings: { id: FeedbackRating; label: string; Icon: React.ElementType; cls: string; activeCls: string }[] = [
    { id: "good", label: "Good route", Icon: ThumbsUp, cls: "border-border/50 text-muted-foreground/60 hover:border-emerald-500/40 hover:text-emerald-600", activeCls: "border-emerald-500/50 bg-emerald-500/10 text-emerald-600" },
    { id: "acceptable", label: "Acceptable", Icon: Minus, cls: "border-border/50 text-muted-foreground/60 hover:border-amber-500/40 hover:text-amber-600", activeCls: "border-amber-500/50 bg-amber-500/10 text-amber-600" },
    { id: "unrealistic", label: "Unrealistic", Icon: ThumbsDown, cls: "border-border/50 text-muted-foreground/60 hover:border-red-500/40 hover:text-red-600", activeCls: "border-red-500/50 bg-red-500/10 text-red-600" },
  ];

  async function submit() {
    if (!selected || submitting) return;
    setSubmitting(true);
    try {
      await fetch("/api/reactions/retro/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ retroId, routeId, rating: selected, notes: notes.trim() || undefined }),
      });
      setDone(true);
    } catch {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground/50 font-mono pt-2 border-t border-border/30">
        <CheckCircle2 className="w-3 h-3 text-emerald-500/60" />
        Feedback recorded — thanks
      </div>
    );
  }

  return (
    <div className="pt-3 border-t border-border/30 space-y-2">
      <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/55">Rate this route</p>
      <div className="flex items-center gap-2 flex-wrap">
        {ratings.map(r => (
          <button
            key={r.id}
            onClick={() => { setSelected(r.id); setShowNotes(true); }}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[12px] font-medium transition-all",
              selected === r.id ? r.activeCls : r.cls
            )}
          >
            <r.Icon className="w-3 h-3" />
            {r.label}
          </button>
        ))}
        {selected && (
          <button
            onClick={submit}
            disabled={submitting}
            className="ml-auto px-3 py-1.5 bg-primary/90 hover:bg-primary text-primary-foreground text-[12px] font-semibold rounded-md transition-colors disabled:opacity-50"
          >
            {submitting ? "Sending…" : "Submit"}
          </button>
        )}
      </div>
      {showNotes && (
        <textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Optional notes (e.g. what was wrong, what looks promising)…"
          rows={2}
          className="w-full bg-input border border-border/60 rounded-md px-2.5 py-1.5 text-[12px] text-foreground placeholder:text-muted-foreground/35 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/15 resize-none transition-all"
        />
      )}
    </div>
  );
}

// ── Degradation / By-products section ──────────────────────────────────────────

function DegradationSection({
  da,
  evidenceCls,
}: {
  da: {
    byproducts?: Array<{ name: string; formed_when?: string; evidence_level?: string; risk_note?: string }>;
    degradation_products?: Array<{ name: string; trigger?: string; timescale?: string; evidence_level?: string; mechanism_rationale?: string; risk_note?: string }>;
    warnings?: string[];
  };
  evidenceCls: (lvl?: string) => string;
}) {
  const [collapsed, setCollapsed] = useState(true);
  const hasContent =
    (da.byproducts?.length ?? 0) > 0 ||
    (da.degradation_products?.length ?? 0) > 0 ||
    (da.warnings?.length ?? 0) > 0;
  if (!hasContent) return null;
  return (
    <div className="border border-amber-500/30 rounded-lg overflow-hidden bg-amber-500/4">
      <button
        className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-amber-500/6 transition-colors"
        onClick={() => setCollapsed(c => !c)}
      >
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
          <span className="text-[13px] font-semibold text-amber-700 dark:text-amber-400">
            Degradation &amp; By-products
          </span>
          {collapsed && (
            <span className="text-[11px] text-amber-600/60 font-mono ml-1">
              {(da.byproducts?.length ?? 0) + (da.degradation_products?.length ?? 0)} item{(da.byproducts?.length ?? 0) + (da.degradation_products?.length ?? 0) !== 1 ? "s" : ""}
              {(da.warnings?.length ?? 0) > 0 ? `, ${da.warnings!.length} warning${da.warnings!.length !== 1 ? "s" : ""}` : ""}
            </span>
          )}
        </div>
        {collapsed ? <ChevronDown className="w-3.5 h-3.5 text-amber-600/60" /> : <ChevronUp className="w-3.5 h-3.5 text-amber-600/60" />}
      </button>
      {!collapsed && (
        <div className="px-3 pb-3 space-y-3 border-t border-amber-500/20">
          {/* Reaction by-products */}
          {(da.byproducts?.length ?? 0) > 0 && (
            <div className="pt-3">
              <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-2">Reaction By-products</div>
              <div className="space-y-1.5">
                {da.byproducts!.map((bp, i) => (
                  <div key={i} className="flex items-start justify-between gap-2 px-2.5 py-2 bg-muted/15 border border-border/40 rounded-md">
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-semibold text-foreground">{bp.name}</span>
                      {bp.formed_when && <span className="text-[12px] text-muted-foreground/60 ml-2">· {bp.formed_when}</span>}
                      {bp.risk_note && <p className="text-[12px] text-amber-700/80 dark:text-amber-400/80 mt-0.5">{bp.risk_note}</p>}
                    </div>
                    {bp.evidence_level && (
                      <span className={cn("text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border flex-shrink-0", evidenceCls(bp.evidence_level))}>
                        {bp.evidence_level.replace(/_/g, " ")}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* Storage degradation products */}
          {(da.degradation_products?.length ?? 0) > 0 && (
            <div className={cn((da.byproducts?.length ?? 0) > 0 ? "" : "pt-3")}>
              <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-2">Storage / Stability Degradation</div>
              <div className="space-y-1.5">
                {da.degradation_products!.map((dp, i) => (
                  <div key={i} className="px-2.5 py-2 bg-muted/15 border border-border/40 rounded-md space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">{dp.name}</span>
                      {dp.evidence_level && (
                        <span className={cn("text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border flex-shrink-0", evidenceCls(dp.evidence_level))}>
                          {dp.evidence_level.replace(/_/g, " ")}
                        </span>
                      )}
                    </div>
                    {dp.trigger && (
                      <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground/70">
                        <Zap className="w-2.5 h-2.5 text-amber-500 flex-shrink-0" />
                        <span>Trigger: <strong>{dp.trigger}</strong></span>
                        {dp.timescale && <span className="text-muted-foreground/50">· {dp.timescale}</span>}
                      </div>
                    )}
                    {dp.mechanism_rationale && (
                      <p className="text-[12px] text-muted-foreground/55 leading-snug">{dp.mechanism_rationale}</p>
                    )}
                    {dp.risk_note && (
                      <p className="text-[12px] text-amber-700/80 dark:text-amber-400/80">{dp.risk_note}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* Warnings */}
          {(da.warnings?.length ?? 0) > 0 && (
            <div className="space-y-1">
              {da.warnings!.map((w, i) => (
                <div key={i} className="flex items-start gap-2 px-2.5 py-2 bg-amber-500/8 border border-amber-500/25 rounded-md text-[13px] text-amber-800 dark:text-amber-300 leading-snug">
                  <ShieldAlert className="w-3 h-3 flex-shrink-0 mt-0.5 text-amber-600" />
                  {w}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── SOP Sub-components ─────────────────────────────────────────────────────────

function SopSectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5 mt-3 first:mt-0">
      {children}
    </div>
  );
}

function CondBadge({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value?: string | number | boolean | null }) {
  if (value === undefined || value === null || value === "" || value === false) return null;
  const display = typeof value === "boolean" ? label : `${label}: ${value}`;
  return (
    <div className="flex items-center gap-1 px-2.5 py-1.5 bg-muted/30 border border-border/50 rounded text-[13px] font-mono text-foreground/80">
      <Icon className="w-3 h-3 text-primary/60 flex-shrink-0" />
      {display}
    </div>
  );
}

function MaterialsTable({ materials }: { materials: SopMaterial[] }) {
  if (!materials?.length) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px] border-collapse">
        <thead>
          <tr className="border-b border-border/50">
            <th className="text-left py-1.5 pr-3 font-semibold text-muted-foreground/75 whitespace-nowrap">Chemical</th>
            <th className="text-left py-1.5 pr-3 font-semibold text-muted-foreground/75 whitespace-nowrap">Role</th>
            <th className="text-right py-1.5 pr-2 font-semibold text-muted-foreground/75 whitespace-nowrap">Amount</th>
            <th className="text-left py-1.5 pr-3 font-semibold text-muted-foreground/75 whitespace-nowrap">Unit</th>
            <th className="text-right py-1.5 pr-3 font-semibold text-muted-foreground/75 whitespace-nowrap">mmol</th>
            <th className="text-right py-1.5 pr-3 font-semibold text-muted-foreground/75 whitespace-nowrap">Equiv</th>
            <th className="text-left py-1.5 font-semibold text-muted-foreground/75 whitespace-nowrap">Grade</th>
          </tr>
        </thead>
        <tbody>
          {materials.map((m, i) => (
            <tr key={i} className={cn("border-b border-border/25", i % 2 === 0 ? "" : "bg-muted/15")}>
              <td className="py-1.5 pr-3 font-semibold text-foreground whitespace-nowrap">{m.name}</td>
              <td className="py-1.5 pr-3 text-muted-foreground/80 whitespace-nowrap capitalize">{m.role ?? "—"}</td>
              <td className="py-1.5 pr-2 text-right font-mono text-foreground/90 whitespace-nowrap">{m.amount != null ? m.amount : "—"}</td>
              <td className="py-1.5 pr-3 font-mono text-muted-foreground/80 whitespace-nowrap">{m.unit ?? "—"}</td>
              <td className="py-1.5 pr-3 text-right font-mono text-muted-foreground/80 whitespace-nowrap">{m.mmol != null ? m.mmol.toFixed(1) : "—"}</td>
              <td className="py-1.5 pr-3 text-right font-mono text-foreground/80 whitespace-nowrap">{m.equiv != null ? m.equiv.toFixed(2) : "—"}</td>
              <td className="py-1.5 text-muted-foreground/70 whitespace-nowrap">{m.concentration_or_grade || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EquipmentTable({ items }: { items: SopEquipmentItem[] }) {
  if (!items?.length) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px] border-collapse">
        <thead>
          <tr className="border-b border-border/50">
            <th className="text-left py-1.5 pr-4 font-semibold text-muted-foreground/75">Equipment</th>
            <th className="text-left py-1.5 pr-4 font-semibold text-muted-foreground/75">Size / Settings</th>
            <th className="text-left py-1.5 font-semibold text-muted-foreground/75">Purpose</th>
          </tr>
        </thead>
        <tbody>
          {items.map((eq, i) => (
            <tr key={i} className={cn("border-b border-border/25", i % 2 === 0 ? "" : "bg-muted/15")}>
              <td className="py-1.5 pr-4 font-semibold text-foreground whitespace-nowrap">
                {eq.equipment_name ?? eq.name ?? "—"}
              </td>
              <td className="py-1.5 pr-4 font-mono text-muted-foreground/80">{eq.size ?? eq.settings ?? "—"}</td>
              <td className="py-1.5 text-muted-foreground/80">{eq.purpose ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Returns true only for URLs that appear real and non-placeholder */
function isRealUrl(url?: string): boolean {
  if (!url || url.trim() === "") return false;
  const u = url.trim();
  // reject obvious placeholder patterns
  if (/x{3,}/i.test(u)) return false;          // "xxxx"
  if (/\.\.\./i.test(u)) return false;          // "..."
  if (u === "https://doi.org/" || u === "http://") return false;
  if (u.endsWith("/xxxxx") || u.endsWith("/xxx")) return false;
  try { new URL(u); return true; } catch { return false; }
}

// ── Reference validation status ───────────────────────────────────────────────

type RefStatus = "verified_doi" | "title_matched" | "metadata_only" | "unverified_reference";

const REF_STATUS_META: Record<RefStatus, { label: string; cls: string }> = {
  verified_doi:         { label: "Verified DOI",         cls: "text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25" },
  title_matched:        { label: "Title matched",        cls: "text-sky-700 dark:text-sky-400 bg-sky-500/10 border-sky-500/25" },
  metadata_only:        { label: "Metadata only",        cls: "text-amber-700 dark:text-amber-400 bg-amber-500/10 border-amber-500/25" },
  unverified_reference: { label: "Unverified reference", cls: "text-muted-foreground/60 bg-muted/25 border-border/40" },
};

function getRefStatus(r: LiteratureRef): RefStatus {
  // Corpus-backed refs carry the `verified` flag from attachCitations
  if (r.verified === true && isRealUrl(r.url)) return "verified_doi";
  if (r.verified === true) return "title_matched";
  // Has a corpus doc_id but no DOI → at least metadata-level confidence
  if (r.doc_id) return "metadata_only";
  // AI-generated refs with a plausible DOI URL are still unverified
  return "unverified_reference";
}

function LiteratureItem({ ref: r }: { ref: LiteratureRef }) {
  const clickable = isRealUrl(r.url);
  const status = getRefStatus(r);
  const sm = REF_STATUS_META[status];

  return (
    <div className="flex items-start gap-2.5">
      <Link2 className="w-3.5 h-3.5 text-primary/50 flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        {/* Title row */}
        <div className="flex items-start gap-2 flex-wrap">
          {clickable ? (
            <a
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open reference: ${r.title}`}
              className="text-xs text-primary hover:text-primary/80 underline underline-offset-2 decoration-primary/40 hover:decoration-primary transition-colors flex items-center gap-1 font-semibold leading-snug"
            >
              {r.title || "Reference"}
              <ExternalLink className="w-3 h-3 flex-shrink-0 opacity-70" />
            </a>
          ) : (
            <span className="text-xs text-foreground/85 font-semibold leading-snug">{r.title || "Reference"}</span>
          )}
          {/* Validation status badge — always shown */}
          <span className={cn(
            "inline-flex items-center text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border uppercase tracking-wider",
            sm.cls
          )}>
            {sm.label}
          </span>
        </div>

        {/* Journal / year meta line */}
        {(r.journal || r.year) && (
          <p className="text-[12px] text-muted-foreground/60 mt-0.5 font-mono">
            {[r.journal, r.year].filter(Boolean).join(", ")}
          </p>
        )}

        {/* Citation text */}
        {r.citation_text && (
          <p className="text-[13px] text-muted-foreground/75 mt-0.5 leading-relaxed italic">{r.citation_text}</p>
        )}

        {/* Badges + search fallback */}
        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
          {(() => {
            const searchQuery = r.citation_text || r.title || "";
            if (!searchQuery) return null;
            const schUrl = `https://scholar.google.com/scholar?q=${encodeURIComponent(searchQuery)}`;
            return (
              <a
                href={schUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-[12px] text-sky-600 hover:text-sky-700 transition-colors font-mono font-medium border border-sky-500/30 hover:border-sky-500/50 px-2 py-0.5 rounded bg-sky-500/8 hover:bg-sky-500/15"
                title="Search Google Scholar"
              >
                <Search className="w-3 h-3" />
                Scholar
              </a>
            );
          })()}
        </div>
      </div>
    </div>
  );
}

function SopStepCard({ step, index, onOptimise }: { step: SopStep; index: number; onOptimise?: (step: SopStep) => void }) {
  const [open, setOpen] = useState(index === 0);

  const yieldPct = step.expected_step_yield_percent;
  const yieldColor = yieldPct == null ? "" : yieldPct >= 70 ? "text-emerald-400" : yieldPct >= 50 ? "text-amber-400" : "text-red-400";

  return (
    <div className="border border-border/50 rounded-lg overflow-hidden bg-card">
      {/* Step header */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/15 transition-colors group"
      >
        <div className="flex-shrink-0 w-7 h-7 rounded-full bg-primary/15 border border-primary/35 text-primary text-[13px] font-mono font-bold flex items-center justify-center">
          {step.step_number}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-foreground">
            {step.step_title || step.transformation || `Step ${step.step_number}`}
          </div>
          {step.step_title && step.transformation && step.transformation !== step.step_title && (
            <div className="text-[12px] text-muted-foreground/70 mt-0.5 truncate">{step.transformation}</div>
          )}
        </div>
        {yieldPct != null && (
          <div className="flex-shrink-0 text-right">
            <div className={cn("text-xs font-bold tabular-nums", yieldColor)}>{yieldPct}%</div>
            <div className="text-[11px] text-muted-foreground/60 font-mono">yield</div>
          </div>
        )}
        {onOptimise && (
          <button
            onClick={e => { e.stopPropagation(); onOptimise(step); }}
            className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1 bg-primary/10 border border-primary/25 rounded text-[12px] text-primary/80 hover:bg-primary/20 hover:text-primary transition-colors font-mono font-medium"
          >
            <Zap className="w-3 h-3" />Optimise
          </button>
        )}
        <div className="flex-shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground/80 transition-colors">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {/* Step body */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.16, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="border-t border-border/30 px-4 py-3 space-y-3">

              {/* Scale basis */}
              {step.scale_basis?.limiting_reagent && (
                <div className="px-3 py-2.5 bg-primary/8 border border-primary/20 rounded-md text-[13px]">
                  <span className="text-muted-foreground/75 font-mono font-medium">Limiting reagent: </span>
                  <span className="font-semibold text-foreground">{step.scale_basis.limiting_reagent.name}</span>
                  {step.scale_basis.limiting_reagent.amount != null && (
                    <span className="text-muted-foreground/80 font-mono ml-1.5">
                      {step.scale_basis.limiting_reagent.amount} {step.scale_basis.limiting_reagent.unit}
                      {step.scale_basis.limiting_reagent.mmol != null && ` (${step.scale_basis.limiting_reagent.mmol.toFixed(1)} mmol)`}
                    </span>
                  )}
                </div>
              )}

              {/* Materials */}
              {step.materials && step.materials.length > 0 && (
                <div>
                  <SopSectionLabel>Reagents &amp; Materials</SopSectionLabel>
                  <div className="border border-border/40 rounded-md overflow-hidden">
                    <div className="px-3 py-2 bg-muted/10">
                      <MaterialsTable materials={step.materials} />
                    </div>
                  </div>
                </div>
              )}

              {/* Equipment */}
              {step.equipment && step.equipment.length > 0 && (
                <div>
                  <SopSectionLabel>Equipment</SopSectionLabel>
                  <div className="border border-border/40 rounded-md overflow-hidden">
                    <div className="px-3 py-2 bg-muted/10">
                      <EquipmentTable items={step.equipment} />
                    </div>
                  </div>
                </div>
              )}

              {/* Equipment parameters + Conditions */}
              {(step.conditions || step.equipment_parameters) && (
                <div>
                  <SopSectionLabel>Conditions</SopSectionLabel>
                  <div className="flex flex-wrap gap-1.5">
                    {step.conditions?.temperature_C != null && (
                      <CondBadge icon={Thermometer} label="Temperature" value={`${step.conditions.temperature_C} °C`} />
                    )}
                    {(step.conditions?.time || step.conditions?.time_h) && (
                      <CondBadge icon={Clock} label="Time" value={step.conditions.time ?? `${step.conditions.time_h} h`} />
                    )}
                    {step.conditions?.atmosphere && (
                      <CondBadge icon={Wind} label="Atmosphere" value={step.conditions.atmosphere} />
                    )}
                    {step.conditions?.pressure && step.conditions.pressure !== "ambient" && (
                      <CondBadge icon={ArrowRight} label="Pressure" value={step.conditions.pressure} />
                    )}
                    {step.conditions?.light_sensitive && (
                      <CondBadge icon={Shield} label="Light sensitive" value={true} />
                    )}
                    {step.conditions?.moisture_sensitive && (
                      <CondBadge icon={Shield} label="Moisture sensitive" value={true} />
                    )}
                    {step.equipment_parameters && Object.entries(step.equipment_parameters).map(([k, v]) => (
                      v ? <CondBadge key={k} icon={Wrench} label={k.replace(/_/g, " ")} value={String(v)} /> : null
                    ))}
                  </div>
                </div>
              )}

              {/* Procedure */}
              {step.procedure && step.procedure.length > 0 && (
                <div>
                  <SopSectionLabel>Procedure</SopSectionLabel>
                  <ol className="space-y-1.5">
                    {step.procedure.map((p, pi) => (
                      <li key={pi} className="flex items-start gap-2.5 text-xs text-foreground/90 leading-relaxed">
                        <span className="flex-shrink-0 w-5 h-5 rounded bg-primary/12 text-[12px] font-mono font-bold text-primary/80 flex items-center justify-center mt-0.5">{pi + 1}</span>
                        {p}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Monitoring */}
              {step.monitoring && step.monitoring.length > 0 && (
                <div>
                  <SopSectionLabel>Monitoring</SopSectionLabel>
                  <ul className="space-y-1">
                    {step.monitoring.map((m, mi) => (
                      <li key={mi} className="flex items-start gap-2 text-[13px] text-muted-foreground/85">
                        <Microscope className="w-3.5 h-3.5 text-primary/50 flex-shrink-0 mt-0.5" />{m}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Workup */}
              {step.quench_and_workup && step.quench_and_workup.length > 0 && (
                <div>
                  <SopSectionLabel>Quench &amp; Workup</SopSectionLabel>
                  <ol className="space-y-1">
                    {step.quench_and_workup.map((w, wi) => (
                      <li key={wi} className="flex items-start gap-2 text-xs text-foreground/85 leading-relaxed">
                        <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0 mt-0.5" />{w}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Purification */}
              {step.purification && step.purification.length > 0 && (
                <div>
                  <SopSectionLabel>Purification</SopSectionLabel>
                  <ul className="space-y-1">
                    {step.purification.map((p, pi) => (
                      <li key={pi} className="flex items-start gap-2 text-xs text-foreground/85">
                        <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0 mt-0.5" />{p}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Safety + Waste */}
              {((step.safety_notes && step.safety_notes.length > 0) || (step.waste_notes && step.waste_notes.length > 0)) && (
                <div className="grid grid-cols-1 gap-2">
                  {step.safety_notes && step.safety_notes.length > 0 && (
                    <div className="px-3 py-2.5 bg-amber-500/8 border border-amber-500/25 rounded-md">
                      <div className="text-[12px] font-semibold uppercase tracking-wider text-amber-700 mb-1.5">Safety</div>
                      {step.safety_notes.map((s, si) => (
                        <div key={si} className="flex items-start gap-2 text-xs text-amber-800/90 leading-relaxed mb-1">
                          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-amber-600" />{s}
                        </div>
                      ))}
                    </div>
                  )}
                  {step.waste_notes && step.waste_notes.length > 0 && (
                    <div className="px-3 py-2.5 bg-muted/20 border border-border/50 rounded-md">
                      <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">Waste Disposal</div>
                      {step.waste_notes.map((w, wi) => (
                        <div key={wi} className="flex items-start gap-2 text-xs text-muted-foreground/85 mb-1">
                          <ChevronRight className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />{w}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Characterisation for step */}
              {step.characterisation_for_step && step.characterisation_for_step.length > 0 && (
                <div>
                  <SopSectionLabel>Characterisation (this step)</SopSectionLabel>
                  <div className="flex flex-wrap gap-1.5">
                    {step.characterisation_for_step.map((c, ci) => (
                      <span key={ci} className="text-[13px] font-mono font-medium px-2.5 py-1 bg-primary/10 border border-primary/25 rounded text-primary/80">{c}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Step-level literature */}
              {step.literature_links && step.literature_links.filter(r => r.url).length > 0 && (
                <div>
                  <SopSectionLabel>Step References</SopSectionLabel>
                  <div className="space-y-1.5">
                    {step.literature_links.filter(r => r.url).map((r, ri) => (
                      <LiteratureItem key={ri} ref={r} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── SOP Export Panel ───────────────────────────────────────────────────────────

function SopExportBar({ route, target, blocked }: { route: RetroRoute; target: string; blocked?: boolean }) {
  const [copied, setCopied] = useState(false);
  const { labName } = useLabName();

  function buildPlainText(): string {
    const sop = route.detailed_sop;
    const lines: string[] = [];
    lines.push(`${labName} — Standard Operating Procedure`);
    lines.push(`Target: ${target}`);
    lines.push(`Route: ${route.label}`);
    if (sop?.basis_of_scaling) {
      lines.push(`Scale: ${sop.basis_of_scaling.target_product_amount} ${sop.basis_of_scaling.target_product_unit}`);
    }
    lines.push("");
    (sop?.steps ?? []).forEach(step => {
      lines.push(`Step ${step.step_number}: ${step.step_title ?? step.transformation ?? ""}`);
      if (step.materials?.length) {
        lines.push("  Materials:");
        step.materials.forEach(m => lines.push(`    - ${m.name}: ${m.amount ?? "?"} ${m.unit ?? ""} (${m.mmol ?? "?"} mmol, ${m.equiv ?? "?"} equiv) [${m.role ?? ""}]`));
      }
      if (step.procedure?.length) {
        lines.push("  Procedure:");
        step.procedure.forEach((p, pi) => lines.push(`    ${pi + 1}. ${p}`));
      }
      if (step.safety_notes?.length) {
        lines.push("  Safety:");
        step.safety_notes.forEach(s => lines.push(`    ! ${s}`));
      }
      lines.push("");
    });
    if (sop?.final_characterisation_plan?.length) {
      lines.push("Characterisation:");
      sop.final_characterisation_plan.forEach(c => lines.push(`  - ${c.technique}: ${c.purpose}`));
    }
    return lines.join("\n");
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(buildPlainText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* fallback */ }
  }

  function downloadJSON() {
    const blob = new Blob([JSON.stringify(route, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SOP_${route.route_id}_${target.replace(/\s+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadText() {
    const blob = new Blob([buildPlainText()], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SOP_${route.route_id}_${target.replace(/\s+/g, "_")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {blocked && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[12px] font-mono bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400">
          <AlertTriangle className="w-3 h-3" />
          Export blocked — step count mismatch
        </div>
      )}
      <button onClick={copyText} disabled={blocked}
        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-muted/20 border border-border/50 rounded text-[12px] font-mono text-muted-foreground hover:bg-muted/40 hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
        {copied ? <ClipboardCheck className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
        {copied ? "Copied!" : "Copy SOP"}
      </button>
      <button onClick={downloadText} disabled={blocked}
        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-muted/20 border border-border/50 rounded text-[12px] font-mono text-muted-foreground hover:bg-muted/40 hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
        <Download className="w-3 h-3" />Export .txt
      </button>
      <button onClick={downloadJSON} disabled={blocked}
        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-muted/20 border border-border/50 rounded text-[12px] font-mono text-muted-foreground hover:bg-muted/40 hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-not-allowed">
        <Download className="w-3 h-3" />Export .json
      </button>
    </div>
  );
}

// ── Route Card ─────────────────────────────────────────────────────────────────

type RouteTab = "overview" | "sop" | "references" | "teaching";

function RouteCard({
  route, rank, mode, resolvedTarget, onImportToLab, sopPermission, exportPermission, retroId,
}: {
  route: RetroRoute;
  rank: number;
  mode: string;
  resolvedTarget: string;
  onImportToLab: (route: RetroRoute) => void;
  sopPermission?: boolean;
  exportPermission?: boolean;
  retroId?: string | null;
}) {
  const [open, setOpen] = useState(rank === 0);
  const [tab, setTab] = useState<RouteTab>("overview");
  const score = route.overall_score_0_to_100;
  const scoreColor = score >= 75 ? "text-emerald-400" : score >= 55 ? "text-amber-400" : "text-red-400";

  // ── DB precedent support query ────────────────────────────────────────────────
  const [dbSupport, setDbSupport] = useState<{ level: string; n: number } | null>(null);
  const dbFetched = useRef(false);
  useEffect(() => {
    if (!open || dbFetched.current || !resolvedTarget) return;
    dbFetched.current = true;
    fetch("/api/reactions/conditions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chemical_names: [resolvedTarget], use_llm: false, top_k: 10 }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d?.aggregated?.support_level) {
          setDbSupport({ level: d.aggregated.support_level, n: d.aggregated.n_precedents ?? 0 });
        }
      })
      .catch(() => {});
  }, [open, resolvedTarget]);

  const sop = route.detailed_sop;
  const metrics = route.route_metrics;
  const summaryText = route.summary ?? route.route_summary ?? "";
  const stepCount = sop?.steps?.length ?? metrics?.step_count ?? 0;

  // ── Safe normalized arrays — never crash on undefined/null from AI ──────────
  const startingMaterials = Array.isArray(route.starting_materials) ? route.starting_materials : [];
  const routeSteps = Array.isArray((route as any).steps) ? (route as any).steps : [];
  const allRefs: LiteratureRef[] = [
    ...(Array.isArray(route.literature_references) ? route.literature_references : []),
    ...(Array.isArray(route.literature_support?.references) ? route.literature_support!.references : []),
  ];
  // Honest lit-support level: AI_PREDICTED routes with no corpus-verified refs
  // cannot claim HIGH support regardless of what the LLM returned.
  const verifiedRefCount = allRefs.filter(r => r.verified === true).length;
  const rawLitLevel = metrics?.literature_support_level ?? route.literature_support?.level ?? "LOW";
  const litLevel = (
    route.origin_type === "AI_PREDICTED" && verifiedRefCount === 0 ? "NONE" : rawLitLevel
  ) as "HIGH" | "MEDIUM" | "LOW" | "NONE";
  const teachingNotes = Array.isArray(route.teaching_notes) ? route.teaching_notes : [];

  const sopStatus = (sop as any)?.sop_status as string | undefined;
  const hasSop = !!(sop && (sopStatus === "RESTRICTED" || (Array.isArray(sop.steps) && sop.steps.length > 0)));
  const hasRefs = allRefs.length > 0;
  const sopValidation = (sop as any)?.validation;
  const sopMismatchBlocked = !!(sopValidation && !sopValidation.match && !sopValidation.telescoped);
  const hasTeaching = mode === "TEACHING_DETAILED" && teachingNotes.length > 0;

  // ── Evidence support ─────────────────────────────────────────────────────────
  const support = (route as any).support as {
    support_level?: string;
    support_score_0_to_100?: number;
    support_basis?: string[];
    verified_references?: unknown[];
    evidence_notes?: string;
    trust_label?: string;
  } | undefined;

  const SUPPORT_LABELS: Record<string, { label: string; color: string }> = {
    VERIFIED_LITERATURE:       { label: "Verified literature support", color: "text-emerald-400 bg-emerald-500/8 border-emerald-500/20" },
    PATENT_SUPPORTED:          { label: "Patent-supported route",       color: "text-sky-400 bg-sky-500/8 border-sky-500/20" },
    DATABASE_SUPPORTED:        { label: "Database-supported route",     color: "text-sky-400 bg-sky-500/8 border-sky-500/20" },
    ANALOG_ROUTE_SUPPORTED:    { label: "Analog route support",         color: "text-amber-400 bg-amber-500/8 border-amber-500/20" },
    RULE_BASED_INFERENCE:      { label: "Rule-based support",           color: "text-amber-400 bg-amber-500/8 border-amber-500/20" },
    AI_THEORETICAL_PREDICTION: { label: "AI / theoretical prediction",  color: "text-violet-400 bg-violet-500/8 border-violet-500/20" },
    NO_EXTERNAL_SUPPORT:       { label: "Unverified exploratory route", color: "text-muted-foreground/50 bg-muted/20 border-border/40" },
  };
  const supportMeta = support?.support_level ? (SUPPORT_LABELS[support.support_level] ?? SUPPORT_LABELS.NO_EXTERNAL_SUPPORT) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: rank * 0.06 }}
      className="border border-border/60 rounded-lg bg-card"
    >
      {/* Header row */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-start gap-4 px-4 py-3.5 text-left hover:bg-muted/20 transition-colors group"
      >
        <div className="flex-shrink-0 flex flex-col items-center pt-0.5 w-12">
          <div className="text-[12px] font-mono font-semibold text-muted-foreground/60">#{rank + 1}</div>
          <div className={cn("text-2xl font-bold tabular-nums leading-tight", scoreColor)}>{score}</div>
          <div className="text-[11px] text-muted-foreground/55 font-mono">/100</div>
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-foreground">{route.label}</span>
            {tierBadge(route.tier)}
            {originBadge(route.origin_type)}
            {engineBadge(route)}
            {(route.review_flags ?? []).includes("SOP_STEP_COUNT_MISMATCH") && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[12px] font-semibold uppercase tracking-wide bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-700/60"
                title="SOP step count does not match route forward-step count"
              >
                <AlertTriangle className="w-2.5 h-2.5" />
                Review SOP
              </span>
            )}
            {(route.review_flags ?? []).includes("SOP_TELESCOPED") && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[12px] font-semibold uppercase tracking-wide bg-sky-100 text-sky-900 border border-sky-300 dark:bg-sky-950/40 dark:text-sky-200 dark:border-sky-700/60"
                title="SOP telescopes multiple route steps into fewer procedures"
              >
                Telescoped
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground/85 leading-relaxed line-clamp-2">{summaryText}</p>
          <div className="flex items-center gap-2.5 text-[13px] text-muted-foreground/70 font-mono flex-wrap">
            <span className="font-medium">{stepCount} step{stepCount !== 1 ? "s" : ""}</span>
            <span>·</span>
            <span className="font-medium">{startingMaterials.length} starting material{startingMaterials.length !== 1 ? "s" : ""}</span>
            <span>·</span>
            {litLevelBadge(litLevel)}
            {route.rating_label && <><span>·</span><span className="text-foreground/60 font-medium">{route.rating_label}</span></>}
          </div>
        </div>

        <div className="flex-shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground/80 transition-colors mt-1">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {/* Expanded — CSS grid trick: grid-rows-[0fr] collapses, grid-rows-[1fr] expands.
           Pure CSS, no Framer Motion height animation, no overflow conflicts. */}
      <div className={cn(
        "grid transition-[grid-template-rows,opacity] duration-200 ease-in-out",
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none",
      )}>
        <div className="overflow-hidden min-h-0">
          <div className="border-t border-border/40">
              {/* Action bar */}
              <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border/30 bg-muted/15 flex-wrap">
                <button
                  onClick={() => onImportToLab(route)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/12 border border-primary/25 rounded text-xs font-medium text-primary hover:bg-primary/20 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />Import to Virtual Lab
                </button>
                <div className="flex-1" />
                {hasSop && (
                  exportPermission === false ? (
                    <div className="arm-permission-box flex items-center gap-2" style={{padding: '0.5rem 0.75rem'}}>
                      <Lock className="w-3.5 h-3.5 arm-icon" />
                      <span className="arm-body-strong" style={{fontSize: '13px'}}>Export restricted — enable Export permission in ARM settings</span>
                    </div>
                  ) : (
                    <SopExportBar route={route} target={resolvedTarget} blocked={sopMismatchBlocked} />
                  )
                )}
              </div>

              {/* ── Tier-4 Warning Banner ── hard gate: full-width prominent alert */}
              {route.tier?.tier === 4 && (
                <div className="flex items-start gap-3 px-4 py-3 bg-orange-500/10 border-b border-orange-500/30">
                  <ShieldAlert className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-orange-700 dark:text-orange-400">
                      Tier 4 · AI-Speculative Route — Not Literature-Verified
                    </p>
                    <p className="text-[13px] text-orange-700/80 dark:text-orange-300/80 leading-snug">
                      This route was computationally proposed with no direct literature precedent. It may contain
                      mechanistic errors, incorrect stoichiometry, or infeasible conditions. <strong>Do not use for
                      synthetic planning without independent expert verification.</strong>
                    </p>
                    {route.tier.penalties.length > 0 && (
                      <ul className="mt-1.5 space-y-0.5">
                        {route.tier.penalties.slice(0, 3).map((p, i) => (
                          <li key={i} className="flex items-center gap-1.5 text-[12px] text-orange-700/70 dark:text-orange-400/70 font-mono">
                            <span className="w-1 h-1 rounded-full bg-orange-500 flex-shrink-0" />
                            {p}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <span className="flex-shrink-0 text-[11px] font-mono font-bold px-2 py-0.5 rounded border border-orange-500/40 bg-orange-500/15 text-orange-700 dark:text-orange-300 uppercase tracking-wider">
                    {route.tier.tier_adjusted_score}/100
                  </span>
                </div>
              )}

              <div className="px-4 pt-3.5 pb-4 space-y-3.5">
                {/* Score bar */}
                <ScoreBar label="Overall Feasibility Score" pct={score} />

                {/* Tabs */}
                <div>
                  <div className="flex gap-0 border-b border-border/40 mb-3">
                    {([
                      { id: "overview" as RouteTab, label: "Overview", icon: FlaskConical },
                      ...(hasSop ? [{ id: "sop" as RouteTab, label: "SOP Execution Sheet", icon: FileText }] : []),
                      { id: "references" as RouteTab, label: `References${hasRefs ? ` (${allRefs.length})` : ""}`, icon: BookOpen },
                      ...(hasTeaching ? [{ id: "teaching" as RouteTab, label: "Teaching Notes", icon: Microscope }] : []),
                    ] as { id: RouteTab; label: string; icon: React.ElementType }[]).map(t => (
                      <button key={t.id} onClick={() => setTab(t.id)}
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors -mb-px",
                          tab === t.id ? "border-primary text-primary" : "border-transparent text-muted-foreground/65 hover:text-foreground"
                        )}
                      >
                        <t.icon className="w-3.5 h-3.5" />{t.label}
                      </button>
                    ))}
                  </div>

                  {/* ── Overview Tab ── */}
                  {tab === "overview" && (
                    <div className="space-y-4">
                      {/* Starting materials with 2D structure images */}
                      <div>
                        <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">Starting Materials</div>
                        {startingMaterials.length === 0 ? (
                          <span className="text-xs text-muted-foreground/60 italic">No starting materials listed</span>
                        ) : (
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {startingMaterials.map((sm, i) => (
                              <div key={i} className="flex flex-col items-center gap-1.5 px-2 py-2 bg-muted/25 border border-border/50 rounded-lg text-xs">
                                <MoleculeImage name={sm.name ?? "Unknown"} size={90} />
                                <span className="font-semibold text-foreground text-center text-[13px] leading-snug line-clamp-2">{sm.name ?? "Unknown"}</span>
                                <div className="flex items-center gap-1.5 flex-wrap justify-center">
                                  {sm.availability && (
                                    <span className="text-[11px] text-muted-foreground/60 font-mono">{sm.availability}</span>
                                  )}
                                  {sm.cost_tier && (
                                    <span className={cn("font-mono font-semibold text-[11px] px-1.5 py-0.5 rounded border",
                                      sm.cost_tier === "low" ? "text-emerald-600 border-emerald-500/30 bg-emerald-500/8" :
                                      sm.cost_tier === "high" ? "text-red-600 border-red-500/30 bg-red-500/8" :
                                      "text-amber-600 border-amber-500/30 bg-amber-500/8"
                                    )}>{sm.cost_tier?.toUpperCase()}</span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Route metrics */}
                      {metrics && (
                        <div>
                          <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">Route Metrics</div>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {metrics.step_count != null && (
                              <div className="px-3 py-2.5 bg-muted/25 border border-border/50 rounded-md text-center">
                                <div className="text-lg font-bold text-foreground">{metrics.step_count}</div>
                                <div className="text-[12px] text-muted-foreground/65 font-mono font-medium">steps</div>
                              </div>
                            )}
                            {metrics.expected_overall_yield_percent != null && (
                              <div className="px-3 py-2.5 bg-muted/25 border border-border/50 rounded-md text-center">
                                <div className="text-lg font-bold text-foreground">{metrics.expected_overall_yield_percent}%</div>
                                <div className="text-[12px] text-muted-foreground/65 font-mono font-medium">overall yield</div>
                              </div>
                            )}
                            {(metrics.literature_support_level || route.origin_type === "AI_PREDICTED") && (
                              <div className="px-3 py-2.5 bg-muted/25 border border-border/50 rounded-md text-center">
                                <div className={cn("text-sm font-bold",
                                  litLevel === "HIGH"   ? "text-emerald-600" :
                                  litLevel === "MEDIUM" ? "text-amber-600" :
                                  litLevel === "NONE"   ? "text-muted-foreground/40 italic text-xs" :
                                  "text-muted-foreground/70"
                                )}>
                                  {litLevel === "NONE" ? "None" : litLevel}
                                </div>
                                <div className="text-[12px] text-muted-foreground/65 font-mono font-medium">lit. support</div>
                                {litLevel === "NONE" && (
                                  <div className="text-[11px] text-muted-foreground/40 mt-0.5 leading-tight">AI predicted</div>
                                )}
                              </div>
                            )}
                            {/* DB precedent support tile */}
                            {dbSupport && (
                              <div className="px-3 py-2.5 bg-muted/25 border border-border/50 rounded-md text-center">
                                <div className={cn("text-sm font-bold capitalize",
                                  dbSupport.level === "strong"    ? "text-emerald-500" :
                                  dbSupport.level === "moderate"  ? "text-yellow-500"  :
                                  dbSupport.level === "weak"      ? "text-orange-400"  : "text-muted-foreground/60"
                                )}>
                                  {dbSupport.level.replace(/_/g, " ")}
                                </div>
                                <div className="text-[12px] text-muted-foreground/65 font-mono font-medium">
                                  {dbSupport.n > 0 ? `${dbSupport.n} precedents` : "no precedents"}
                                </div>
                              </div>
                            )}
                            {metrics.safety_level && (
                              <div className="px-3 py-2.5 bg-muted/25 border border-border/50 rounded-md text-center">
                                <div className={cn("text-sm font-bold",
                                  metrics.safety_level === "LOW" ? "text-emerald-600" :
                                  metrics.safety_level === "HIGH" ? "text-red-600" : "text-amber-600"
                                )}>{metrics.safety_level}</div>
                                <div className="text-[12px] text-muted-foreground/65 font-mono font-medium">hazard level</div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* General requirements */}
                      {sop?.general_requirements && (
                        <div>
                          <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">General Requirements</div>
                          <div className="flex flex-wrap gap-1.5 mb-2">
                            {sop.general_requirements.fume_hood_required && (
                              <span className="flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-500/10 border border-amber-500/25 rounded text-xs font-semibold text-amber-700">
                                <Shield className="w-3 h-3" />Fume hood required
                              </span>
                            )}
                            {sop.general_requirements.dry_glassware_required && (
                              <span className="flex items-center gap-1.5 px-2.5 py-1.5 bg-sky-500/10 border border-sky-500/25 rounded text-xs font-semibold text-sky-700">
                                <Shield className="w-3 h-3" />Dry glassware
                              </span>
                            )}
                            {sop.general_requirements.inert_atmosphere_required && (
                              <span className="flex items-center gap-1.5 px-2.5 py-1.5 bg-violet-500/10 border border-violet-500/25 rounded text-xs font-semibold text-violet-700">
                                <Wind className="w-3 h-3" />Inert atmosphere
                              </span>
                            )}
                          </div>
                          {sop.general_requirements.special_handling_notes?.map((note, ni) => (
                            <div key={ni} className="flex items-start gap-2 text-xs text-muted-foreground/80 mb-1">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />{note}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Route-level equipment */}
                      {sop?.route_level_equipment && sop.route_level_equipment.length > 0 && (
                        <div>
                          <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">Route Equipment</div>
                          <div className="border border-border/50 rounded-md overflow-hidden">
                            <div className="px-3 py-2 bg-muted/15">
                              <EquipmentTable items={sop.route_level_equipment} />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Basis of scaling */}
                      {sop?.basis_of_scaling && (
                        <div>
                          <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">Scale Basis</div>
                          <div className="flex flex-wrap gap-1.5">
                            <span className="text-xs font-mono font-medium text-foreground/80 px-2.5 py-1.5 bg-muted/25 border border-border/50 rounded">
                              Target: <strong>{sop.basis_of_scaling.target_product_amount} {sop.basis_of_scaling.target_product_unit}</strong>
                            </span>
                            {sop.basis_of_scaling.estimated_product_mmol != null && (
                              <span className="text-xs font-mono font-medium text-foreground/80 px-2.5 py-1.5 bg-muted/25 border border-border/50 rounded">
                                ≈ {sop.basis_of_scaling.estimated_product_mmol.toFixed(1)} mmol
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Evidence / Support basis */}
                      {support && supportMeta && (
                        <div className="border border-border/40 rounded-lg overflow-hidden">
                          <div className="flex items-center justify-between px-3 py-2 bg-muted/15 border-b border-border/30">
                            <div className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground/40">Evidence Support</div>
                            <div className="flex items-center gap-2">
                              {support.support_score_0_to_100 != null && (
                                <span className="text-[11px] font-mono text-muted-foreground/40">{support.support_score_0_to_100}/100</span>
                              )}
                              <span className={cn("text-[11px] font-mono px-1.5 py-0.5 rounded border", supportMeta.color)}>
                                {supportMeta.label}
                              </span>
                            </div>
                          </div>
                          <div className="px-3 py-2.5 space-y-2">
                            {/* Tier classification + penalties */}
                            {route.tier && (
                              <div className="space-y-1.5 pb-2 mb-1 border-b border-border/30">
                                <div className="flex items-center gap-2 flex-wrap">
                                  {tierBadge(route.tier)}
                                  <span className="text-[12px] font-mono text-muted-foreground/70">
                                    Score {route.tier.tier_adjusted_score}/100 (base {route.tier.base_score})
                                  </span>
                                </div>
                                <p className="text-[13px] text-foreground/70 leading-snug">{route.tier.description}</p>
                                {route.tier.penalties.length > 0 && (
                                  <ul className="space-y-0.5">
                                    {route.tier.penalties.map((p, i) => (
                                      <li key={i} className="flex items-start gap-1.5 text-[12px] text-amber-700 dark:text-amber-400">
                                        <AlertTriangle className="w-2.5 h-2.5 flex-shrink-0 mt-0.5" />
                                        <span>{p}</span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            )}
                            {support.trust_label && (
                              <p className="text-[12px] text-foreground/60 italic">{support.trust_label}</p>
                            )}
                            {(support.support_basis ?? []).length > 0 && (
                              <ul className="space-y-1">
                                {(support.support_basis ?? []).map((basis, bi) => (
                                  <li key={bi} className="flex items-start gap-1.5 text-[12px] text-muted-foreground/55">
                                    <CheckCircle2 className="w-2.5 h-2.5 text-primary/30 flex-shrink-0 mt-0.5" />
                                    {basis}
                                  </li>
                                ))}
                              </ul>
                            )}
                            {support.evidence_notes && (
                              <p className="text-[11px] text-muted-foreground/40 font-mono leading-relaxed border-t border-border/30 pt-2 mt-2">
                                {support.evidence_notes}
                              </p>
                            )}
                            <div className="flex items-start gap-1.5 pt-1 border-t border-border/20">
                              <Info className="w-2.5 h-2.5 text-muted-foreground/30 flex-shrink-0 mt-0.5" />
                              <p className="text-[11px] text-muted-foreground/30 leading-relaxed">
                                This label reflects the source of confidence for the route. It is not a claim of direct experimental validation unless marked as verified literature or patent supported.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── Degradation / By-products Section (Overview tab, below evidence) ── */}
                  {tab === "overview" && (() => {
                    const da = (route as any).degradation_analysis as {
                      byproducts?: Array<{ name: string; formed_when?: string; evidence_level?: string; risk_note?: string }>;
                      degradation_products?: Array<{ name: string; trigger?: string; timescale?: string; evidence_level?: string; mechanism_rationale?: string; risk_note?: string }>;
                      warnings?: string[];
                    } | undefined;
                    if (!da || (!da.byproducts?.length && !da.degradation_products?.length && !da.warnings?.length)) return null;
                    const evidenceCls = (lvl?: string) =>
                      lvl === "literature_reported" ? "text-emerald-600 border-emerald-500/30 bg-emerald-500/8" :
                      lvl === "strong_analog_evidence" ? "text-sky-600 border-sky-500/30 bg-sky-500/8" :
                      "text-amber-600 border-amber-500/30 bg-amber-500/8";
                    return (
                      <DegradationSection da={da} evidenceCls={evidenceCls} />
                    );
                  })()}

                  {/* ── SOP Execution Sheet Tab ── */}
                  {tab === "sop" && hasSop && (
                    <div className="space-y-3">
                      {/* Restricted SOP card */}
                      {sopStatus === "RESTRICTED" && (
                        <div className="arm-banner flex flex-col items-center gap-3 py-8 text-center">
                          <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{background: 'var(--arm-chip-bg)', border: '1px solid var(--arm-border)'}}>
                            <Lock className="w-6 h-6 arm-icon" />
                          </div>
                          <div className="space-y-1.5">
                            <p className="arm-banner-title">SOP Restricted</p>
                            <p className="arm-body max-w-sm">
                              {(sop as any).summary ?? "Detailed operating procedure is restricted to authorized users."}
                            </p>
                          </div>
                          {!sopPermission && (
                            <p className="arm-permission-box arm-body-strong" style={{padding: '0.5rem 0.75rem', fontSize: '13px'}}>
                              Enable SOP Access permission in ARM settings to request full SOP detail.
                            </p>
                          )}
                          {(sop as any).authorization_note && (
                            <p className="arm-meta">{(sop as any).authorization_note}</p>
                          )}
                        </div>
                      )}

                      {/* SOP step-count validation alert */}
                      {sopStatus !== "RESTRICTED" && (sop as any)?.validation && (() => {
                        const v = (sop as any).validation;
                        if (v.match && !v.telescoped) return null;
                        const isMismatch = !v.match;
                        return (
                          <div className="arm-banner flex items-start gap-3" style={{padding: '0.75rem 1rem'}}>
                            <AlertTriangle className="w-5 h-5 arm-icon mt-0.5" />
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="arm-banner-title" style={{fontSize: '14px'}}>
                                  {isMismatch ? "SOP Step Mismatch — Review Required" : "Telescoped SOP"}
                                </p>
                                <span className="arm-chip">
                                  Route {v.route_step_count} · SOP {v.sop_step_count}
                                </span>
                              </div>
                              {Array.isArray(v.notes) && v.notes.length > 0 && (
                                <ul className="space-y-0.5">
                                  {v.notes.map((n: string, i: number) => (
                                    <li key={i} className="arm-body">{n}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {sopStatus !== "RESTRICTED" && sop!.title && (
                        <h3 className="text-sm font-semibold text-foreground">{sop!.title}</h3>
                      )}

                      {/* Steps */}
                      {sopStatus !== "RESTRICTED" && (
                      <div className="space-y-2">
                        {sop!.steps!.map((step, si) => (
                          <SopStepCard key={si} step={step} index={si} />
                        ))}
                      </div>
                      )}

                      {/* Final product handling */}
                      {sopStatus !== "RESTRICTED" && sop!.final_product_handling && (
                        (sop!.final_product_handling.drying || sop!.final_product_handling.storage) && (
                          <div className="px-3.5 py-3 bg-muted/20 border border-border/55 rounded-lg space-y-1.5">
                            <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70">Final Product Handling</div>
                            {sop!.final_product_handling.drying && (
                              <div className="text-xs text-foreground/85">
                                <span className="font-mono font-medium text-muted-foreground/70">Drying: </span>{sop!.final_product_handling.drying}
                              </div>
                            )}
                            {sop!.final_product_handling.storage && (
                              <div className="text-xs text-foreground/85">
                                <span className="font-mono font-medium text-muted-foreground/70">Storage: </span>{sop!.final_product_handling.storage}
                              </div>
                            )}
                          </div>
                        )
                      )}

                      {/* Final characterisation plan */}
                      {sopStatus !== "RESTRICTED" && sop!.final_characterisation_plan && sop!.final_characterisation_plan.length > 0 && (
                        <div>
                          <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">Characterisation Plan</div>
                          <div className="space-y-1.5">
                            {sop!.final_characterisation_plan.map((c, ci) => (
                              <div key={ci} className="flex items-start gap-2.5 px-3 py-2 bg-muted/20 border border-border/50 rounded-md">
                                <Microscope className="w-3.5 h-3.5 text-primary/60 flex-shrink-0 mt-0.5" />
                                <div>
                                  <span className="text-xs font-bold text-foreground/90">{c.technique}</span>
                                  <span className="text-xs text-muted-foreground/75 ml-1.5">— {c.purpose}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── References Tab ── */}
                  {tab === "references" && (
                    <div className="space-y-2">
                      {hasRefs ? (
                        <>
                          {/* Verification summary header */}
                          <div className="flex items-center justify-between mb-2">
                            <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                              Literature References — {allRefs.length} source{allRefs.length !== 1 ? "s" : ""}
                            </div>
                            <div className="flex items-center gap-1.5">
                              {verifiedRefCount > 0 && (
                                <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25 uppercase tracking-wide">
                                  {verifiedRefCount} verified
                                </span>
                              )}
                              {allRefs.length - verifiedRefCount > 0 && (
                                <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border text-muted-foreground/60 bg-muted/25 border-border/40 uppercase tracking-wide">
                                  {allRefs.length - verifiedRefCount} unverified
                                </span>
                              )}
                            </div>
                          </div>
                          {allRefs.map((ref, ri) => (
                            <div key={ri} className="px-3 py-2.5 bg-muted/10 border border-border/40 rounded-lg hover:bg-muted/18 transition-colors">
                              <LiteratureItem ref={ref} />
                            </div>
                          ))}
                          {allRefs.every(r => !isRealUrl(r.url)) && (
                            <div className="flex items-start gap-2 text-[12px] text-muted-foreground/45 px-3 py-2 bg-muted/10 border border-border/30 rounded-lg mt-2">
                              <Info className="w-3 h-3 flex-shrink-0 mt-0.5" />
                              <span>No verified URLs are available for these references. Search by citation text in Google Scholar, PubMed, or a relevant database.</span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
                          <BookOpen className="w-6 h-6 text-muted-foreground/20" />
                          <p className="text-sm text-muted-foreground/45">
                            {route.origin_type === "AI_PREDICTED"
                              ? "No direct literature link available for this AI-predicted route."
                              : "No literature references available for this route."}
                          </p>
                          {route.origin_type === "AI_PREDICTED" && (
                            <p className="text-[12px] text-muted-foreground/30 max-w-xs leading-relaxed">
                              This route was computationally proposed and may not have published precedent. Treat with appropriate caution.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── Teaching Notes Tab ── */}
                  {tab === "teaching" && hasTeaching && (
                    <div className="space-y-2">
                      {teachingNotes.map((n, ni) => (
                        <div key={ni} className="flex items-start gap-2 p-2.5 bg-primary/5 border border-primary/15 rounded-md text-[13px] text-foreground/70 leading-relaxed">
                          <BookOpen className="w-3.5 h-3.5 text-primary/40 flex-shrink-0 mt-0.5" />{n}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* ── Route Feedback ── */}
                <RouteFeedback retroId={retroId ?? null} routeId={route.route_id} />
              </div>
            </div>
        </div>{/* end overflow-hidden min-h-0 */}
      </div>{/* end CSS grid wrapper */}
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
    onSelect(q);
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
      <p className="text-[12px] text-muted-foreground/65 mt-1 font-mono">
        Search by common name, IUPAC name, or synonym
      </p>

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
              <div className="px-3 py-2.5 text-[12px] text-muted-foreground/55 italic">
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
                      <span className="text-[13px] font-medium text-foreground">{s.display_name}</span>
                      {s.confidence === "HIGH" && <CheckCircle2 className="w-3 h-3 text-emerald-500/60 flex-shrink-0" />}
                    </div>
                    <div className="text-[11px] text-muted-foreground/50 font-mono mt-0.5">{s.secondary_text}</div>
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

// ── Max Steps Control ──────────────────────────────────────────────────────────

function MaxStepsControl({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const MIN = 1;
  const MAX = 30;

  function clamp(n: number) { return Math.max(MIN, Math.min(MAX, Math.round(n))); }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70">Max Steps</label>
        <input
          type="number" min={MIN} max={MAX} value={value}
          onChange={e => { const v = parseInt(e.target.value, 10); if (!isNaN(v)) onChange(clamp(v)); }}
          onBlur={e => { const v = parseInt(e.target.value, 10); onChange(isNaN(v) ? value : clamp(v)); }}
          className="w-12 text-right bg-input border border-border/60 rounded px-1.5 py-0.5 text-xs font-mono font-semibold text-foreground focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/10 transition-all"
        />
      </div>
      <input type="range" min={MIN} max={MAX} value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full cursor-pointer" />
      <p className="text-[12px] text-muted-foreground/65 font-mono">Preferred maximum number of synthetic steps</p>
    </div>
  );
}

// ── Amount + Unit Control ──────────────────────────────────────────────────────

type AmountUnit = "mg" | "g" | "kg" | "mmol" | "mol";
const AMOUNT_UNITS: AmountUnit[] = ["mg", "g", "kg", "mmol", "mol"];

function AmountControl({
  amount, unit, onAmountChange, onUnitChange,
}: {
  amount: string; unit: AmountUnit;
  onAmountChange: (v: string) => void; onUnitChange: (u: AmountUnit) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70">Target Amount</label>
      <div className="flex gap-1.5">
        <input type="number" min={0} step="any" value={amount}
          onChange={e => onAmountChange(e.target.value)} placeholder="optional"
          className="flex-1 min-w-0 bg-input border border-border/60 rounded px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground/45 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/10 transition-all"
        />
        <select value={unit} onChange={e => onUnitChange(e.target.value as AmountUnit)}
          className="bg-input border border-border/60 rounded px-2 py-1.5 text-xs font-mono text-foreground focus:outline-none focus:border-primary/40 cursor-pointer">
          {AMOUNT_UNITS.map(u => <option key={u} value={u}>{u}</option>)}
        </select>
      </div>
      <p className="text-[12px] text-muted-foreground/65 font-mono">Used for route practicality, scale, and SOP planning</p>
    </div>
  );
}

// ── Sidebar helpers ────────────────────────────────────────────────────────────

function SidebarLabel({ children }: { children: React.ReactNode }) {
  return <div className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">{children}</div>;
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

// ── Retro Report Preview Modal ────────────────────────────────────────────────

function downloadRetroReportPdf(result: RetroResult, resolvedQuery: string) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 18;

  doc.setFontSize(16).setFont("helvetica", "bold");
  doc.text("Retrosynthesis Route Report", margin, y);
  y += 7;
  doc.setFontSize(9).setFont("helvetica", "normal").setTextColor(120);
  doc.text(`Generated: ${new Date().toLocaleString()}`, margin, y);
  y += 5;
  doc.text(`Target: ${result.target_resolution?.resolved_name ?? resolvedQuery}`, margin, y);
  if (result.target_resolution?.molecular_formula || result.target_resolution?.formula) {
    y += 4.5;
    doc.text(`Formula: ${result.target_resolution.molecular_formula ?? result.target_resolution.formula}`, margin, y);
  }
  y += 8;
  doc.setTextColor(0);

  const routes = result.routes ?? [];
  if (routes.length === 0) {
    doc.setFontSize(10).setFont("helvetica", "italic").setTextColor(120);
    doc.text("No routes available for this target.", margin, y);
  } else {
    routes.forEach((route, i) => {
      if (y > 255) { doc.addPage(); y = 18; }
      doc.setFontSize(11).setFont("helvetica", "bold").setTextColor(0);
      doc.text(`Route ${i + 1}: ${route.label}`, margin, y);
      y += 5.5;

      doc.setFontSize(9).setFont("helvetica", "normal").setTextColor(80);
      const meta = [
        `Score: ${route.overall_score_0_to_100}/100`,
        route.tier ? `Tier ${route.tier.level}` : null,
        route.origin_type.replace(/_/g, " "),
        route.route_metrics?.step_count != null ? `${route.route_metrics.step_count} step${route.route_metrics.step_count !== 1 ? "s" : ""}` : null,
        route.route_metrics?.expected_overall_yield_percent != null ? `${route.route_metrics.expected_overall_yield_percent}% yield` : null,
      ].filter(Boolean).join("  ·  ");
      doc.text(meta, margin + 4, y);
      y += 5;

      if (route.summary ?? route.route_summary) {
        doc.setTextColor(60);
        const wrapped = doc.splitTextToSize(route.summary ?? route.route_summary ?? "", pageW - margin * 2 - 4);
        if (y + wrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
        doc.text(wrapped, margin + 4, y);
        y += wrapped.length * 4.5;
      }

      if (route.starting_materials?.length > 0) {
        doc.setFontSize(9).setFont("helvetica", "bold").setTextColor(0);
        doc.text("Starting materials:", margin + 4, y);
        y += 4.5;
        doc.setFont("helvetica", "normal").setTextColor(60);
        route.starting_materials.forEach(sm => {
          const line = `• ${sm.name}  [${sm.availability}, ${sm.cost_tier}]`;
          const wrapped = doc.splitTextToSize(line, pageW - margin * 2 - 8);
          if (y + wrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
          doc.text(wrapped, margin + 6, y);
          y += wrapped.length * 4.5;
        });
      }

      y += 5;
    });
  }

  // Stamp footer on every page: border-top line + title left, page N of M right
  const totalPages = doc.internal.getNumberOfPages();
  const pageH = doc.internal.pageSize.getHeight();
  const footerTitle = "Retrosynthesis Route Report";
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(180).setLineWidth(0.3);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);
    doc.setFontSize(8).setFont("helvetica", "normal").setTextColor(150);
    doc.text(footerTitle, margin, pageH - 7);
    doc.text(`Page ${i} of ${totalPages}`, pageW - margin, pageH - 7, { align: "right" });
  }

  const target = result.target_resolution?.resolved_name ?? resolvedQuery;
  const slug = target.replace(/[^a-z0-9]/gi, "-").toLowerCase().slice(0, 40);
  doc.save(`retrosynthesis-${slug}-${Date.now()}.pdf`);
}

function RetroReportPreviewModal({
  result,
  resolvedQuery,
  onClose,
}: {
  result: RetroResult;
  resolvedQuery: string;
  onClose: () => void;
}) {
  const timestamp = new Date().toLocaleString();
  const routes = result.routes ?? [];
  const { labName, setLabName } = useLabName();
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(labName);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  useEffect(() => {
    if (editingName) nameInputRef.current?.focus();
  }, [editingName]);

  function commitName() {
    setLabName(nameInput);
    setEditingName(false);
  }

  const tierColor = (level?: number) => {
    if (level === 1) return "#16a34a";
    if (level === 2) return "#0284c7";
    if (level === 3) return "#d97706";
    return "#dc2626";
  };

  const originLabel = (o: string) => o.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

  return (
    <>
    <div
      className="fixed inset-0 z-[300] bg-black/55 flex items-start justify-center overflow-y-auto py-8 px-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        id="vcl-retro-preview"
        className="relative bg-white text-slate-800 w-full max-w-3xl rounded shadow-2xl"
        style={{ fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif" }}
      >
        {/* Action bar */}
        <div className="vcl-preview-no-print flex items-center justify-between gap-2 px-5 py-3 border-b border-slate-200 bg-slate-50 rounded-t sticky top-0 z-10">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold text-slate-700 whitespace-nowrap">Preview — Retrosynthesis Report</span>
            <span className="text-slate-300">·</span>
            {editingName ? (
              <form
                onSubmit={(e) => { e.preventDefault(); commitName(); }}
                className="flex items-center gap-1"
              >
                <input
                  ref={nameInputRef}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onBlur={commitName}
                  className="text-xs border border-slate-300 rounded px-2 py-0.5 text-slate-700 bg-white focus:outline-none focus:border-indigo-400 w-36"
                  placeholder="Lab / org name"
                />
                <button type="submit" className="text-indigo-600 hover:text-indigo-700 p-0.5">
                  <Check className="w-3 h-3" />
                </button>
              </form>
            ) : (
              <button
                onClick={() => { setNameInput(labName); setEditingName(true); }}
                className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 transition-colors group"
                title="Customise footer label"
              >
                <span className="font-mono">{labName}</span>
                <Pencil className="w-2.5 h-2.5 opacity-0 group-hover:opacity-60 transition-opacity" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 transition-colors"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                <rect x="6" y="14" width="12" height="8"/>
              </svg>
              Print
            </button>
            <button
              onClick={() => downloadRetroReportPdf(result, resolvedQuery)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-blue-400 bg-blue-600 hover:bg-blue-700 text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <button
              onClick={onClose}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 transition-colors"
            >
              <X className="w-3 h-3" />
              Close
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-8">
          {/* Header banner */}
          <div style={{ background: "#4f46e5", borderRadius: 6, padding: "12px 16px", marginBottom: 20 }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#fff", marginBottom: 2 }}>{labName} — Virtual Chemistry Lab</div>
            <div style={{ fontSize: 13, color: "#c7d2fe", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Retrosynthesis Route Report</span>
              <span style={{ flexShrink: 0, marginLeft: 16 }}>{timestamp}</span>
            </div>
          </div>

          <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px", color: "#1e293b" }}>
            {result.target_resolution?.resolved_name ?? resolvedQuery}
          </h2>
          {(result.target_resolution?.molecular_formula || result.target_resolution?.formula) && (
            <p style={{ fontSize: 14, color: "#64748b", fontFamily: "monospace", margin: "0 0 18px" }}>
              {result.target_resolution.molecular_formula ?? result.target_resolution.formula}
            </p>
          )}
          {!(result.target_resolution?.molecular_formula || result.target_resolution?.formula) && (
            <div style={{ marginBottom: 18 }} />
          )}

          {routes.length === 0 ? (
            <p style={{ fontSize: 14, color: "#94a3b8", fontStyle: "italic" }}>No routes available for this target.</p>
          ) : (
            routes.map((route, i) => (
              <div key={route.route_id} style={{ marginBottom: 20, paddingBottom: 20, borderBottom: i < routes.length - 1 ? "1px solid #e2e8f0" : "none" }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 6 }}>
                  <div style={{ flexShrink: 0, width: 22, height: 22, borderRadius: 11, background: "#4f46e5", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, marginTop: 1 }}>
                    {i + 1}
                  </div>
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: "#1e293b", margin: 0, flex: 1 }}>{route.label}</h3>
                </div>

                {/* Meta row */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8, marginLeft: 32 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, background: "#f1f5f9", color: "#334155", borderRadius: 4, padding: "2px 7px" }}>
                    Score: {route.overall_score_0_to_100}/100
                  </span>
                  {route.tier && (
                    <span style={{ fontSize: 13, fontWeight: 600, borderRadius: 4, padding: "2px 7px", background: `${tierColor(route.tier.level)}18`, color: tierColor(route.tier.level) }}>
                      Tier {route.tier.level} — {route.tier.label}
                    </span>
                  )}
                  <span style={{ fontSize: 13, color: "#64748b", background: "#f8fafc", borderRadius: 4, padding: "2px 7px", border: "1px solid #e2e8f0" }}>
                    {originLabel(route.origin_type)}
                  </span>
                  {route.route_metrics?.step_count != null && (
                    <span style={{ fontSize: 13, color: "#64748b", background: "#f8fafc", borderRadius: 4, padding: "2px 7px", border: "1px solid #e2e8f0" }}>
                      {route.route_metrics.step_count} step{route.route_metrics.step_count !== 1 ? "s" : ""}
                    </span>
                  )}
                  {route.route_metrics?.expected_overall_yield_percent != null && (
                    <span style={{ fontSize: 13, color: "#64748b", background: "#f8fafc", borderRadius: 4, padding: "2px 7px", border: "1px solid #e2e8f0" }}>
                      {route.route_metrics.expected_overall_yield_percent}% yield
                    </span>
                  )}
                </div>

                {(route.summary ?? route.route_summary) && (
                  <p style={{ fontSize: 14, color: "#475569", margin: "0 0 8px 32px", lineHeight: 1.55 }}>
                    {route.summary ?? route.route_summary}
                  </p>
                )}

                {route.starting_materials?.length > 0 && (
                  <div style={{ marginLeft: 32 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 5 }}>Starting Materials</div>
                    <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                      {route.starting_materials.map((sm, smi) => (
                        <li key={smi} style={{ fontSize: 14, color: "#334155", padding: "2px 0 2px 12px", position: "relative" }}>
                          <span style={{ position: "absolute", left: 0, color: "#4f46e5" }}>•</span>
                          {sm.name}
                          <span style={{ fontSize: 13, color: "#94a3b8", marginLeft: 8 }}>[{sm.availability}, {sm.cost_tier}]</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
    </>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

// sessionStorage key — stores the full search form state + result so navigation back fully
// restores the page as the user left it. ARM settings are intentionally excluded.
const SS_RETRO_KEY = "mj_retro_session";

// localStorage key — stores only non-sensitive form preferences (no result, no query)
// so settings survive a full page reload or new tab. sessionStorage takes precedence.
const LS_RETRO_PREFS_KEY = "mj_retro_prefs";

// Hardcoded defaults for all 7 persisted preference fields
const RETRO_DEFAULTS = {
  mode: "STANDARD" as const,
  scale: "lab" as const,
  maxSteps: 8,
  amount: "",
  amountUnit: "g" as const,
  avoidFlags: [] as string[],
  avoidReagents: "",
};

function readRetroSession<T>(field: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(SS_RETRO_KEY);
    if (!raw) return fallback;
    const v = JSON.parse(raw)[field];
    return v !== undefined && v !== null ? (v as T) : fallback;
  } catch { return fallback; }
}

function readRetroPrefs<T>(field: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(LS_RETRO_PREFS_KEY);
    if (!raw) return fallback;
    const v = JSON.parse(raw)[field];
    return v !== undefined && v !== null ? (v as T) : fallback;
  } catch { return fallback; }
}

function formatRelativeTime(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.round(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export default function RetroPage() {
  const { labName } = useLabName();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { topOffset, bottomOffset, registerRun, registerExportPdf, registerPrint, registerSave, setCurrentFormulationName, setStatusMessage, setLastAutoSavedAt } = useShell();

  const [resolvedQuery, setResolvedQuery] = useState<string>(() => {
    try {
      const s = sessionStorage.getItem(SS_RETRO_KEY);
      return s ? (JSON.parse(s).query ?? "") : "";
    } catch { return ""; }
  });
  const [context, setContext] = useState("");
  const [mode, setMode] = useState<"STANDARD" | "TEACHING_DETAILED" | "QUICK_OVERVIEW">(
    () => readRetroSession<"STANDARD" | "TEACHING_DETAILED" | "QUICK_OVERVIEW">("mode", readRetroPrefs("mode", "STANDARD"))
  );
  const [scale, setScale] = useState<"lab" | "pilot" | "production">(
    () => readRetroSession<"lab" | "pilot" | "production">("scale", readRetroPrefs("scale", "lab"))
  );
  const [maxSteps, setMaxSteps] = useState<number>(
    () => readRetroSession<number>("maxSteps", readRetroPrefs("maxSteps", 8))
  );
  const [amount, setAmount] = useState<string>(
    () => readRetroSession<string>("amount", readRetroPrefs("amount", ""))
  );
  const [amountUnit, setAmountUnit] = useState<AmountUnit>(
    () => readRetroSession<AmountUnit>("amountUnit", readRetroPrefs("amountUnit", "g"))
  );
  const [avoidFlags, setAvoidFlags] = useState<Set<string>>(
    () => new Set<string>(readRetroSession<string[]>("avoidFlags", readRetroPrefs<string[]>("avoidFlags", [])))
  );
  const [avoidReagents, setAvoidReagents] = useState<string>(
    () => readRetroSession<string>("avoidReagents", readRetroPrefs("avoidReagents", ""))
  );

  // ── Recovery draft ──────────────────────────────────────────────────────────
  const [recoveryDraft, setRecoveryDraft] = useState<RetroRecoveryDraft | null>(
    () => {
      const draft = getRetroRecoveryDraft();
      if (!draft || !draft.resolvedQuery.trim()) return null;
      // If a complete session (with a result) is already loaded from sessionStorage,
      // the recovery draft is superseded — clear it so the banner does not appear
      // over a live session. Mirrors the clearLabRecoveryDraft() call inside loadSteps.
      try {
        const session = sessionStorage.getItem(SS_RETRO_KEY);
        if (session && JSON.parse(session).result) {
          clearRetroRecoveryDraft();
          return null;
        }
      } catch {}
      return draft;
    }
  );

  // Keep a ref to current form state for the auto-save / beforeunload handler
  const retroStateRef = useRef({ resolvedQuery, context, mode, scale, maxSteps, amount, amountUnit, avoidFlags, avoidReagents });
  useEffect(() => {
    retroStateRef.current = { resolvedQuery, context, mode, scale, maxSteps, amount, amountUnit, avoidFlags, avoidReagents };
  }, [resolvedQuery, context, mode, scale, maxSteps, amount, amountUnit, avoidFlags, avoidReagents]);

  // Persist non-sensitive form preferences to localStorage so settings survive
  // a full page reload or a new tab. The query and result are intentionally excluded.
  // When all values match the hardcoded defaults the key is removed so that
  // resetToDefaults() reliably leaves no entry in localStorage.
  useEffect(() => {
    const atDefaults =
      mode === RETRO_DEFAULTS.mode &&
      scale === RETRO_DEFAULTS.scale &&
      maxSteps === RETRO_DEFAULTS.maxSteps &&
      amount === RETRO_DEFAULTS.amount &&
      amountUnit === RETRO_DEFAULTS.amountUnit &&
      avoidFlags.size === 0 &&
      avoidReagents === RETRO_DEFAULTS.avoidReagents;
    try {
      if (atDefaults) {
        localStorage.removeItem(LS_RETRO_PREFS_KEY);
      } else {
        localStorage.setItem(LS_RETRO_PREFS_KEY, JSON.stringify({
          mode,
          scale,
          maxSteps,
          amount,
          amountUnit,
          avoidFlags: [...avoidFlags],
          avoidReagents,
        }));
      }
    } catch {}
  }, [mode, scale, maxSteps, amount, amountUnit, avoidFlags, avoidReagents]);

  // Write a recovery draft every 60 s and synchronously on tab close.
  // Interval writes flash "Auto-saved" in the status bar for 3 s then revert.
  // beforeunload writes are silent (the tab is closing).
  useEffect(() => {
    function writeDraft() {
      const s = retroStateRef.current;
      if (!s.resolvedQuery.trim()) return;
      saveRetroRecoveryDraft({
        savedAt: new Date().toISOString(),
        resolvedQuery: s.resolvedQuery,
        context: s.context,
        mode: s.mode,
        scale: s.scale,
        maxSteps: s.maxSteps,
        amount: s.amount,
        amountUnit: s.amountUnit,
        avoidFlags: [...s.avoidFlags],
        avoidReagents: s.avoidReagents,
      });
    }
    let flashTimer: ReturnType<typeof setTimeout>;
    function writeDraftAndFlash() {
      writeDraft();
      setLastAutoSavedAt(new Date());
      setStatusMessage("Auto-saved");
      flashTimer = setTimeout(() => {
        setStatusMessage("Retrosynthesis");
      }, 3000);
    }
    const id = setInterval(writeDraftAndFlash, 60_000);
    window.addEventListener("beforeunload", writeDraft);
    return () => {
      clearInterval(id);
      clearTimeout(flashTimer);
      window.removeEventListener("beforeunload", writeDraft);
    };
  }, [setStatusMessage, setLastAutoSavedAt]);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RetroResult | null>(() => {
    try {
      const s = sessionStorage.getItem(SS_RETRO_KEY);
      return s ? (JSON.parse(s).result ?? null) : null;
    } catch { return null; }
  });
  const [error, setError] = useState<string | null>(null);

  // Authorized Research Mode state
  const [armEnabled, setArmEnabled] = useState(false);
  const [armInstitution, setArmInstitution] = useState("DRDO");
  const [armSopPermission, setArmSopPermission] = useState(false);
  const [armExportPermission, setArmExportPermission] = useState(false);
  const [showRestrictedConfirm, setShowRestrictedConfirm] = useState(false);
  const [restrictedConfirmed, setRestrictedConfirmed] = useState(false);

  function toggleAvoid(id: string) {
    setAvoidFlags(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
  }

  const isDefaultSettings =
    mode === RETRO_DEFAULTS.mode &&
    scale === RETRO_DEFAULTS.scale &&
    maxSteps === RETRO_DEFAULTS.maxSteps &&
    amount === RETRO_DEFAULTS.amount &&
    amountUnit === RETRO_DEFAULTS.amountUnit &&
    avoidFlags.size === 0 &&
    avoidReagents === RETRO_DEFAULTS.avoidReagents;

  function resetToDefaults() {
    setMode(RETRO_DEFAULTS.mode);
    setScale(RETRO_DEFAULTS.scale);
    setMaxSteps(RETRO_DEFAULTS.maxSteps);
    setAmount(RETRO_DEFAULTS.amount);
    setAmountUnit(RETRO_DEFAULTS.amountUnit);
    setAvoidFlags(new Set());
    setAvoidReagents(RETRO_DEFAULTS.avoidReagents);
    try { localStorage.removeItem(LS_RETRO_PREFS_KEY); } catch {}
    try { sessionStorage.removeItem(SS_RETRO_KEY); } catch {}
    history.replaceState(null, "", window.location.href);
  }

  async function runSearch() {
    if (!resolvedQuery.trim()) return;
    setLoading(true);
    setResult(null);
    setError(null);
    setRestrictedConfirmed(false);
    setShowRestrictedConfirm(false);
    // Clear the cached session so a stale result is never shown if this search fails
    try { sessionStorage.removeItem(SS_RETRO_KEY); } catch {}

    const body: Record<string, unknown> = {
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

    if (armEnabled) {
      body.access_control = {
        user_role: "authorized_researcher",
        institution: armInstitution.trim() || "DRDO",
        permission_explosives: true,
        permission_restricted_routes: true,
        permission_restricted_sop: armSopPermission,
        permission_export_restricted_content: armExportPermission,
        permission_restricted_virtual_lab: true,
        policy_mode: "AUTHORIZED_RESEARCH_MODE",
      };
    }

    try {
      // The endpoint streams SSE keepalives while GPT generates (can take 45–90 s)
      // so the proxy never closes the connection. We read the stream and extract
      // the single "data: {...}" event containing the assembled JSON result.
      const res = await fetch("/api/reactions/retrosynthesis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Server error: ${res.status}`);

      let raw: any = null;
      let isError = false;
      const reader = res.body!.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let lastEventType = "message";
      outer: while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (line.startsWith("event:")) {
            lastEventType = line.slice(6).trim();
          } else if (line.startsWith("data: ")) {
            const d = line.slice(6).trim();
            if (d === "[DONE]") break outer;
            try {
              raw = JSON.parse(d);
              isError = lastEventType === "error";
            } catch { /* ignore keep-alive non-JSON */ }
            lastEventType = "message";
          }
        }
      }

      if (!raw) throw new Error("No response received from retrosynthesis engine.");
      if (isError) throw new Error(raw.message ?? raw.error ?? "Server error");
      if (raw.error) throw new Error(raw.message ?? raw.error);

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
      // Persist full form state so navigating to the Lab and back restores the page exactly
      try {
        sessionStorage.setItem(SS_RETRO_KEY, JSON.stringify({
          query: resolvedQuery.trim(),
          result: raw,
          mode,
          scale,
          maxSteps,
          amount,
          amountUnit,
          avoidFlags: [...avoidFlags],
          avoidReagents,
        }));
      } catch {}
    } catch (e: any) {
      setError(e?.message ?? "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }

  function handleImportToLab(route: RetroRoute) {
    try {
      const targetName =
        result?.target_resolution?.resolved_name ?? resolvedQuery ?? "Imported target";
      const payload = buildImportPayloadFromRoute(route as any, targetName);
      setPendingImport(payload);
      toast({
        title: "Importing route to Virtual Lab",
        description: `${payload.steps.length} step${payload.steps.length === 1 ? "" : "s"} from "${route.label}" will be loaded.`,
      });
    } catch (e) {
      console.error("Import to lab failed", e);
      toast({
        title: "Import failed",
        description: "Could not prepare the route for the lab. See console.",
        variant: "destructive",
      });
    }
    navigate("/lab");
  }

  const resolvedName = result?.target_resolution?.resolved_name ?? resolvedQuery;

  // ── Wire shell Run button → runSearch ──────────────────────────────────────
  const runSearchRef = useRef(runSearch);
  useEffect(() => { runSearchRef.current = runSearch; });
  useEffect(() => {
    registerRun(() => runSearchRef.current());
    return () => registerRun(null);
  }, [registerRun]);

  const [showReportPreview, setShowReportPreview] = useState(false);

  // ── Wire shell Export PDF button → open preview modal ──────────────────────
  const resultRef = useRef(result);
  const resolvedQueryRef = useRef(resolvedQuery);
  useEffect(() => { resultRef.current = result; resolvedQueryRef.current = resolvedQuery; });
  useEffect(() => {
    registerExportPdf(() => {
      const r = resultRef.current;
      if (!r) {
        toast({ title: "Nothing to export", description: "Search for a compound first to generate a report." });
        return;
      }
      setShowReportPreview(true);
    });
    return () => registerExportPdf(null);
  }, [registerExportPdf]);

  // ── Wire shell Print button → window.print ─────────────────────────────────
  useEffect(() => {
    registerPrint(() => window.print());
    return () => registerPrint(null);
  }, [registerPrint]);

  // ── Single save function: toolbar Save button + Ctrl+S (via MenuBar → onSave) ─
  // Uses "" as the currentFormulationName sentinel so handleSave bypasses the
  // Ballistics-style "Save As" name dialog while leaving the document title unchanged.
  useEffect(() => {
    let flashTimer: ReturnType<typeof setTimeout>;
    setCurrentFormulationName("");
    registerSave(() => {
      const s = retroStateRef.current;
      if (!s.resolvedQuery.trim()) return;
      saveRetroRecoveryDraft({
        savedAt: new Date().toISOString(),
        resolvedQuery: s.resolvedQuery,
        context: s.context,
        mode: s.mode,
        scale: s.scale,
        maxSteps: s.maxSteps,
        amount: s.amount,
        amountUnit: s.amountUnit,
        avoidFlags: [...s.avoidFlags],
        avoidReagents: s.avoidReagents,
      });
      setLastAutoSavedAt(new Date());
      setStatusMessage("Saved");
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => setStatusMessage("Retrosynthesis"), 3000);
    });
    return () => {
      clearTimeout(flashTimer);
      registerSave(null);
      setCurrentFormulationName(null);
    };
  }, [registerSave, setCurrentFormulationName, setStatusMessage, setLastAutoSavedAt]);

  // Initialize to true when a query already exists (e.g. restored from sessionStorage)
  // so we don't flash spuriously on mount.
  const hasFirstRetroSavedRef = useRef(resolvedQuery.trim().length > 0);

  // Hold the revert-timer id in a ref so it survives re-runs without being cancelled.
  const firstRetroSaveFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clear the revert timer on unmount only.
  useEffect(() => {
    return () => {
      if (firstRetroSaveFlashTimerRef.current !== null) clearTimeout(firstRetroSaveFlashTimerRef.current);
    };
  }, []);

  // Fire an immediate save + "Auto-saved" flash the very first time the user
  // provides a query, so new users don't wait up to 60 s for feedback.
  // The effect intentionally returns no cleanup so subsequent resolvedQuery changes
  // do not cancel the revert timer.
  useEffect(() => {
    if (hasFirstRetroSavedRef.current) return;
    if (!resolvedQuery.trim()) return;
    hasFirstRetroSavedRef.current = true;
    const s = retroStateRef.current;
    saveRetroRecoveryDraft({
      savedAt: new Date().toISOString(),
      resolvedQuery: s.resolvedQuery,
      context: s.context,
      mode: s.mode,
      scale: s.scale,
      maxSteps: s.maxSteps,
      amount: s.amount,
      amountUnit: s.amountUnit,
      avoidFlags: [...s.avoidFlags],
      avoidReagents: s.avoidReagents,
    });
    setLastAutoSavedAt(new Date());
    setStatusMessage("Auto-saved");
    firstRetroSaveFlashTimerRef.current = setTimeout(() => {
      setStatusMessage("Retrosynthesis");
      firstRetroSaveFlashTimerRef.current = null;
    }, 3000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedQuery, setStatusMessage, setLastAutoSavedAt]);

  return (
    <div className="h-screen bg-background flex flex-col relative" style={{ paddingTop: topOffset, paddingBottom: bottomOffset }}>

      {/* Print-only header — hidden in browser, visible on printed page */}
      <div className="hidden print:flex items-center justify-between px-6 py-4 border-b border-gray-300 mb-4">
        <div>
          <div className="text-lg font-bold tracking-tight text-gray-900">{labName} — Retrosynthesis</div>
          {resolvedQuery && (
            <div className="text-sm text-gray-600 mt-0.5">Target: <span className="font-medium">{resolvedQuery}</span></div>
          )}
          <div className="text-xs text-gray-500 mt-0.5">Printed {new Date().toLocaleString()}</div>
        </div>
        <div className="text-xs text-gray-400 font-mono">mjlabs.io</div>
      </div>

      {/* Recovery draft popup (Chrome-style) */}
      {recoveryDraft && (
        <div className="fixed top-[96px] right-4 z-50 w-72 bg-card border border-border/60 rounded-2xl shadow-2xl p-4 flex flex-col gap-3 print:hidden">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-foreground leading-snug">Restore session?</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                A draft for <strong className="font-medium text-foreground">{recoveryDraft.resolvedQuery}</strong> from{" "}
                <span className="text-foreground">{formatRelativeTime(recoveryDraft.savedAt)}</span> is available.
              </p>
            </div>
            <button
              onClick={() => { clearRetroRecoveryDraft(); setRecoveryDraft(null); setLastAutoSavedAt(null); }}
              className="shrink-0 mt-0.5 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={() => {
              setResolvedQuery(recoveryDraft.resolvedQuery);
              setContext(recoveryDraft.context);
              setMode(recoveryDraft.mode);
              setScale(recoveryDraft.scale);
              setMaxSteps(recoveryDraft.maxSteps);
              setAmount(recoveryDraft.amount);
              setAmountUnit(recoveryDraft.amountUnit as AmountUnit);
              setAvoidFlags(new Set(recoveryDraft.avoidFlags));
              setAvoidReagents(recoveryDraft.avoidReagents);
              clearRetroRecoveryDraft();
              setRecoveryDraft(null);
              setLastAutoSavedAt(null);
              toast({ title: "Recovery draft restored", description: `Settings for "${recoveryDraft.resolvedQuery}" have been restored.` });
            }}
            className="w-full py-2 rounded-full text-sm font-semibold bg-[hsl(225_70%_40%)] hover:bg-[hsl(225_70%_35%)] text-white transition-colors"
          >
            Restore
          </button>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden print:overflow-visible print:block">
        {/* Sidebar */}
        <aside className="w-64 flex-shrink-0 border-r border-border/60 bg-card overflow-y-auto p-4 space-y-4 print:hidden">
          <SidebarSection>
            <SidebarLabel>Target Molecule</SidebarLabel>
            <MoleculeAutocomplete value={resolvedQuery} onSelect={setResolvedQuery} />
          </SidebarSection>

          <SidebarSection>
            <SidebarLabel>Context (optional)</SidebarLabel>
            <textarea
              value={context}
              onChange={e => setContext(e.target.value)}
              rows={2}
              placeholder="e.g. academic lab, high purity required, low solvent..."
              className="w-full bg-input border border-border/60 rounded px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground/30 resize-none focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/10 transition-all"
            />
          </SidebarSection>

          <SidebarSection>
            <SidebarLabel>Analysis Mode</SidebarLabel>
            <div className="space-y-1">
              {(["STANDARD", "TEACHING_DETAILED", "QUICK_OVERVIEW"] as const).map(m => (
                <button key={m} onClick={() => setMode(m)}
                  className={cn(
                    "w-full text-left px-3 py-2 rounded text-xs font-medium transition-colors",
                    mode === m ? "bg-primary/15 text-primary border border-primary/25 shadow-sm" : "text-muted-foreground/75 hover:bg-muted/40 hover:text-foreground border border-transparent"
                  )}>
                  {m === "STANDARD" ? "Standard" : m === "TEACHING_DETAILED" ? "Teaching / Detailed" : "Quick Overview"}
                </button>
              ))}
            </div>
          </SidebarSection>

          <SidebarSection>
            <SidebarLabel>Scale</SidebarLabel>
            <div className="flex gap-1.5">
              {(["lab", "pilot", "production"] as const).map(s => (
                <button key={s} onClick={() => setScale(s)}
                  className={cn(
                    "flex-1 py-1.5 text-[13px] font-mono font-medium rounded border transition-colors capitalize",
                    scale === s ? "bg-primary/15 border-primary/35 text-primary shadow-sm" : "border-border/60 text-muted-foreground/70 hover:border-border hover:text-foreground"
                  )}>
                  {s === "lab" ? "Lab" : s === "pilot" ? "Pilot" : "Prod"}
                </button>
              ))}
            </div>
          </SidebarSection>

          <MaxStepsControl value={maxSteps} onChange={setMaxSteps} />
          <AmountControl amount={amount} unit={amountUnit} onAmountChange={setAmount} onUnitChange={setAmountUnit} />

          <SidebarSection>
            <SidebarLabel>Avoid Hazard Classes</SidebarLabel>
            <div className="space-y-1">
              {AVOID_FLAGS.map(f => (
                <label key={f.id} className="flex items-center gap-2 cursor-pointer group">
                  <input type="checkbox" checked={avoidFlags.has(f.id)} onChange={() => toggleAvoid(f.id)}
                    className="w-3.5 h-3.5 accent-primary" />
                  <span className="text-xs font-medium text-muted-foreground/80 group-hover:text-foreground transition-colors">{f.label}</span>
                </label>
              ))}
            </div>
          </SidebarSection>

          <SidebarSection>
            <SidebarLabel>Avoid Specific Reagents</SidebarLabel>
            <input value={avoidReagents} onChange={e => setAvoidReagents(e.target.value)}
              placeholder="comma-separated"
              className="w-full bg-input border border-border/60 rounded px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/10 transition-all"
            />
          </SidebarSection>

          {/* Reset to defaults */}
          {!isDefaultSettings && (
            <div className="pt-0.5 pb-1">
              <button
                onClick={resetToDefaults}
                className="flex items-center gap-1.5 text-[13px] text-muted-foreground/60 hover:text-foreground transition-colors group"
              >
                <RotateCcw className="w-3 h-3 group-hover:text-primary/70 transition-colors" />
                Restore defaults
              </button>
            </div>
          )}

          {/* Authorized Research Mode */}
          <SidebarSection>
            <div className="arm-banner space-y-2.5" style={{padding: '0.75rem'}}>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={armEnabled} onChange={e => setArmEnabled(e.target.checked)}
                  className="arm-checkbox" />
                <div className="flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 arm-icon" />
                  <span className="arm-permission-title" style={{fontSize: '13px'}}>Authorized Research Mode</span>
                </div>
              </label>
              {armEnabled && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 arm-icon flex-shrink-0" />
                    <select value={armInstitution} onChange={e => setArmInstitution(e.target.value)}
                      className="arm-select flex-1">
                      {["DRDO","BARC","ISRO","DSTL","LLNL","LANL","SNL","ANL","PNNL","NRL","ARL","DERA"].map(i => (
                        <option key={i} value={i}>{i}</option>
                      ))}
                    </select>
                  </div>

                  {/* Granular permissions */}
                  <div className="arm-permission-box space-y-1.5">
                    <p className="arm-section-title" style={{fontSize: '11px'}}>Permissions</p>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input type="checkbox" checked={armSopPermission} onChange={e => setArmSopPermission(e.target.checked)}
                        className="arm-checkbox mt-0.5 flex-shrink-0" />
                      <div>
                        <span className="arm-body-strong" style={{fontSize: '13px'}}>SOP Access</span>
                        <p className="arm-meta" style={{fontSize: '12px'}}>Allow detailed step-by-step SOP generation for restricted compounds</p>
                      </div>
                    </label>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input type="checkbox" checked={armExportPermission} onChange={e => setArmExportPermission(e.target.checked)}
                        className="arm-checkbox mt-0.5 flex-shrink-0" />
                      <div>
                        <span className="arm-body-strong" style={{fontSize: '13px'}}>Export / Copy</span>
                        <p className="arm-meta" style={{fontSize: '12px'}}>Enable download and copy controls for restricted route data</p>
                      </div>
                    </label>
                  </div>

                  <p className="arm-meta" style={{fontSize: '12px'}}>
                    All access is audit logged. Backend is the source of truth for authorization.
                  </p>
                </div>
              )}
            </div>
          </SidebarSection>

          <button
            onClick={runSearch}
            disabled={!resolvedQuery.trim() || loading}
            className={cn(
              "w-full py-2.5 rounded-lg text-sm font-medium transition-all",
              !resolvedQuery.trim() || loading
                ? "bg-muted/30 text-muted-foreground/30 cursor-not-allowed border border-border/30"
                : "bg-primary/90 hover:bg-primary text-primary-foreground shadow-sm"
            )}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />Generating...
              </span>
            ) : "Generate Routes"}
          </button>
        </aside>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-6 space-y-4 print:overflow-visible">
          {/* Idle state */}
          {!result && !loading && !error && (
            <div className="flex flex-col items-center justify-center py-20 gap-6 text-center">
              <div className="relative">
                <div className="w-20 h-20 rounded-2xl bg-primary/12 border-2 border-primary/25 flex items-center justify-center shadow-md">
                  <FlaskConical className="w-9 h-9 text-primary/80" />
                </div>
                <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
                  <Zap className="w-3 h-3 text-emerald-600" />
                </div>
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-foreground">Retrosynthesis &amp; Route Explorer</h2>
                <p className="text-sm text-muted-foreground/80 max-w-lg leading-relaxed">
                  Search for a target molecule to generate ranked synthetic routes with step-by-step conditions, SOP drafts, literature support, and safety profiles.
                </p>
              </div>
              <div className="flex gap-3 mt-1">
                {[
                  { icon: BookOpen, label: "Literature Routes", desc: "Peer-reviewed paths", color: "text-emerald-600", bg: "bg-emerald-500/8 border-emerald-500/20" },
                  { icon: FlaskConical, label: "AI-Predicted Routes", desc: "Computationally proposed", color: "text-violet-600", bg: "bg-violet-500/8 border-violet-500/20" },
                  { icon: Shield, label: "Safety Profiles", desc: "Hazard & access control", color: "text-amber-600", bg: "bg-amber-500/8 border-amber-500/20" },
                ].map((f, i) => (
                  <div key={i} className={cn("flex flex-col items-center gap-2 px-5 py-4 border rounded-xl w-44 shadow-sm", f.bg)}>
                    <f.icon className={cn("w-5 h-5", f.color)} />
                    <div>
                      <div className="text-xs font-semibold text-foreground/90">{f.label}</div>
                      <div className="text-[12px] text-muted-foreground/70 mt-0.5">{f.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground/60 font-mono mt-2">
                Enter a molecule name in the sidebar and click <span className="text-primary font-semibold">Generate Routes</span>
              </p>
            </div>
          )}

          {/* Loading */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Loader2 className="w-5 h-5 text-primary/60 animate-spin" />
              <span className="text-sm font-medium">Generating routes for <span className="text-primary/80 font-semibold">{resolvedQuery}</span></span>
              <div className="w-48 h-0.5 bg-border rounded-full overflow-hidden">
                <motion.div className="h-full bg-primary/60 rounded-full"
                  animate={{ x: ["-100%", "100%"] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }} />
              </div>
              <p className="text-[12px] text-muted-foreground/40 font-mono">AI analysis in progress…</p>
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
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <MoleculeImage name={result.target_resolution?.resolved_name ?? resolvedQuery} size={72} />
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {result.routing === "BLOCKED" && (
                        <Lock className="w-4 h-4 text-red-400 flex-shrink-0" />
                      )}
                      {result.routing === "AUTHORIZED_RESEARCH_MODE" && (
                        <ShieldAlert className="w-4 h-4 text-amber-400 flex-shrink-0" />
                      )}
                      <h2 className="text-base font-semibold text-foreground">
                        {result.target_resolution?.resolved_name ?? resolvedQuery}
                      </h2>
                      {result.target_resolution?.classification === "explosive" && (
                        <span className={cn("flex items-center gap-1 text-[11px] font-mono px-1.5 py-0.5 rounded border uppercase tracking-wider",
                          result.routing === "AUTHORIZED_RESEARCH_MODE"
                            ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                            : "bg-red-500/10 text-red-400 border-red-500/20"
                        )}>
                          <Lock className="w-2.5 h-2.5" />
                          Explosive / Restricted
                        </span>
                      )}
                      {(result.target_resolution?.molecular_formula || result.target_resolution?.formula) && (
                        <span className="text-xs font-mono text-muted-foreground/50 bg-muted/30 px-1.5 py-0.5 rounded border border-border/40">
                          {result.target_resolution.molecular_formula ?? result.target_resolution.formula}
                        </span>
                      )}
                      {result.target_resolution?.confidence && result.routing !== "BLOCKED" && (
                        <span className={cn("text-[11px] px-1.5 py-0.5 rounded border font-mono",
                          result.target_resolution.confidence === "HIGH" ? "bg-emerald-500/8 text-emerald-400 border-emerald-500/15" :
                          result.target_resolution.confidence === "MEDIUM" ? "bg-amber-500/8 text-amber-400 border-amber-500/15" :
                          "bg-red-500/8 text-red-400/80 border-red-500/15"
                        )}>{result.target_resolution.confidence} confidence</span>
                      )}
                    </div>
                    {(result.target_resolution?.synonyms?.length ?? 0) > 0 && (
                      <p className="text-[12px] text-muted-foreground/50">
                        Also known as: {result.target_resolution!.synonyms.slice(0, 3).join(", ")}
                      </p>
                    )}
                    {result.target_resolution?.ambiguity_note && (
                      <p className="text-[12px] text-amber-400/60 italic">{result.target_resolution.ambiguity_note}</p>
                    )}
                  </div>
                  </div>
                  <div className="text-right flex-shrink-0 space-y-1">
                    {result.routing !== "BLOCKED" && (() => {
                      const routes = result.routes ?? [];
                      const tierCounts = routes.reduce((acc: Record<number, number>, r) => {
                        const t = r.tier?.tier;
                        if (t) acc[t] = (acc[t] ?? 0) + 1;
                        return acc;
                      }, {} as Record<number, number>);
                      const tier4Count = tierCounts[4] ?? 0;
                      return (
                        <div className="flex flex-col items-end gap-1">
                          <div className="text-[12px] text-muted-foreground/40 font-mono">{routes.length} route{routes.length !== 1 ? "s" : ""}</div>
                          {Object.keys(tierCounts).length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap justify-end">
                              {([1, 2, 3, 4] as const).map(t => tierCounts[t] ? (
                                <span key={t} className={cn(
                                  "text-[10px] font-mono font-bold px-1 py-px rounded border",
                                  t === 1 ? "text-emerald-600 border-emerald-500/30 bg-emerald-500/8" :
                                  t === 2 ? "text-sky-600 border-sky-500/30 bg-sky-500/8" :
                                  t === 3 ? "text-violet-600 border-violet-500/30 bg-violet-500/8" :
                                  "text-orange-600 border-orange-500/30 bg-orange-500/8"
                                )}>
                                  T{t}:{tierCounts[t]}
                                </span>
                              ) : null)}
                            </div>
                          )}
                          {tier4Count > 0 && (
                            <div className="flex items-center gap-1 text-[10px] font-mono text-orange-600/70">
                              <ShieldAlert className="w-2.5 h-2.5" />
                              {tier4Count} speculative
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    {result.engine_info?.python_service_available && (
                      <div className="text-[11px] font-mono text-amber-500/60 bg-amber-500/8 px-1.5 py-0.5 rounded border border-amber-500/15 whitespace-nowrap">
                        {result.engine_info.python_routes_found} RDKit
                      </div>
                    )}
                  </div>
                </div>
                {result.engine_info?.target_smiles && (
                  <div className="mt-1.5 flex items-center gap-2 text-[12px] text-muted-foreground/40 font-mono">
                    <span className="text-muted-foreground/25">SMILES:</span>
                    <span className="select-all">{result.engine_info.target_smiles}</span>
                  </div>
                )}
              </div>

              {/* ── BLOCKED state ───────────────────────────────────────────────── */}
              {result.routing === "BLOCKED" && (
                <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
                  <div className="w-14 h-14 rounded-xl bg-red-500/8 border border-red-500/20 flex items-center justify-center">
                    <Lock className="w-6 h-6 text-red-400/60" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-center gap-2">
                      <span className="text-[11px] font-mono uppercase tracking-widest text-red-400/80 bg-red-500/10 border border-red-500/20 px-2 py-0.5 rounded">Access Restricted</span>
                    </div>
                    <p className="text-sm font-medium text-foreground/80">This target is restricted and requires authorized research access.</p>
                    <p className="text-xs text-muted-foreground/50 max-w-sm leading-relaxed">
                      {result.message ?? "Synthesis route generation is blocked for this compound in public mode."}
                    </p>
                  </div>
                  {result.restricted_research && (
                    <div className="px-4 py-3 bg-muted/15 border border-border/30 rounded-lg text-[12px] text-muted-foreground/50 font-mono max-w-sm">
                      {result.restricted_research.note}
                    </div>
                  )}
                  {result.access_control?.audit_logging && (
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground/35">
                      <Shield className="w-2.5 h-2.5" />
                      This access attempt has been logged.
                    </div>
                  )}
                </div>
              )}

              {/* ── AUTHORIZED_RESEARCH_MODE confirmation dialog ────────────────── */}
              {result.routing === "AUTHORIZED_RESEARCH_MODE" && !restrictedConfirmed && (
                <div className="arm-banner space-y-4">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 arm-icon mt-0.5" />
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="arm-banner-title">Authorized Research Mode</p>
                        <span className="arm-chip">Restricted</span>
                      </div>
                      <p className="arm-body">
                        {result.ui_status?.warning_message ?? "Authorized research mode enabled. Access is logged and controlled."}
                      </p>
                    </div>
                  </div>
                  <div className="arm-audit-box space-y-1">
                    <p className="arm-section-title">Audit Notice</p>
                    <p className="arm-body">
                      Your institution ({armInstitution}), user role, target compound, and timestamp have been logged to the audit trail. Route viewing will also be logged.
                    </p>
                  </div>
                  <p className="arm-body">
                    Routes for restricted compounds in authorized research mode contain limited procedural detail — no step-by-step synthesis instructions are provided.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setRestrictedConfirmed(true)}
                      className="arm-button-primary"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      I understand — View Restricted Research Data
                    </button>
                    <button
                      onClick={() => { setResult(null); }}
                      className="px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Show ARM active banner once confirmed */}
              {result.routing === "AUTHORIZED_RESEARCH_MODE" && restrictedConfirmed && (
                <div className="arm-banner flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 arm-icon mt-0.5" />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="arm-banner-title" style={{fontSize: '15px'}}>Authorized Research Mode</p>
                      <span className="arm-chip">Access Logged</span>
                    </div>
                    <p className="arm-body">Route detail is limited. Step-by-step synthesis procedures are not provided for restricted compounds.</p>
                    {((result as any).restricted_research?.policy_notes ?? []).length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {((result as any).restricted_research.policy_notes as string[]).map((note, ni) => (
                          <li key={ni} className="flex items-start gap-2 arm-meta">
                            <span className="arm-icon mt-0.5">—</span><span>{note}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {/* Warning banner (non-blocked, non-ARM states only) */}
              {result.routing !== "BLOCKED" && result.routing !== "AUTHORIZED_RESEARCH_MODE" && result.ui_status?.show_warning && result.ui_status.warning_level !== "none" && result.ui_status.warning_message && (
                <WarningBanner
                  level={result.ui_status.warning_level as "info" | "warning" | "critical"}
                  message={result.ui_status.warning_message}
                />
              )}

              {/* Human review — only show when routing is explicitly HUMAN_REVIEW_NEEDED, never for authorized access */}
              {result.routing !== "AUTHORIZED_RESEARCH_MODE" && result.human_review?.needed && result.human_review.reason && (
                <WarningBanner level="critical" message={result.human_review.reason} />
              )}

              {/* Ranking basis */}
              {result.routing !== "BLOCKED" && result.ranking_basis?.explanation && (
                <div className="flex items-start gap-2 px-3 py-2 bg-muted/15 border border-border/30 rounded-lg text-[12px] text-muted-foreground/55">
                  <Info className="w-3 h-3 text-primary/30 flex-shrink-0 mt-0.5" />
                  {result.ranking_basis.explanation}
                </div>
              )}

              {/* Routes — hidden when BLOCKED or ARM unconfirmed */}
              {result.routing !== "BLOCKED" && (result.routing !== "AUTHORIZED_RESEARCH_MODE" || restrictedConfirmed) ? (
                <div className="space-y-2.5">
                  {(result.routes ?? []).map((route, i) => (
                    <RouteCard
                      key={route.route_id}
                      route={route}
                      rank={i}
                      mode={mode}
                      resolvedTarget={resolvedName}
                      onImportToLab={handleImportToLab}
                      sopPermission={result.access_control?.permissions?.sop ?? true}
                      exportPermission={result.access_control?.permissions?.export ?? true}
                      retroId={(result as any)._id ?? null}
                    />
                  ))}
                </div>
              ) : null}
            </motion.div>
          )}
        </main>
      </div>

      {/* Print-only footer — repeats on every page via fixed positioning */}
      <style>{`
        @media print {
          .retro-print-footer {
            display: flex !important;
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            align-items: center;
            justify-content: space-between;
            padding: 5px 24px;
            border-top: 1px solid #d1d5db;
            font-size: 10.5px;
            color: #6b7280;
            background: white;
          }
          .retro-print-footer .page-num::after {
            content: "Page " counter(page);
          }
        }
        @media screen {
          .retro-print-footer { display: none; }
        }
      `}</style>
      <div className="retro-print-footer">
        <span>{labName} — Retrosynthesis{resolvedQuery ? ` · ${resolvedQuery}` : ""}</span>
        <span className="page-num" />
      </div>

      <GuideChat pageContext={{ currentPage: "/retro" }} />

      {showReportPreview && result && (
        <RetroReportPreviewModal
          result={result}
          resolvedQuery={resolvedQuery}
          onClose={() => setShowReportPreview(false)}
        />
      )}
    </div>
  );
}
