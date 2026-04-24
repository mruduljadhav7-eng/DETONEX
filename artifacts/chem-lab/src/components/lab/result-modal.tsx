import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Activity, Flame, ShieldAlert, CheckCircle2, FlaskConical,
  Sparkles, Microscope, ChevronDown, ChevronUp, ExternalLink,
  Scale, Clock, BookOpen, FileText,
  MessageSquare, Send, Bot, UserCheck, Loader2, Zap,
  GitBranch, AlertOctagon, Beaker, Shield,
} from "lucide-react";
import { OptimiseModal } from "@/components/lab/optimise-modal";
import type { ReactionResult } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { CharGraph } from "@/components/lab/char-graph";
import { peakToString } from "@/lib/charGraphs";
import { useTheme } from "@/hooks/use-theme";

// ── Types ─────────────────────────────────────────────────────────────────────

interface CharacterizationResult {
  technique: string;
  abbr: string;
  char_trust_level?: "reference_backed" | "class_pattern" | "illustrative_only" | string;
  expectedResults: string;
  keyPeaksOrValues: any[];
  disclaimer_note?: string | null;
}

interface ProductYield {
  product: string;
  moles: number | null;
  grams: number | null;
  molarMass: number | null;
}

interface ReactionReference {
  title: string;
  authors: string;
  journal: string;
  year: number;
  doi: string;
  url: string;
  reference_valid?: boolean;
}

interface MechanismStep {
  description: string;
  type: string;
  step_index: number;
}

interface Mechanism {
  summary: string;
  key_steps: MechanismStep[];
}

interface SafetyIssue {
  description: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  mitigation: string;
}

interface StructuredSafety {
  overall_hazard_level: "SAFE" | "LOW" | "MEDIUM" | "HIGH";
  explosive_risk: "NONE" | "POSSIBLE" | "HIGH";
  issues: SafetyIssue[];
  ppe: string[];
  disposal: string;
}

interface ArmFlags {
  restricted_chemistry_detected: boolean;
  category: string[];
  note: string;
}

export interface StepResult {
  stepLabel: string;
  stepDuration: number;
  result: ReactionResult;
}

interface ResultModalProps {
  result: ReactionResult | null;
  stepResults?: StepResult[];
  isOpen: boolean;
  onClose: () => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDuration(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function fmtNum(n: number | null | undefined, dp = 4): string {
  if (n == null) return "—";
  return n < 0.001 ? n.toExponential(2) : n.toFixed(dp).replace(/\.?0+$/, "");
}

/**
 * Fuzzy match a product name to a yield entry.
 * Strategy: 1. Exact → 2. Case-insensitive → 3. Formula extraction → 4. Substring
 */
function findYield(yields: ProductYield[], productName: string): ProductYield | undefined {
  if (!yields || yields.length === 0) return undefined;
  const pName = productName.trim();
  const pLower = pName.toLowerCase();

  let found = yields.find(y => y.product === pName);
  if (found) return found;

  found = yields.find(y => y.product.toLowerCase() === pLower);
  if (found) return found;

  const formulaMatch = pName.match(/\(([^)]+)\)\s*$/);
  if (formulaMatch) {
    const formula = formulaMatch[1];
    found = yields.find(y => y.product.includes(formula));
    if (found) return found;
  }

  found = yields.find(y =>
    pLower.includes(y.product.toLowerCase().trim()) ||
    y.product.toLowerCase().trim().includes(pLower)
  );
  return found;
}

// ── Per-step full result ──────────────────────────────────────────────────────

function StepSummaryRow({ sr, index }: { sr: StepResult; index: number }) {
  const [open, setOpen] = useState(false);
  const { theme } = useTheme();
  const isDark = theme !== "light";
  const r = sr.result;
  const stepYields: ProductYield[] = (r as any).yields ?? [];
  const stepCharResults: CharacterizationResult[] = (r as any).characterizationResults ?? [];
  const stepRefs: ReactionReference[] = (r as any).reactionReferences ?? [];

  return (
    <div className="border border-border/40 rounded-xl overflow-hidden">
      {/* Collapse header */}
      <button
        className="w-full flex items-center gap-3 p-3 text-left bg-muted/20 hover:bg-muted/40 transition-colors"
        onClick={() => setOpen(v => !v)}
      >
        <div className={cn(
          "w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center flex-shrink-0",
          r.success ? "bg-primary/20 text-primary" : "bg-destructive/20 text-destructive"
        )}>
          {index + 1}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold truncate">{sr.stepLabel}</p>
          <p className="text-[10px] text-muted-foreground/60 flex items-center gap-1">
            <Clock className="w-2.5 h-2.5" /> {fmtDuration(sr.stepDuration)}
            {r.products.length > 0 && ` · ${r.products.length} product${r.products.length !== 1 ? "s" : ""}`}
            {stepCharResults.length > 0 && ` · ${stepCharResults.map(c => c.abbr).join(", ")}`}
          </p>
        </div>
        <span className="text-[10px] text-muted-foreground/60 font-mono">{r.reactionType ?? "—"}</span>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
      </button>

      {/* Expanded full detail */}
      {open && (
        <div className="border-t border-border/30 bg-muted/10 p-4 space-y-5">

          {/* Products */}
          {r.products.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wider flex items-center gap-1">
                <FlaskConical className="w-3 h-3 text-primary" /> Products
              </p>
              <div className="flex flex-wrap gap-1.5">
                {r.products.map((p, i) => {
                  const yld = findYield(stepYields, typeof p === "string" ? p : String(p));
                  const hasYield = yld && (yld.moles != null || yld.grams != null);
                  return (
                    <div key={i} className="bg-primary/10 border border-primary/20 rounded-lg px-2 py-1.5 flex flex-col gap-0.5">
                      <span className="text-[10px] font-mono text-primary">{typeof p === "string" ? p : String(p)}</span>
                      {hasYield && (
                        <span className="text-[9px] text-muted-foreground/60 font-mono">
                          {yld?.moles != null ? `${fmtNum(yld.moles, 3)} mol` : ""}
                          {yld?.grams != null ? ` · ${fmtNum(yld.grams, 2)} g` : ""}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Equation + metrics */}
          {r.equation && (
            <p className="text-[10px] font-mono text-primary/70 bg-muted/30 rounded px-2.5 py-2">{r.equation}</p>
          )}
          <div className="flex flex-wrap gap-2 text-[10px]">
            {r.reactionType && (
              <span className="px-2 py-1 bg-muted/30 border border-border/40 rounded text-muted-foreground">{r.reactionType}</span>
            )}
            {r.enthalpyChange != null && (
              <span className={cn("px-2 py-1 rounded border",
                r.isExothermic
                  ? cn("bg-orange-500/10 border-orange-500/20", isDark ? "text-orange-300" : "text-orange-700")
                  : cn("bg-blue-500/10 border-blue-500/20", isDark ? "text-blue-300" : "text-blue-700")
              )}>ΔH = {r.enthalpyChange} kJ/mol</span>
            )}
            {r.colorChange && r.colorChange !== "No color change" && r.colorChange !== "No colour change" && (
              <span className={cn("px-2 py-1 bg-yellow-500/10 border border-yellow-500/20 rounded", isDark ? "text-yellow-300" : "text-yellow-700")}>🎨 {r.colorChange}</span>
            )}
            {r.precipitate && <span className={cn("px-2 py-1 bg-slate-500/10 border border-slate-500/20 rounded", isDark ? "text-slate-300" : "text-slate-600")}>❄️ Precipitate</span>}
            {r.gasEvolved && <span className={cn("px-2 py-1 bg-green-500/10 border border-green-500/20 rounded", isDark ? "text-green-300" : "text-green-700")}>💨 Gas evolved</span>}
          </div>

          {/* Characterization results */}
          {stepCharResults.length > 0 && (
            <div className="space-y-3">
              <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wider flex items-center gap-1">
                <Microscope className={cn("w-3 h-3", isDark ? "text-violet-400" : "text-violet-600")} /> Characterization
              </p>
              <div className="space-y-3">
                {stepCharResults.map((cr, ci) => {
                  const safePeaks = (cr.keyPeaksOrValues ?? []).map(peakToString).filter(Boolean);
                  return (
                    <div key={ci} className={cn("border border-violet-500/20 rounded-xl p-3", isDark ? "bg-violet-950/30" : "bg-violet-50")}>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={cn("px-1.5 py-0.5 bg-violet-500/20 text-[10px] font-bold rounded font-mono border border-violet-500/30", isDark ? "text-violet-300" : "text-violet-700")}>
                          {cr.abbr}
                        </span>
                        <span className="text-[10px] text-muted-foreground">{cr.technique}</span>
                      </div>
                      <p className="text-[11px] text-foreground/80 leading-relaxed mb-2">
                        {typeof cr.expectedResults === "string" ? cr.expectedResults : String(cr.expectedResults ?? "")}
                      </p>
                      {safePeaks.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-3">
                          {safePeaks.map((val, j) => (
                            <span key={j} className={cn("px-1.5 py-0.5 border border-violet-500/20 text-[9px] rounded font-mono", isDark ? "bg-muted/40 text-violet-200" : "bg-violet-100 text-violet-700")}>
                              {val}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className={cn("rounded-lg p-2 border border-violet-500/10", isDark ? "bg-muted/40" : "bg-white/70")}>
                        <CharGraph abbr={cr.abbr} keyPeaks={safePeaks} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Observations */}
          {r.observations && r.observations.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wider">Observations</p>
              <ul className="space-y-1">
                {r.observations.map((o, i) => (
                  <li key={i} className="text-[11px] text-muted-foreground/70 flex items-start gap-1.5">
                    <span className="text-primary/40 flex-shrink-0">›</span>
                    {typeof o === "string" ? o : String(o)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Step-level literature references */}
          {stepRefs.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wider flex items-center gap-1">
                <BookOpen className={cn("w-3 h-3", isDark ? "text-amber-400" : "text-amber-600")} /> Literature Support
              </p>
              <div className="space-y-1.5">
                {stepRefs.map((ref, ri) => {
                  const href = ref.url?.startsWith("http") ? ref.url : ref.doi ? `https://doi.org/${ref.doi}` : null;
                  return (
                    <div key={ri} className={cn("flex items-start gap-2 border border-amber-500/20 rounded-lg p-2", isDark ? "bg-amber-950/20" : "bg-amber-50")}>
                      <FileText className={cn("w-3 h-3 flex-shrink-0 mt-0.5", isDark ? "text-amber-400" : "text-amber-600")} />
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-[10px] leading-snug", isDark ? "text-amber-200" : "text-amber-800")}>{ref.title}</p>
                        <p className={cn("text-[9px]", isDark ? "text-amber-400/60" : "text-amber-600/70")}>{ref.authors} · {ref.journal} {ref.year ? `(${ref.year})` : ""}</p>
                      </div>
                      {href && (
                        <a href={href} target="_blank" rel="noopener noreferrer"
                          className={cn("flex-shrink-0 p-1 rounded bg-amber-500/10 hover:bg-amber-500/20 transition-colors", isDark ? "text-amber-400" : "text-amber-600")}>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Safety warnings */}
          {r.safetyWarnings && r.safetyWarnings.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wider flex items-center gap-1 text-destructive/70">
                <ShieldAlert className="w-3 h-3" /> Safety
              </p>
              <div className="space-y-1">
                {r.safetyWarnings.map((w, i) => (
                  <div key={i} className="text-[10px] text-destructive/80 bg-destructive/8 border border-destructive/15 rounded px-2 py-1 flex items-start gap-1.5">
                    <span className="flex-shrink-0">⚠️</span>
                    {typeof w === "string" ? w : String(w)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Literature Reference Card ─────────────────────────────────────────────────

function ReferenceCard({ ref: r, index }: { ref: ReactionReference; index: number }) {
  const href = r.url?.startsWith("http") ? r.url
    : r.doi ? `https://doi.org/${r.doi}` : null;
  const { theme } = useTheme();
  const isDark = theme !== "light";
  // reference_valid is true/false/undefined; undefined = not yet validated (older result)
  const isInvalid = r.reference_valid === false;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className={cn(
        "border rounded-xl p-4 flex gap-3",
        isInvalid
          ? (isDark ? "border-red-500/20 bg-red-950/15 opacity-70" : "border-red-300/40 bg-red-50/60 opacity-70")
          : (isDark ? "border-amber-500/20 bg-amber-950/20" : "border-amber-500/20 bg-amber-50"),
      )}
    >
      <div className="flex-shrink-0 mt-0.5">
        <div className={cn(
          "w-7 h-7 rounded-full border flex items-center justify-center",
          isInvalid
            ? (isDark ? "bg-red-500/15 border-red-500/25" : "bg-red-100 border-red-300/50")
            : "bg-amber-500/15 border-amber-500/25"
        )}>
          <FileText className={cn("w-3.5 h-3.5", isInvalid ? (isDark ? "text-red-400" : "text-red-500") : (isDark ? "text-amber-400" : "text-amber-600"))} />
        </div>
      </div>
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-start gap-2">
          <p className={cn("text-sm font-medium leading-snug flex-1", isDark ? "text-amber-100" : "text-amber-900")}>{r.title || "Untitled Reference"}</p>
          {isInvalid && (
            <span className={cn("flex-shrink-0 text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border",
              isDark ? "text-red-400 border-red-500/30 bg-red-500/10" : "text-red-600 border-red-300 bg-red-50"
            )}>
              Unverified DOI
            </span>
          )}
          {r.reference_valid === true && (
            <span className={cn("flex-shrink-0 text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border",
              isDark ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10" : "text-emerald-700 border-emerald-300 bg-emerald-50"
            )}>
              ✓ DOI valid
            </span>
          )}
        </div>
        <p className={cn("text-[11px]", isDark ? "text-amber-400/70" : "text-amber-700/80")}>
          {r.authors || "Authors"} · {r.journal || "Journal"}
          {r.year ? ` (${r.year})` : ""}
        </p>
        {r.doi && (
          <p className={cn("text-[10px] font-mono", isInvalid ? "text-red-400/60 line-through decoration-dashed" : "text-muted-foreground/50")}>
            DOI: {r.doi}
          </p>
        )}
        {isInvalid && (
          <p className="text-[10px] text-muted-foreground/50 italic">DOI format could not be verified. Treat this reference with caution.</p>
        )}
      </div>
      {href && !isInvalid && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={cn("flex-shrink-0 self-start p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 transition-colors border border-amber-500/20", isDark ? "text-amber-400 hover:text-amber-300" : "text-amber-600 hover:text-amber-700")}
          title="Open paper"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
    </motion.div>
  );
}

// ── Follow-Up Question Section ────────────────────────────────────────────────

type FollowUpRouting = "AI_RESPONSE" | "NEEDS_EXPERT_REVIEW";

interface FollowUpResponse {
  routing: FollowUpRouting;
  message: string;
}

function FollowUpSection({ result }: { result: ReactionResult }) {
  const [expanded, setExpanded] = useState(false);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<FollowUpResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reactionContext = [
    `Reaction: ${result.equation ?? ""}`,
    `Type: ${result.reactionType ?? ""}`,
    `Success: ${result.success}`,
    result.explanation ? `Analysis: ${String(result.explanation).slice(0, 500)}` : "",
    result.safetyWarnings?.length
      ? `Safety: ${result.safetyWarnings.slice(0, 3).join("; ")}`
      : "",
  ].filter(Boolean).join("\n");

  async function handleSubmit() {
    if (!question.trim() || loading) return;
    setLoading(true);
    setResponse(null);
    setError(null);
    try {
      const res = await fetch("/api/reactions/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim(), reactionContext }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data: FollowUpResponse = await res.json();
      setResponse(data);
    } catch (e: any) {
      setError(e?.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const isExpert = response?.routing === "NEEDS_EXPERT_REVIEW";

  const { theme } = useTheme();
  const isDark = theme !== "light";

  return (
    <div className="border border-border/40 rounded-xl overflow-hidden">
      {/* Collapsed header — always visible */}
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center gap-2.5 px-4 py-3 text-left hover:bg-muted/20 transition-colors group"
      >
        <MessageSquare className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0 group-hover:text-primary/60 transition-colors" />
        <div className="flex-1 min-w-0">
          <span className="text-[11px] font-medium text-muted-foreground/70 group-hover:text-muted-foreground transition-colors">
            Have questions or facing issues with this reaction?
          </span>
          {!expanded && (
            <p className="text-[10px] text-muted-foreground/40 truncate mt-0.5">
              Ask follow-up questions — simple doubts answered by AI, complex ones forwarded to an MJ Labs consultant.
            </p>
          )}
        </div>
        <div className={cn(
          "flex items-center gap-1.5 flex-shrink-0 text-[10px] font-medium border rounded-md px-2 py-0.5 transition-all",
          expanded
            ? "text-primary/60 border-primary/20 bg-primary/5"
            : "text-muted-foreground/40 border-border/40 group-hover:border-border/60 group-hover:text-muted-foreground/60"
        )}>
          {expanded ? (
            <><ChevronUp className="w-3 h-3" /> Close</>
          ) : (
            <><ChevronDown className="w-3 h-3" /> Ask a question</>
          )}
        </div>
      </button>

      {/* Expanded body */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3 border-t border-border/30">
              <p className="text-[10px] text-muted-foreground/50 pt-3 leading-relaxed">
                Describe any doubts, troubleshooting issues, or real-life problems you're facing with this reaction.
                Our AI will respond first — complex or critical questions may be sent to an MJ Labs consultant for a detailed reply.
              </p>

              <div className="relative">
                <textarea
                  id="followup-question-input"
                  aria-label="Follow-up question input"
                  value={question}
                  onChange={e => setQuestion(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit();
                    }
                  }}
                  placeholder="e.g. Why is my yield lower than expected? Can I substitute this solvent? Is this safe at higher temperatures?"
                  rows={3}
                  className="w-full bg-input border border-border/50 rounded-lg px-3 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/40 resize-none focus:outline-none focus:border-primary/30 focus:ring-1 focus:ring-primary/10 transition-all pr-10"
                  disabled={loading}
                  autoFocus
                />
                <button
                  onClick={handleSubmit}
                  disabled={!question.trim() || loading}
                  className="absolute bottom-2.5 right-2.5 p-1.5 rounded-md bg-primary/15 border border-primary/20 text-primary/70 hover:bg-primary/25 hover:text-primary disabled:opacity-20 disabled:cursor-not-allowed transition-all"
                  title="Send (Ctrl+Enter)"
                >
                  {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                </button>
              </div>

              {error && (
                <p className="text-[10px] text-destructive/80">{error}</p>
              )}

              {response && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    "rounded-lg border p-3 space-y-2",
                    isExpert
                      ? cn("border-amber-500/20", isDark ? "bg-amber-950/20" : "bg-amber-50")
                      : "bg-primary/5 border-primary/15"
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    {isExpert
                      ? <UserCheck className={cn("w-3 h-3 flex-shrink-0", isDark ? "text-amber-400" : "text-amber-600")} />
                      : <Bot className="w-3 h-3 text-primary flex-shrink-0" />}
                    <p className={cn("text-[10px] font-semibold uppercase tracking-wider",
                      isExpert ? (isDark ? "text-amber-400" : "text-amber-700") : "text-primary/80")}>
                      {isExpert ? "Forwarded to MJ Labs Consultant" : "AI Response"}
                    </p>
                  </div>
                  {isExpert ? (
                    <p className={cn("text-[11px] leading-relaxed", isDark ? "text-amber-200/70" : "text-amber-800/80")}>
                      This looks complex, so we've forwarded it to an MJ Labs consultant for deep research. You'll receive a detailed human-written reply.
                    </p>
                  ) : (
                    <p className="text-xs text-foreground/80 leading-relaxed whitespace-pre-wrap">
                      {response.message}
                    </p>
                  )}
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Main Modal ────────────────────────────────────────────────────────────────

export function ResultModal({ result, stepResults = [], isOpen, onClose }: ResultModalProps) {
  const [optimiseOpen, setOptimiseOpen] = useState(false);
  const { theme } = useTheme();
  const isDark = theme !== "light";

  if (!result) return null;

  const isCompoundCharMode = (result.hypothesis ?? "").trimStart().startsWith("MODE:compound_characterization");
  const isMultiStep = stepResults.length > 1;
  const charResults: CharacterizationResult[] = (result as any).characterizationResults ?? [];
  const yields: ProductYield[] = (result as any).yields ?? [];
  const reactionRefs: ReactionReference[] = (result as any).reactionReferences ?? [];

  // Extract compound name from hypothesis for compound char mode
  const compoundNameMatch = isCompoundCharMode
    ? (result.hypothesis ?? "").match(/compound:\s*([^|]+)/)
    : null;
  const compoundDisplayName = compoundNameMatch ? compoundNameMatch[1].trim() : (result.products?.[0] ?? "Compound");

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
            onClick={onClose}
          />
          <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none p-4">
            <motion.div
              initial={{ scale: 0.93, opacity: 0, y: 24 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.93, opacity: 0, y: 24 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              className="bg-card border border-border shadow-[0_0_60px_rgba(0,0,0,0.35)] rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col pointer-events-auto"
            >
              {/* Header */}
              <div className={cn(
                "p-6 border-b border-border/40 flex items-center justify-between",
                isCompoundCharMode
                  ? "bg-gradient-to-r from-violet-500/5 to-primary/5"
                  : "bg-gradient-to-r from-primary/5 to-violet-500/5"
              )}>
                <h2 className="text-2xl font-display text-foreground flex items-center gap-3">
                  {isCompoundCharMode
                    ? <Microscope className="text-violet-400 w-6 h-6" />
                    : result.success
                      ? <CheckCircle2 className="text-primary w-6 h-6" />
                      : <ShieldAlert className="text-destructive w-6 h-6" />}
                  {isCompoundCharMode
                    ? `Compound Characterization: ${compoundDisplayName}`
                    : "Reaction Analysis Report"}
                </h2>
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-muted/50 rounded-full transition-colors text-muted-foreground hover:text-foreground"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-7 flex-1 custom-scrollbar">

                {/* ── MULTI-STEP SUMMARY ── */}
                {isMultiStep && (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2">
                      <Clock className="w-4 h-4 text-primary" />
                      Step-by-Step Summary ({stepResults.length} steps)
                    </p>
                    <div className="space-y-2">
                      {stepResults.map((sr, i) => (
                        <StepSummaryRow key={i} sr={sr} index={i} />
                      ))}
                    </div>
                    <p className="text-[10px] text-muted-foreground/40 italic">
                      Final analysis below is based on the last step.
                    </p>
                  </div>
                )}

                {/* ── COMPOUND IDENTITY CARD (compound char mode only) ── */}
                {isCompoundCharMode && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-violet-500/8 border border-violet-500/25 rounded-xl p-4 flex items-start gap-4"
                  >
                    <Beaker className="w-8 h-8 text-violet-400 flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] text-violet-400/70 uppercase tracking-widest mb-1 font-mono">Sample Compound</p>
                      <p className="text-lg font-semibold text-foreground leading-tight">{compoundDisplayName}</p>
                      {result.equation && result.equation !== compoundDisplayName && (
                        <p className="text-sm font-mono text-muted-foreground mt-0.5">{result.equation}</p>
                      )}
                      {result.observations && result.observations.length > 0 && (
                        <p className="text-xs text-muted-foreground/70 mt-2 leading-relaxed">{result.observations[0]}</p>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* ── PRODUCTS (reaction mode only) ── */}
                {!isCompoundCharMode && (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    Products
                  </p>
                  {result.products.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {result.products.map((p, i) => {
                        const yld = findYield(yields, p);
                        const hasYield = yld && (yld.moles != null || yld.grams != null);
                        const productName = typeof p === "string" ? p : String(p);

                        return (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: i * 0.07 }}
                            className="bg-primary/10 border border-primary/30 rounded-xl p-3 shadow-[0_0_12px_rgba(0,200,255,0.08)] flex flex-col gap-2"
                          >
                            <div className="text-center">
                              <FlaskConical className="w-5 h-5 text-primary mx-auto mb-1.5 opacity-80" />
                              <p className="text-sm font-mono text-primary font-semibold leading-tight">{productName}</p>
                            </div>

                            {hasYield && (
                              <div className="border-t border-primary/10 pt-2">
                                <p className="text-[9px] text-muted-foreground/60 uppercase tracking-wider mb-1 flex items-center gap-1">
                                  <Scale className="w-2.5 h-2.5" /> Expected Yield
                                </p>
                                <p className="text-[10px] text-primary/80 font-mono">
                                  {yld?.moles != null && <span>{fmtNum(yld.moles, 3)} mol</span>}
                                  {yld?.grams != null && yld?.moles != null && <span className="text-muted-foreground"> · </span>}
                                  {yld?.grams != null && <span>{fmtNum(yld.grams, 2)} g</span>}
                                </p>
                              </div>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="bg-muted/30 border border-border/40 rounded-xl p-4 text-center text-sm text-muted-foreground italic">
                      No distinct products formed
                    </div>
                  )}

                  {result.byproducts && result.byproducts.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider self-center">Byproducts:</span>
                      {result.byproducts.map((bp, i) => (
                        <span key={i} className={cn("px-2.5 py-1 text-xs bg-violet-500/10 border border-violet-500/20 rounded-lg font-mono", isDark ? "text-violet-300" : "text-violet-700")}>
                          {typeof bp === "string" ? bp : String(bp)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                )}

                {/* ── EQUATION & METRICS (reaction mode only) ── */}
                {!isCompoundCharMode && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Chemical Equation</p>
                    <div className="bg-muted/40 p-4 rounded-xl border border-primary/20 font-mono text-base text-primary text-center leading-relaxed">
                      {result.equation || "No net reaction"}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-muted/20 p-3.5 rounded-xl border border-border/30">
                      <p className="text-[10px] text-muted-foreground uppercase mb-1.5">Reaction Type</p>
                      <p className="font-medium text-sm text-foreground leading-tight">{result.reactionType || "Unknown"}</p>
                    </div>
                    <div className={cn(
                      "bg-muted/20 p-3.5 rounded-xl border",
                      result.isExothermic ? "border-orange-500/30" : "border-blue-500/30"
                    )}>
                      <p className="text-[10px] text-muted-foreground uppercase mb-1.5 flex items-center gap-1">
                        <Flame className={cn("w-3 h-3", result.isExothermic ? "text-orange-500" : "text-blue-500")} />
                        ΔH
                      </p>
                      <p className={cn("font-mono font-semibold text-sm", result.isExothermic ? (isDark ? "text-orange-400" : "text-orange-600") : (isDark ? "text-blue-400" : "text-blue-600"))}>
                        {result.enthalpyChange != null ? `${result.enthalpyChange} kJ/mol` : "N/A"}
                      </p>
                      <p className="text-[10px] text-muted-foreground/60 mt-0.5">{result.isExothermic ? "Exothermic" : "Endothermic"}</p>
                    </div>

                    <div className="col-span-2 flex gap-2 flex-wrap">
                      {result.colorChange && result.colorChange !== "No color change" && result.colorChange !== "No colour change" && (
                        <span className={cn("flex-1 px-2 py-1.5 bg-yellow-500/10 border border-yellow-500/20 text-[10px] rounded-lg text-center", isDark ? "text-yellow-300" : "text-yellow-700")}>
                          🎨 {result.colorChange}
                        </span>
                      )}
                      {result.precipitate && (
                        <span className={cn("px-2 py-1.5 bg-slate-500/10 border border-slate-500/20 text-[10px] rounded-lg", isDark ? "text-slate-300" : "text-slate-600")}>
                          ❄️ Precipitate
                        </span>
                      )}
                      {result.gasEvolved && (
                        <span className={cn("px-2 py-1.5 bg-green-500/10 border border-green-500/20 text-[10px] rounded-lg", isDark ? "text-green-300" : "text-green-700")}>
                          💨 Gas evolved
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                )}

                {/* ── CHARACTERIZATION RESULTS (with graphs) ── */}
                {charResults.length > 0 && (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2">
                      <Microscope className="w-4 h-4 text-violet-400" />
                      Characterization Results
                    </p>
                    <div className="space-y-4">
                      {charResults.map((cr, i) => {
                        // Ensure keyPeaksOrValues items are always strings
                        const safePeaks: string[] = (cr.keyPeaksOrValues ?? []).map(peakToString).filter(Boolean);

                        const trustLevel = cr.char_trust_level ?? "illustrative_only";
                        const trustBadge = trustLevel === "reference_backed"
                          ? { label: "✓ Reference data", cls: isDark ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10" : "text-emerald-700 border-emerald-300 bg-emerald-50" }
                          : trustLevel === "class_pattern"
                          ? { label: "~ Class estimate", cls: isDark ? "text-amber-400 border-amber-500/30 bg-amber-500/10" : "text-amber-700 border-amber-300 bg-amber-50" }
                          : { label: "Illustrative", cls: isDark ? "text-slate-400 border-slate-500/30 bg-slate-500/10" : "text-slate-600 border-slate-300 bg-slate-100" };

                        return (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.06 }}
                            className={cn("border border-violet-500/20 rounded-xl p-4", isDark ? "bg-violet-950/30" : "bg-violet-50")}
                          >
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                              <span className={cn("px-2 py-0.5 bg-violet-500/20 text-xs font-bold rounded font-mono border border-violet-500/30", isDark ? "text-violet-300" : "text-violet-700")}>
                                {cr.abbr}
                              </span>
                              <span className="text-xs text-muted-foreground flex-1">{cr.technique}</span>
                              <span className={cn("text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border", trustBadge.cls)}>
                                {trustBadge.label}
                              </span>
                            </div>
                            <p className="text-sm text-foreground/90 leading-relaxed mb-3">
                              {typeof cr.expectedResults === "string" ? cr.expectedResults : String(cr.expectedResults ?? "")}
                            </p>
                            {safePeaks.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-4">
                                {safePeaks.map((val, j) => (
                                  <span key={j} className={cn("px-2 py-1 border border-violet-500/20 text-[10px] rounded-lg font-mono", isDark ? "bg-muted/40 text-violet-200" : "bg-violet-100 text-violet-700")}>
                                    {val}
                                  </span>
                                ))}
                              </div>
                            )}
                            {/* Illustrative disclaimer */}
                            {trustLevel === "illustrative_only" && (
                              <p className={cn("text-[10px] italic mb-3 leading-relaxed border-l-2 pl-2",
                                isDark ? "text-slate-400 border-slate-500/30" : "text-slate-500 border-slate-300"
                              )}>
                                {cr.disclaimer_note
                                  ? String(cr.disclaimer_note)
                                  : "These peaks are illustrative simulations based on the molecular structure. They are not derived from verified reference data and should not be used for direct compound identification."}
                              </p>
                            )}
                            {/* Synthetic spectrum / morphology graph */}
                            <div className={cn("rounded-lg p-3 border border-violet-500/10", isDark ? "bg-muted/40" : "bg-white/70")}>
                              <CharGraph abbr={cr.abbr} keyPeaks={safePeaks} />
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ── ARM FLAGS WARNING ── */}
                {(() => {
                  const arm = (result as any).arm_flags as ArmFlags | undefined;
                  if (!arm?.restricted_chemistry_detected) return null;
                  return (
                    <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 space-y-1.5">
                      <p className={cn("text-xs font-semibold flex items-center gap-2", isDark ? "text-red-400" : "text-red-700")}>
                        <AlertOctagon className="w-3.5 h-3.5 flex-shrink-0" />
                        Restricted Chemistry Detected
                        {arm.category.length > 0 && (
                          <span className="ml-auto font-mono text-[10px] bg-red-500/20 border border-red-500/30 rounded px-1.5 py-0.5">
                            {arm.category.join(", ")}
                          </span>
                        )}
                      </p>
                      {arm.note && (
                        <p className={cn("text-[11px] leading-relaxed", isDark ? "text-red-300/80" : "text-red-800/80")}>{arm.note}</p>
                      )}
                    </div>
                  );
                })()}

                {/* ── PLAIN LANGUAGE SUMMARY ── */}
                {(() => {
                  const summary = (result as any).plain_language_explanation as string | undefined;
                  if (!summary) return null;
                  return (
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2">
                        <Beaker className="w-4 h-4 text-primary/70" /> Quick Summary
                      </p>
                      <div className={cn(
                        "rounded-xl border p-4 text-[13px] leading-relaxed",
                        isDark ? "bg-primary/5 border-primary/20 text-foreground/90" : "bg-primary/5 border-primary/20 text-foreground/85"
                      )}>
                        {summary}
                      </div>
                    </div>
                  );
                })()}

                {/* ── OBSERVATIONS ── */}
                {result.observations.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Observable Phenomena</p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {result.observations.map((o, i) => (
                        <li key={i} className="flex items-start gap-2 bg-muted/20 border border-border/30 rounded-lg px-3 py-2.5 text-sm text-muted-foreground">
                          <span className="text-primary/50 mt-0.5 flex-shrink-0">›</span>
                          {typeof o === "string" ? o : String(o)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* ── AI EXPLANATION ── */}
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2">
                    <Activity className="w-4 h-4 text-accent" /> Scientific Analysis
                  </p>
                  <div className="bg-accent/5 border border-accent/20 rounded-xl p-5 text-foreground leading-relaxed text-sm whitespace-pre-wrap">
                    {typeof result.explanation === "string" ? result.explanation : String(result.explanation ?? "")}
                  </div>
                </div>

                {/* ── LITERATURE PROOF (Research Paper References) ── */}
                {reactionRefs.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-amber-400" />
                      <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium">
                        Literature Proof
                      </p>
                      <span className="ml-auto text-[10px] text-amber-500/60 border border-amber-500/20 rounded px-1.5 py-0.5">
                        {reactionRefs.length} paper{reactionRefs.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground/50 -mt-2">
                      Published research papers that support these reaction products and mechanisms.
                    </p>
                    <div className="space-y-2">
                      {reactionRefs.map((ref, i) => (
                        <ReferenceCard key={i} ref={ref} index={i} />
                      ))}
                    </div>
                  </div>
                )}

                {/* ── REACTION MECHANISM (reaction mode only) ── */}
                {!isCompoundCharMode && (() => {
                  const mech = (result as any).mechanism as Mechanism | undefined;
                  if (!mech?.summary) return null;
                  return (
                    <div className="space-y-3">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2">
                        <GitBranch className="w-4 h-4 text-violet-400" /> Reaction Mechanism
                      </p>
                      <div className={cn(
                        "rounded-xl border p-4 text-[13px] leading-relaxed text-foreground/85 mb-2",
                        isDark ? "bg-violet-500/5 border-violet-500/20" : "bg-violet-50 border-violet-200"
                      )}>
                        {mech.summary}
                      </div>
                      {mech.key_steps && mech.key_steps.length > 0 && (
                        <div className="space-y-2">
                          {mech.key_steps.map((step, i) => (
                            <div key={i} className={cn(
                              "flex gap-3 items-start rounded-lg border px-3 py-2.5",
                              isDark ? "bg-muted/10 border-border/30" : "bg-muted/20 border-border/40"
                            )}>
                              <span className={cn(
                                "flex-shrink-0 text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center mt-0.5",
                                isDark ? "bg-violet-500/20 text-violet-400" : "bg-violet-100 text-violet-700"
                              )}>
                                {step.step_index}
                              </span>
                              <div className="flex-1 min-w-0">
                                <p className="text-[12px] text-foreground/85 leading-snug">{step.description}</p>
                                <span className={cn(
                                  "text-[10px] font-mono mt-1 inline-block",
                                  isDark ? "text-violet-400/60" : "text-violet-600/70"
                                )}>
                                  {step.type.replace(/_/g, " ")}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* ── SAFETY ── */}
                {(() => {
                  const structured = (result as any).structuredSafety as StructuredSafety | undefined;
                  const legacyWarnings = result.safetyWarnings ?? [];

                  if (structured) {
                    const hazardColour: Record<string, string> = {
                      SAFE: isDark ? "text-emerald-400" : "text-emerald-700",
                      LOW: isDark ? "text-amber-400" : "text-amber-700",
                      MEDIUM: isDark ? "text-orange-400" : "text-orange-700",
                      HIGH: isDark ? "text-red-400" : "text-red-700",
                    };
                    const hazardBg: Record<string, string> = {
                      SAFE: isDark ? "bg-emerald-500/8 border-emerald-500/30" : "bg-emerald-50 border-emerald-200",
                      LOW: isDark ? "bg-amber-500/8 border-amber-500/30" : "bg-amber-50 border-amber-200",
                      MEDIUM: isDark ? "bg-orange-500/8 border-orange-500/30" : "bg-orange-50 border-orange-200",
                      HIGH: isDark ? "bg-red-500/8 border-red-500/30" : "bg-red-50 border-red-200",
                    };
                    const level = structured.overall_hazard_level ?? "LOW";
                    const expRisk = structured.explosive_risk ?? "NONE";

                    return (
                      <div className="space-y-3">
                        <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2">
                          <Shield className="w-4 h-4 text-destructive" /> Safety Assessment
                        </p>

                        {/* Header badges */}
                        <div className="flex flex-wrap gap-2">
                          <span className={cn("text-[11px] font-semibold px-2.5 py-1 rounded-full border", hazardColour[level], hazardBg[level])}>
                            {level} HAZARD
                          </span>
                          {expRisk !== "NONE" && (
                            <span className={cn("text-[11px] font-semibold px-2.5 py-1 rounded-full border", isDark ? "text-red-400 bg-red-500/10 border-red-500/30" : "text-red-700 bg-red-50 border-red-200")}>
                              EXPLOSIVE RISK: {expRisk}
                            </span>
                          )}
                        </div>

                        {/* Issues list */}
                        {structured.issues.length > 0 && (
                          <div className="grid grid-cols-1 gap-2">
                            {structured.issues.map((issue, i) => {
                              const sevColour = issue.severity === "HIGH"
                                ? (isDark ? "border-red-500/30 bg-red-500/8" : "border-red-200 bg-red-50")
                                : issue.severity === "MEDIUM"
                                  ? (isDark ? "border-orange-500/30 bg-orange-500/8" : "border-orange-200 bg-orange-50")
                                  : (isDark ? "border-amber-500/30 bg-amber-500/8" : "border-amber-200 bg-amber-50");
                              const sevText = issue.severity === "HIGH"
                                ? (isDark ? "text-red-400" : "text-red-700")
                                : issue.severity === "MEDIUM"
                                  ? (isDark ? "text-orange-400" : "text-orange-700")
                                  : (isDark ? "text-amber-400" : "text-amber-700");
                              return (
                                <div key={i} className={cn("rounded-lg border p-3 space-y-1", sevColour)}>
                                  <p className={cn("text-[11px] font-semibold flex items-center gap-1.5", sevText)}>
                                    <ShieldAlert className="w-3 h-3" /> {issue.severity} — {issue.description}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground/75 italic">{issue.mitigation}</p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* PPE */}
                        {structured.ppe.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            <span className="text-[10px] text-muted-foreground/60 self-center">PPE required:</span>
                            {structured.ppe.map((p, i) => (
                              <span key={i} className={cn(
                                "text-[11px] font-medium px-2 py-0.5 rounded border",
                                isDark ? "bg-muted/20 border-border/30 text-foreground/80" : "bg-muted/30 border-border/50 text-foreground/80"
                              )}>
                                {p}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Disposal */}
                        {structured.disposal && (
                          <div className={cn("rounded-lg border p-3 text-[11px] leading-relaxed", isDark ? "bg-muted/10 border-border/30 text-muted-foreground/75" : "bg-muted/20 border-border/40 text-muted-foreground/80")}>
                            <span className="font-semibold text-foreground/70 block mb-1">Disposal &amp; Waste Handling</span>
                            {structured.disposal}
                          </div>
                        )}
                      </div>
                    );
                  }

                  if (legacyWarnings.length === 0) return null;
                  return (
                    <div className="space-y-3">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2 text-destructive">
                        <ShieldAlert className="w-4 h-4" /> Safety Warnings
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {legacyWarnings.map((w, i) => (
                          <div key={i} className="bg-destructive/10 text-destructive text-xs px-3 py-2.5 rounded-lg border border-destructive/20 flex items-start gap-2">
                            <span className="flex-shrink-0 mt-0.5">⚠️</span>
                            {typeof w === "string" ? w : String(w)}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* ── FOLLOW-UP QUESTIONS ── */}
                <FollowUpSection result={result} />
              </div>

              <div className="p-5 border-t border-border/40 bg-muted/20 flex items-center justify-between">
                <button
                  onClick={() => setOptimiseOpen(true)}
                  className={cn("flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 transition-colors font-medium text-sm", isDark ? "text-amber-400" : "text-amber-700")}
                >
                  <Zap className="w-3.5 h-3.5" />
                  Optimise Reaction
                </button>
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-lg bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 transition-colors font-medium text-sm"
                >
                  Close & Continue
                </button>
              </div>
            </motion.div>
          </div>
        </>
      )}
      <OptimiseModal
        result={result}
        isOpen={optimiseOpen}
        onClose={() => setOptimiseOpen(false)}
      />
    </AnimatePresence>
  );
}
