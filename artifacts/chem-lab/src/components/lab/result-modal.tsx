import { motion, AnimatePresence } from "framer-motion";
import { X, Activity, Flame, ShieldAlert, CheckCircle2, FlaskConical, Sparkles, Microscope } from "lucide-react";
import type { ReactionResult } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

interface CharacterizationResult {
  technique: string;
  abbr: string;
  expectedResults: string;
  keyPeaksOrValues: string[];
}

interface ResultModalProps {
  result: ReactionResult | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ResultModal({ result, isOpen, onClose }: ResultModalProps) {
  if (!result) return null;

  const charResults: CharacterizationResult[] = (result as any).characterizationResults ?? [];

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
                  {result.success ? (
                    <CheckCircle2 className="text-primary w-6 h-6" />
                  ) : (
                    <ShieldAlert className="text-destructive w-6 h-6" />
                  )}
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

                {/* ── POSSIBLE PRODUCTS (hero section) ── */}
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    Possible Products
                  </p>
                  {result.products.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {result.products.map((p, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: i * 0.07 }}
                          className="bg-primary/10 border border-primary/30 rounded-xl p-3 text-center shadow-[0_0_12px_rgba(0,200,255,0.08)]"
                        >
                          <FlaskConical className="w-5 h-5 text-primary mx-auto mb-1.5 opacity-80" />
                          <p className="text-sm font-mono text-primary font-semibold leading-tight">{p}</p>
                        </motion.div>
                      ))}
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
                          {bp}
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

                    <div className="col-span-2 flex gap-2">
                      {result.colorChange && result.colorChange !== "No color change" && (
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

                {/* ── CHARACTERIZATION RESULTS ── */}
                {charResults.length > 0 && (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2">
                      <Microscope className="w-4 h-4 text-violet-400" />
                      Characterization Results
                    </p>
                    <div className="space-y-3">
                      {charResults.map((cr, i) => (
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
                          <p className="text-sm text-foreground/90 leading-relaxed mb-3">{cr.expectedResults}</p>
                          {cr.keyPeaksOrValues && cr.keyPeaksOrValues.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {cr.keyPeaksOrValues.map((val, j) => (
                                <span key={j} className="px-2 py-1 bg-black/40 border border-violet-500/15 text-violet-200 text-[10px] rounded-lg font-mono">
                                  {val}
                                </span>
                              ))}
                            </div>
                          )}
                        </motion.div>
                      ))}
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
                          {o}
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
                    {result.explanation}
                  </div>
                </div>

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
                          {w}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-5 border-t border-white/5 bg-black/40 flex justify-end">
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
    </AnimatePresence>
  );
}
