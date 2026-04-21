/**
 * IngestStatusBanner — floating progress banner shown while the 1.9M USPTO
 * reactions are being loaded + classified + indexed into the database.
 *
 * Multi-step pipeline:
 *   loading  →  classifying  →  building_search_tables  →  complete
 *
 * Polls GET /api/reactions/ingest/status every 10 s.
 * Auto-dismisses 12 s after "complete".
 * Shows a compact "ready" chip when idle with data already loaded.
 */
import { useEffect, useState, useCallback } from "react";
import { Database, CheckCircle, AlertCircle, X, Loader2, Tag, BarChart2, Zap } from "lucide-react";

interface ClassifyState {
  status:           "idle" | "running" | "done" | "error";
  rows_processed:   number;
  rows_classified:  number;
  error:            string | null;
  elapsed_min:      number | null;
}

interface BuildState {
  status:       "idle" | "running" | "done" | "error";
  step:         string | null;
  error:        string | null;
  elapsed_min:  number | null;
}

interface LoadStatus {
  status:        "idle" | "running" | "done" | "error";
  pipeline_step: "loading" | "classifying" | "building_search_tables" | "complete" | null;
  rows_loaded:   number;
  db_count:      number;
  chunks_done:   number;
  rate_per_sec:  number;
  eta_min:       number | null;
  elapsed_min:   number | null;
  error:         string | null;
  classify:      ClassifyState;
  build_search:  BuildState;
}

const TOTAL_REACTIONS = 1_939_253;

function pct(n: number) { return Math.min(100, Math.round((n / TOTAL_REACTIONS) * 100)); }
function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)     return `${Math.round(n / 1_000)}k`;
  return n.toString();
}

const STEP_META: Record<string, { label: string; icon: React.ReactNode }> = {
  loading:               { label: "Loading USPTO reactions…",    icon: <Database className="w-4 h-4 text-primary" /> },
  classifying:           { label: "Classifying reaction types…", icon: <Tag className="w-4 h-4 text-amber-400" /> },
  building_search_tables:{ label: "Building search indexes…",    icon: <BarChart2 className="w-4 h-4 text-violet-400" /> },
  complete:              { label: "Reaction database ready",     icon: <CheckCircle className="w-4 h-4 text-green-500" /> },
};

export function IngestStatusBanner() {
  const [data, setData]           = useState<LoadStatus | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [readyDismissed, setReadyDismissed] = useState(false);
  const [visible, setVisible]     = useState(false);

  const poll = useCallback(async () => {
    try {
      const res = await fetch("/api/reactions/ingest/status");
      const d   = (await res.json()) as LoadStatus;
      setData(d);

      const active = d.status === "running" || (d.pipeline_step && d.pipeline_step !== "complete");
      if (active) {
        setVisible(true);
        setDismissed(false);
      } else if (d.pipeline_step === "complete") {
        setVisible(true);
        setTimeout(() => setVisible(false), 12_000);
      }
    } catch {
      /* network transient — keep last state */
    }
  }, []);

  useEffect(() => {
    poll();
    const id = setInterval(poll, 10_000);
    return () => clearInterval(id);
  }, [poll]);

  if (!data) return null;

  const step      = data.pipeline_step ?? (data.status === "running" ? "loading" : null);
  const meta      = step ? STEP_META[step] : null;
  const isError   = data.status === "error";
  const isComplete = step === "complete";
  const isActive  = visible && !dismissed && data.status !== "idle";
  const isIdle    = data.status === "idle" && (data.db_count ?? 0) > 0;

  // ── Compact idle chip (shown when DB has data but no active job) ─────────────
  if (!isActive && isIdle && !readyDismissed) {
    return (
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full
                      border border-border/50 bg-card/90 backdrop-blur-sm shadow-lg
                      px-3 py-1.5 text-xs text-muted-foreground">
        <Zap className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
        <span>
          <span className="text-foreground font-medium">{fmt(data.db_count)}</span> reactions indexed
        </span>
        <button
          onClick={() => setReadyDismissed(true)}
          className="ml-1 text-muted-foreground/50 hover:text-foreground transition-colors"
          aria-label="Dismiss"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  }

  if (!isActive) return null;

  // Progress based on db_count (grows as new rows are inserted)
  const dbPct = pct(data.db_count ?? 0);

  return (
    <div className="fixed bottom-4 right-4 z-50 w-80 rounded-xl border border-border/60
                    bg-card/95 backdrop-blur-sm shadow-xl p-4 space-y-3">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          {isError   && <AlertCircle className="w-4 h-4 text-red-500" />}
          {!isError && !isComplete && <Loader2 className="w-4 h-4 text-primary animate-spin" />}
          {meta?.icon}
          <span>{isError ? "Ingestion error" : (meta?.label ?? "Loading…")}</span>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Pipeline step pills */}
      <div className="flex gap-1">
        {(["loading","classifying","building_search_tables","complete"] as const).map((s) => {
          const steps = ["loading","classifying","building_search_tables","complete"];
          const stepIdx = steps.indexOf(s);
          const curIdx  = steps.indexOf(step ?? "loading");
          const done    = curIdx > stepIdx;
          const active  = curIdx === stepIdx;
          return (
            <div
              key={s}
              className={`flex-1 h-1 rounded-full transition-colors duration-500 ${
                done   ? "bg-green-500" :
                active ? "bg-primary"  :
                         "bg-muted"
              }`}
            />
          );
        })}
      </div>

      {/* Loading phase */}
      {step === "loading" && (
        <>
          {/* Outer bar: total DB progress (db_count vs CSV total) */}
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-700"
                style={{ width: `${dbPct}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>
                <span className="text-foreground font-medium">{fmt(data.db_count ?? 0)}</span>
                {" "}unique reactions stored
              </span>
              <span>{dbPct}%</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="bg-muted/50 rounded-lg p-2 text-center">
              <div className="font-semibold text-foreground">{(data.rate_per_sec ?? 0).toLocaleString()}</div>
              <div className="text-muted-foreground">rows/sec</div>
            </div>
            <div className="bg-muted/50 rounded-lg p-2 text-center">
              <div className="font-semibold text-foreground">{data.eta_min != null ? `${data.eta_min}m` : "—"}</div>
              <div className="text-muted-foreground">ETA</div>
            </div>
            <div className="bg-muted/50 rounded-lg p-2 text-center">
              <div className="font-semibold text-foreground">{data.elapsed_min != null ? `${data.elapsed_min}m` : "—"}</div>
              <div className="text-muted-foreground">elapsed</div>
            </div>
          </div>
        </>
      )}

      {/* Classifying phase */}
      {step === "classifying" && data.classify && (
        <div className="space-y-1 text-xs text-muted-foreground">
          <div className="flex justify-between">
            <span>Rows processed</span>
            <span className="text-foreground font-medium">{data.classify.rows_processed.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span>Types assigned</span>
            <span className="text-foreground font-medium">{data.classify.rows_classified.toLocaleString()}</span>
          </div>
          {data.classify.elapsed_min != null && (
            <div className="flex justify-between">
              <span>Elapsed</span>
              <span>{data.classify.elapsed_min}m</span>
            </div>
          )}
        </div>
      )}

      {/* Build search tables phase */}
      {step === "building_search_tables" && data.build_search && (
        <div className="text-xs text-muted-foreground space-y-1">
          <div className="flex justify-between">
            <span>Current table</span>
            <span className="text-foreground font-medium font-mono text-[10px]">
              {data.build_search.step ?? "…"}
            </span>
          </div>
        </div>
      )}

      {/* Complete */}
      {isComplete && (
        <div className="text-center space-y-0.5 py-1">
          <div className="text-green-500 text-sm font-medium">
            {fmt(data.db_count ?? 0)} reactions indexed
          </div>
          <div className="text-muted-foreground text-xs">Precedent search upgraded</div>
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="text-red-400 text-xs break-all">{data.error}</div>
      )}

      <div className="text-xs text-muted-foreground text-center">
        TDC USPTO reaction dataset · Morgan FP search
      </div>
    </div>
  );
}
