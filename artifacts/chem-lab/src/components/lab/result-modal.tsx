import { motion, AnimatePresence } from "framer-motion";
import { X, Activity, Flame, ShieldAlert, CheckCircle2, History } from "lucide-react";
import type { ReactionResult } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

interface ResultModalProps {
  result: ReactionResult | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ResultModal({ result, isOpen, onClose }: ResultModalProps) {
  if (!result) return null;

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
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-[#0a0f18] border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.5)] rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col pointer-events-auto"
            >
              <div className="p-6 border-b border-white/5 flex items-center justify-between bg-black/20">
                <h2 className="text-2xl font-display text-white flex items-center gap-3">
                  {result.success ? (
                    <CheckCircle2 className="text-primary w-6 h-6" />
                  ) : (
                    <ShieldAlert className="text-destructive w-6 h-6" />
                  )}
                  Synthesis Report
                </h2>
                <button 
                  onClick={onClose}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors text-muted-foreground hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-8 flex-1 custom-scrollbar">
                
                {/* Core Results Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium">Chemical Equation</p>
                    <div className="bg-black/40 p-4 rounded-xl border border-primary/20 font-mono text-lg text-primary text-center">
                      {result.equation || "No reaction occurred"}
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                      <p className="text-xs text-muted-foreground uppercase mb-1">Reaction Type</p>
                      <p className="font-medium text-foreground">{result.reactionType || "Unknown"}</p>
                    </div>
                    <div className={cn("bg-black/20 p-4 rounded-xl border border-white/5", result.isExothermic ? "border-orange-500/30" : "border-blue-500/30")}>
                      <p className="text-xs text-muted-foreground uppercase mb-1 flex items-center gap-1">
                        <Flame className={cn("w-3 h-3", result.isExothermic ? "text-orange-500" : "text-blue-500")} />
                        Enthalpy (ΔH)
                      </p>
                      <p className={cn("font-mono font-medium", result.isExothermic ? "text-orange-400" : "text-blue-400")}>
                        {result.enthalpyChange ? `${result.enthalpyChange} kJ/mol` : "N/A"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* AI Explanation */}
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-2">
                    <Activity className="w-4 h-4 text-accent" /> Analysis & Explanation
                  </p>
                  <div className="bg-accent/5 border border-accent/20 rounded-xl p-5 text-foreground leading-relaxed text-sm shadow-[inset_0_0_20px_rgba(0,0,0,0.5)]">
                    {result.explanation}
                  </div>
                </div>

                {/* Observations & Products */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium mb-3">Products</p>
                    <ul className="space-y-2">
                      {result.products.map((p, i) => (
                        <li key={i} className="bg-black/30 px-3 py-2 rounded-lg border border-white/5 text-sm font-mono text-primary/80">
                          {p}
                        </li>
                      ))}
                      {result.products.length === 0 && <li className="text-sm text-muted-foreground italic">None</li>}
                    </ul>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium mb-3">Observations</p>
                    <ul className="space-y-2 list-disc list-inside text-sm text-muted-foreground pl-2">
                      {result.observations.map((o, i) => (
                        <li key={i}>{o}</li>
                      ))}
                      {result.colorChange && <li>Color changed to: <span className="text-foreground">{result.colorChange}</span></li>}
                      {result.precipitate && <li>Precipitate formed</li>}
                      {result.gasEvolved && <li>Gas evolution observed</li>}
                    </ul>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium mb-3 flex items-center gap-2 text-destructive">
                      <ShieldAlert className="w-4 h-4" /> Safety Notes
                    </p>
                    <ul className="space-y-2">
                      {result.safetyWarnings && result.safetyWarnings.length > 0 ? (
                        result.safetyWarnings.map((w, i) => (
                          <li key={i} className="bg-destructive/10 text-destructive text-xs px-3 py-2 rounded-lg border border-destructive/20">
                            {w}
                          </li>
                        ))
                      ) : (
                        <li className="text-sm text-hazard-safe italic">Standard safety protocols apply.</li>
                      )}
                    </ul>
                  </div>
                </div>

              </div>
              
              <div className="p-6 border-t border-white/5 bg-black/40 flex justify-end gap-4">
                <button 
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-lg border border-white/10 text-white hover:bg-white/5 transition-colors font-medium text-sm"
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
