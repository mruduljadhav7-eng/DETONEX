import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Activity, Flame, ShieldAlert, CheckCircle2, FlaskConical,
  Sparkles, Microscope, ChevronDown, ChevronUp, ExternalLink,
  Scale, Clock, BookOpen, FileText,
  MessageSquare, Send, Bot, UserCheck, Loader2, Zap,
} from "lucide-react";
import { OptimiseModal } from "@/components/lab/optimise-modal";
import type { ReactionResult } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { CharGraph } from "@/components/lab/char-graph";
import { peakToString } from "@/lib/charGraphs";

// ── Types ─────────────────────────────────────────────────────────────────────

interface CharacterizationResult {
  technique: string;
  abbr: string;
  expectedResults: string;
  keyPeaksOrValues: any[];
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
  const r = sr.result;
  const stepYields: ProductYield[] = (r as any).yields ?? [];
  const stepCharResults: CharacterizationResult[] = (r as any).characterizationResults ?? [];
  const stepRefs: ReactionReference[] = (r as any).reactionReferences ?? [];

  return (
    <div className="border border-white/8 rounded-xl overflow-hidden">
      {/* Collapse header */}
      <button
        className="w-full flex items-center gap-3 p-3 text-left bg-black/20 hover:bg-black/30 transition-colors"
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
        <div className="border-t border-white/5 bg-black/10 p-4 space-y-5">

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
            <p className="text-[10px] font-mono text-primary/70 bg-black/30 rounded px-2.5 py-2">{r.equation}</p>
          )}
          <div className="flex flex-wrap gap-2 text-[10px]">
            {r.reactionType && (
              <span className="px-2 py-1 bg-black/30 border border-white/8 rounded text-muted-foreground">{r.reactionType}</span>
            )}
            {r.enthalpyChange != null && (
              <span className={cn("px-2 py-1 rounded border",
                r.isExothermic ? "bg-orange-500/10 border-orange-500/20 text-orange-300" : "bg-blue-500/10 border-blue-500/20 text-blue-300"
              )}>ΔH = {r.enthalpyChange} kJ/mol</span>
            )}
            {r.colorChange && r.colorChange !== "No color change" && r.colorChange !== "No colour change" && (
              <span className="px-2 py-1 bg-yellow-500/10 border border-yellow-500/20 text-yellow-300 rounded">🎨 {r.colorChange}</span>
            )}
            {r.precipitate && <span className="px-2 py-1 bg-slate-500/10 border border-slate-500/20 text-slate-300 rounded">❄️ Precipitate</span>}
            {r.gasEvolved && <span className="px-2 py-1 bg-green-500/10 border border-green-500/20 text-green-300 rounded">💨 Gas evolved</span>}
          </div>

          {/* Characterization results */}
          {stepCharResults.length > 0 && (
            <div className="space-y-3">
              <p className="text-[10px] text-muted-foreground/60 uppercase tracking-wider flex items-center gap-1">
                <Microscope className="w-3 h-3 text-violet-400" /> Characterization
              </p>
              <div className="space-y-3">
                {stepCharResults.map((cr, ci) => {
                  const safePeaks = (cr.keyPeaksOrValues ?? []).map(peakToString).filter(Boolean);
                  return (
                    <div key={ci} className="bg-violet-950/30 border border-violet-500/20 rounded-xl p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="px-1.5 py-0.5 bg-violet-500/20 text-violet-300 text-[10px] font-bold rounded font-mono border border-violet-500/30">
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
                            <span key={j} className="px-1.5 py-0.5 bg-black/40 border border-violet-500/15 text-violet-200 text-[9px] rounded font-mono">
                              {val}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="bg-black/40 rounded-lg p-2 border border-violet-500/10">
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
                <BookOpen className="w-3 h-3 text-amber-400" /> Literature Support
              </p>
              <div className="space-y-1.5">
                {stepRefs.map((ref, ri) => {
                  const href = ref.url?.startsWith("http") ? ref.url : ref.doi ? `https://doi.org/${ref.doi}` : null;
                  return (
                    <div key={ri} className="flex items-start gap-2 bg-amber-950/20 border border-amber-500/15 rounded-lg p-2">
                      <FileText className="w-3 h-3 text-amber-400 flex-shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] text-amber-200 leading-snug">{ref.title}</p>
                        <p className="text-[9px] text-amber-400/60">{ref.authors} · {ref.journal} {ref.year ? `(${ref.year})` : ""}</p>
                      </div>
                      {href && (
                        <a href={href} target="_blank" rel="noopener noreferrer"
                          className="flex-shrink-0 p-1 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 transition-colors">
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className="bg-amber-950/20 border border-amber-500/20 rounded-xl p-4 flex gap-3"
    >
      <div className="flex-shrink-0 mt-0.5">
        <div className="w-7 h-7 rounded-full bg-amber-500/15 border border-amber-500/25 flex items-center justify-center">
          <FileText className="w-3.5 h-3.5 text-amber-400" />
        </div>
      </div>
      <div className="flex-1 min-w-0 space-y-1">
        <p className="text-sm font-medium text-amber-100 leading-snug">{r.title || "Untitled Reference"}</p>
        <p className="text-[11px] text-amber-400/70">
          {r.authors || "Authors"} · {r.journal || "Journal"}
          {r.year ? ` (${r.year})` : ""}
        </p>
        {r.doi && (
          <p className="text-[10px] text-muted-foreground/50 font-mono">DOI: {r.doi}</p>
        )}
      </div>
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-shrink-0 self-start p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 hover:text-amber-300 transition-colors border border-amber-500/20"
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

  return (
    <div className="border border-white/[0.06] rounded-xl overflow-hidden bg-white/[0.015]">
      {/* Collapsed header — always visible */}
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center gap-2.5 px-4 py-3 text-left hover:bg-white/[0.03] transition-colors group"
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
            : "text-muted-foreground/40 border-white/[0.06] group-hover:border-white/10 group-hover:text-muted-foreground/60"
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
            <div className="px-4 pb-4 space-y-3 border-t border-white/[0.06]">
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
                  className="w-full bg-black/30 border border-white/[0.08] rounded-lg px-3 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/30 resize-none focus:outline-none focus:border-primary/30 focus:ring-1 focus:ring-primary/10 transition-all pr-10"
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
                      ? "bg-amber-950/20 border-amber-500/20"
                      : "bg-primary/5 border-primary/15"
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    {isExpert
                      ? <UserCheck className="w-3 h-3 text-amber-400 flex-shrink-0" />
                      : <Bot className="w-3 h-3 text-primary flex-shrink-0" />}
                    <p className={cn("text-[10px] font-semibold uppercase tracking-wider",
                      isExpert ? "text-amber-400" : "text-primary/80")}>
                      {isExpert ? "Forwarded to MJ Labs Consultant" : "AI Response"}
                    </p>
                  </div>
                  {isExpert ? (
                    <p className="text-[11px] text-amber-200/70 leading-relaxed">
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

  if (!result) return null;

  const isMultiStep = stepResults.length > 1;
  const charResults: CharacterizationResult[] = (result as any).characterizationResults ?? [];
  const yields: ProductYield[] = (result as any).yields ?? [];
  const reactionRefs: ReactionReference[] = (result as any).reactionReferences ?? [];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50"
            onClick={onClose}
          />
          <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none p-4">
            <motion.div
              initial={{ scale: 0.93, opacity: 0, y: 24 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.93, opacity: 0, y: 24 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              className="bg-[#080d16] border border-white/10 shadow-[0_0_60px_rgba(0,0,0,0.7)] rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col pointer-events-auto"
            >
              {/* Header */}
              <div className="p-6 border-b border-white/5 flex items-center justify-between bg-gradient-to-r from-primary/5 to-violet-500/5">
                <h2 className="text-2xl font-display text-white flex items-center gap-3">
                  {result.success
                    ? <CheckCircle2 className="text-primary w-6 h-6" />
                    : <ShieldAlert className="text-destructive w-6 h-6" />}
                  Reaction Analysis Report
                </h2>
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors text-muted-foreground hover:text-white"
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

                {/* ── PRODUCTS ── */}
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
                    <div className="bg-black/30 border border-white/5 rounded-xl p-4 text-center text-sm text-muted-foreground italic">
                      No distinct products formed
                    </div>
                  )}

                  {result.byproducts && result.byproducts.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider self-center">Byproducts:</span>
                      {result.byproducts.map((bp, i) => (
                        <span key={i} className="px-2.5 py-1 text-xs bg-violet-500/10 border border-violet-500/20 text-violet-300 rounded-lg font-mono">
                          {typeof bp === "string" ? bp : String(bp)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* ── EQUATION & METRICS ── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Chemical Equation</p>
                    <div className="bg-black/50 p-4 rounded-xl border border-primary/20 font-mono text-base text-primary text-center leading-relaxed">
                      {result.equation || "No net reaction"}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-black/20 p-3.5 rounded-xl border border-white/5">
                      <p className="text-[10px] text-muted-foreground uppercase mb-1.5">Reaction Type</p>
                      <p className="font-medium text-sm text-foreground leading-tight">{result.reactionType || "Unknown"}</p>
                    </div>
                    <div className={cn(
                      "bg-black/20 p-3.5 rounded-xl border",
                      result.isExothermic ? "border-orange-500/30" : "border-blue-500/30"
                    )}>
                      <p className="text-[10px] text-muted-foreground uppercase mb-1.5 flex items-center gap-1">
                        <Flame className={cn("w-3 h-3", result.isExothermic ? "text-orange-500" : "text-blue-500")} />
                        ΔH
                      </p>
                      <p className={cn("font-mono font-semibold text-sm", result.isExothermic ? "text-orange-400" : "text-blue-400")}>
                        {result.enthalpyChange != null ? `${result.enthalpyChange} kJ/mol` : "N/A"}
                      </p>
                      <p className="text-[10px] text-muted-foreground/60 mt-0.5">{result.isExothermic ? "Exothermic" : "Endothermic"}</p>
                    </div>

                    <div className="col-span-2 flex gap-2 flex-wrap">
                      {result.colorChange && result.colorChange !== "No color change" && result.colorChange !== "No colour change" && (
                        <span className="flex-1 px-2 py-1.5 bg-yellow-500/10 border border-yellow-500/20 text-yellow-300 text-[10px] rounded-lg text-center">
                          🎨 {result.colorChange}
                        </span>
                      )}
                      {result.precipitate && (
                        <span className="px-2 py-1.5 bg-slate-500/10 border border-slate-500/20 text-slate-300 text-[10px] rounded-lg">
                          ❄️ Precipitate
                        </span>
                      )}
                      {result.gasEvolved && (
                        <span className="px-2 py-1.5 bg-green-500/10 border border-green-500/20 text-green-300 text-[10px] rounded-lg">
                          💨 Gas evolved
                        </span>
                      )}
                    </div>
                  </div>
                </div>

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

                        return (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.06 }}
                            className="bg-violet-950/30 border border-violet-500/20 rounded-xl p-4 shadow-[inset_0_0_20px_rgba(0,0,0,0.4)]"
                          >
                            <div className="flex items-center gap-2 mb-2">
                              <span className="px-2 py-0.5 bg-violet-500/20 text-violet-300 text-xs font-bold rounded font-mono border border-violet-500/30">
                                {cr.abbr}
                              </span>
                              <span className="text-xs text-muted-foreground">{cr.technique}</span>
                            </div>
                            <p className="text-sm text-foreground/90 leading-relaxed mb-3">
                              {typeof cr.expectedResults === "string" ? cr.expectedResults : String(cr.expectedResults ?? "")}
                            </p>
                            {safePeaks.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-4">
                                {safePeaks.map((val, j) => (
                                  <span key={j} className="px-2 py-1 bg-black/40 border border-violet-500/15 text-violet-200 text-[10px] rounded-lg font-mono">
                                    {val}
                                  </span>
                                ))}
                              </div>
                            )}
                            {/* Synthetic spectrum / morphology graph */}
                            <div className="bg-black/40 rounded-lg p-3 border border-violet-500/10">
                              <CharGraph abbr={cr.abbr} keyPeaks={safePeaks} />
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ── OBSERVATIONS ── */}
                {result.observations.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Observable Phenomena</p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {result.observations.map((o, i) => (
                        <li key={i} className="flex items-start gap-2 bg-black/20 border border-white/5 rounded-lg px-3 py-2.5 text-sm text-muted-foreground">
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
                  <div className="bg-accent/5 border border-accent/20 rounded-xl p-5 text-foreground leading-relaxed text-sm shadow-[inset_0_0_20px_rgba(0,0,0,0.5)] whitespace-pre-wrap">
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

                {/* ── SAFETY ── */}
                {result.safetyWarnings && result.safetyWarnings.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2 text-destructive">
                      <ShieldAlert className="w-4 h-4" /> Safety Warnings
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {result.safetyWarnings.map((w, i) => (
                        <div key={i} className="bg-destructive/10 text-destructive text-xs px-3 py-2.5 rounded-lg border border-destructive/20 flex items-start gap-2">
                          <span className="flex-shrink-0 mt-0.5">⚠️</span>
                          {typeof w === "string" ? w : String(w)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── FOLLOW-UP QUESTIONS ── */}
                <FollowUpSection result={result} />
              </div>

              <div className="p-5 border-t border-white/5 bg-black/40 flex items-center justify-between">
                <button
                  onClick={() => setOptimiseOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 transition-colors font-medium text-sm"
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
