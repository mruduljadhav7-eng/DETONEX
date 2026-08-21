import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { History, X, Trash2, TestTube2, FlaskConical, CheckCircle2, XCircle } from "lucide-react";
import { useGetReactionHistory, useClearReactionHistory } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

function getField(record: any, ...keys: string[]): any {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key];
  }
  return undefined;
}

function hazardColor(level?: string) {
  if (!level) return "text-muted-foreground/50";
  const l = level.toUpperCase();
  if (l === "HIGH" || l === "EXTREME") return "text-red-500";
  if (l === "MEDIUM") return "text-amber-500";
  if (l === "LOW") return "text-emerald-500";
  return "text-muted-foreground/50";
}

export function HistoryDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const { data: history, isLoading } = useGetReactionHistory();
  const clearHistory = useClearReactionHistory();
  const queryClient = useQueryClient();

  const handleClear = () => {
    if (confirm("Are you sure you want to purge all experiment logs?")) {
      clearHistory.mutate(undefined, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/reactions/history"] }),
      });
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-40 bg-card/90 backdrop-blur-md border border-border/60 text-foreground p-3.5 rounded-full shadow-xl hover:bg-card transition-all hover:scale-105 group"
      >
        <History className="w-5 h-5 group-hover:text-primary transition-colors text-muted-foreground" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 220 }}
              className="fixed right-0 top-0 bottom-0 w-full max-w-sm bg-card border-l border-border/60 shadow-2xl z-50 flex flex-col"
            >
              <div className="px-5 py-4 border-b border-border/50 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <History className="w-4 h-4 text-primary/60" />
                  Experiment Logs
                </h2>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 hover:bg-muted/40 rounded-md transition-colors text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-3 px-4 space-y-2.5">
                {isLoading ? (
                  <div className="flex justify-center py-10">
                    <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : history && history.length > 0 ? (
                  (history as any[]).map((record) => {
                    const title = getField(record, "title", "hypothesis") ?? "Untitled Experiment";
                    const timestamp = getField(record, "createdAt", "timestamp");
                    const equation = getField(record, "equation");
                    const success = getField(record, "success") ?? false;
                    const mainProduct = getField(record, "mainProduct");
                    const reactionType = getField(record, "reactionType");
                    const hazardLevel = getField(record, "hazardLevel");
                    const summary = getField(record, "summary");

                    return (
                      <div
                        key={record.id}
                        className="bg-muted/20 border border-border/50 rounded-xl p-3.5 space-y-2.5 hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <span className="text-[12px] text-muted-foreground/60 font-mono">
                            {timestamp
                              ? format(new Date(timestamp), "MMM d, yyyy • HH:mm")
                              : "—"}
                          </span>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {hazardLevel && hazardLevel !== "SAFE" && (
                              <span className={cn("text-[11px] font-mono font-semibold uppercase", hazardColor(hazardLevel))}>
                                {hazardLevel}
                              </span>
                            )}
                            {success ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-red-500/70" />
                            )}
                          </div>
                        </div>

                        <div>
                          <p className="text-xs font-semibold text-foreground leading-snug line-clamp-2">{title}</p>
                          {reactionType && (
                            <span className="text-[12px] text-primary/60 font-mono font-medium">{reactionType}</span>
                          )}
                        </div>

                        {equation && (
                          <p className="font-mono text-[12px] text-primary/75 bg-primary/8 border border-primary/15 px-2 py-1 rounded-md leading-snug">
                            {equation}
                          </p>
                        )}

                        {(mainProduct || summary) && (
                          <div className="pt-1.5 border-t border-border/30">
                            <p className="text-[12px] text-muted-foreground/65 leading-relaxed line-clamp-2">
                              {mainProduct ? (
                                <>
                                  <span className="text-foreground/70 font-medium">Main product: </span>
                                  {mainProduct}
                                </>
                              ) : summary}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center h-48 text-muted-foreground/40 space-y-3">
                    <FlaskConical className="w-10 h-10" />
                    <p className="text-sm">No recorded experiments.</p>
                  </div>
                )}
              </div>

              {history && history.length > 0 && (
                <div className="p-4 border-t border-border/40">
                  <button
                    onClick={handleClear}
                    disabled={clearHistory.isPending}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-destructive/30 text-destructive hover:bg-destructive/10 transition-colors text-xs font-medium disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {clearHistory.isPending ? "Purging..." : "Purge All Logs"}
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
