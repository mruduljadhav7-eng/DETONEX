import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { History, X, Trash2, TestTube2 } from "lucide-react";
import { useGetReactionHistory, useClearReactionHistory } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

export function HistoryDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const { data: history, isLoading } = useGetReactionHistory();
  const clearHistory = useClearReactionHistory();
  const queryClient = useQueryClient();

  const handleClear = () => {
    if (confirm("Are you sure you want to purge all experiment logs?")) {
      clearHistory.mutate(undefined, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/api/reactions/history'] })
      });
    }
  };

  return (
    <>
      {/* Toggle Button */}
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-40 bg-secondary/80 backdrop-blur-md border border-white/10 text-foreground p-4 rounded-full shadow-xl hover:bg-secondary transition-all hover:scale-105 group"
      >
        <History className="w-6 h-6 group-hover:text-primary transition-colors" />
      </button>

      {/* Overlay & Drawer */}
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
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-[#0a0f18] border-l border-white/10 shadow-2xl z-50 flex flex-col"
            >
              <div className="p-6 border-b border-white/5 flex items-center justify-between bg-black/20">
                <h2 className="text-xl font-display text-white flex items-center gap-2">
                  <History className="text-muted-foreground w-5 h-5" />
                  Experiment Logs
                </h2>
                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors text-muted-foreground hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : history && history.length > 0 ? (
                  history.map((record) => (
                    <div key={record.id} className="bg-black/30 border border-white/5 rounded-xl p-4 space-y-3">
                      <div className="flex justify-between items-start">
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(record.timestamp), "MMM d, yyyy • HH:mm")}
                        </span>
                        <span className={record.success ? "text-primary text-xs font-bold" : "text-destructive text-xs font-bold"}>
                          {record.success ? "SUCCESS" : "FAILED"}
                        </span>
                      </div>
                      
                      <div>
                        <p className="text-sm font-medium text-foreground mb-1 line-clamp-2">"{record.hypothesis}"</p>
                        {record.equation && (
                          <p className="font-mono text-xs text-primary/80 bg-primary/5 p-2 rounded-md inline-block">
                            {record.equation}
                          </p>
                        )}
                      </div>
                      
                      <div className="pt-2 border-t border-white/5">
                        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                          {record.summary}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground space-y-4 opacity-50">
                    <TestTube2 className="w-12 h-12" />
                    <p>No recorded experiments.</p>
                  </div>
                )}
              </div>

              {history && history.length > 0 && (
                <div className="p-4 border-t border-white/5 bg-black/40">
                  <button 
                    onClick={handleClear}
                    disabled={clearHistory.isPending}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-lg border border-destructive/30 text-destructive hover:bg-destructive/10 transition-colors text-sm font-medium disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    {clearHistory.isPending ? "Purging..." : "Purge Logs"}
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
