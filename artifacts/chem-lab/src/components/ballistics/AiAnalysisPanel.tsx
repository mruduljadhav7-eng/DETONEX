import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bot,
  Loader2,
  AlertCircle,
  Send,
  Square,
  ChevronDown,
  ChevronUp,
  Wifi,
  WifiOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";

const API = import.meta.env.VITE_API_URL ?? "";

interface AiStatus {
  ollama: "running" | "unavailable";
  provider?: string;
  model: string;
  edition: string;
  model_loaded: boolean;
  available_models: string[];
  detail?: string | null;
}

type QueryType = "explain_results" | "safety_assessment" | "optimisation" | "custom";

interface Props {
  simulationResult?: Record<string, unknown>;
  className?: string;
  embedded?: boolean;
}

const QUERY_OPTIONS: { value: QueryType; label: string }[] = [
  { value: "explain_results",   label: "Explain results" },
  { value: "safety_assessment", label: "Safety & sensitivity assessment" },
  { value: "optimisation",      label: "Optimisation suggestions" },
  { value: "custom",            label: "Custom query" },
];

export function AiAnalysisPanel({ simulationResult, className, embedded = false }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [queryType, setQueryType] = useState<QueryType>("explain_results");
  const [customQuery, setCustomQuery] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [output, setOutput] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const outputRef = useRef<HTMLDivElement>(null);

  const { data: status, isLoading: statusLoading } = useQuery<AiStatus>({
    queryKey: ["ai-status"],
    queryFn: async () => {
      const res = await fetch(`${API}/api/ai/status`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch AI status");
      return res.json() as Promise<AiStatus>;
    },
    refetchInterval: 30_000,
    retry: false,
  });

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output]);

  const handleAnalyse = useCallback(async () => {
    if (streaming) {
      abortRef.current?.abort();
      return;
    }

    setOutput("");
    setError(null);
    setStreaming(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch(`${API}/api/ai/analyze`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query_type: queryType,
          query: queryType === "custom" ? customQuery : undefined,
          simulation_result: simulationResult,
        }),
        signal: ctrl.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error(`Server error: ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6)) as {
              type: string;
              content?: string;
              message?: string;
            };
            if (event.type === "token" && event.content) {
              setOutput((prev) => prev + event.content);
            } else if (event.type === "error") {
              setError(event.message ?? "Unknown error");
            }
          } catch {
            // skip malformed
          }
        }
      }
    } catch (err: unknown) {
      if ((err as Error).name === "AbortError") return;
      setError((err as Error).message ?? "Request failed");
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }, [streaming, queryType, customQuery, simulationResult]);

  const aiReady = status?.ollama === "running";
  const canRun = !statusLoading && aiReady && (queryType !== "custom" || customQuery.trim());

  const modelLabel = status?.model?.split(":")[0] ?? "AI";

  const panelContent = (
    <div className={cn("p-4 space-y-3", embedded && "flex flex-col flex-1 min-h-0")}>
      <div className="flex gap-2">
        <Select value={queryType} onValueChange={(v) => setQueryType(v as QueryType)}>
          <SelectTrigger className={cn(
            "flex-1 h-8 text-xs",
            embedded
              ? "bg-muted/20 border-border/50 text-foreground"
              : "bg-white/5 border-white/10 text-white/80"
          )}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className={embedded ? "" : "bg-[hsl(220,15%,13%)] border-white/10"}>
            {QUERY_OPTIONS.map((opt) => (
              <SelectItem
                key={opt.value}
                value={opt.value}
                className={cn(
                  "text-xs",
                  !embedded && "text-white/80 focus:bg-white/10"
                )}
              >
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          size="sm"
          className={cn(
            "h-8 px-3 text-xs font-medium",
            streaming
              ? "bg-red-600/80 hover:bg-red-600 text-white"
              : "bg-[hsl(213,57%,40%)] hover:bg-[hsl(213,57%,48%)] text-white"
          )}
          disabled={!streaming && !canRun}
          onClick={() => void handleAnalyse()}
        >
          {streaming ? (
            <>
              <Square className="w-3 h-3 mr-1.5 fill-current" />
              Stop
            </>
          ) : (
            <>
              <Send className="w-3 h-3 mr-1.5" />
              Analyse
            </>
          )}
        </Button>
      </div>

      {queryType === "custom" && (
        <Textarea
          placeholder="Ask anything about this formulation or results…"
          value={customQuery}
          onChange={(e) => setCustomQuery(e.target.value)}
          rows={2}
          className={cn(
            "text-xs resize-none",
            embedded
              ? "bg-muted/20 border-border/50 text-foreground placeholder:text-muted-foreground/50"
              : "bg-white/5 border-white/10 text-white/80 placeholder:text-white/30"
          )}
        />
      )}

      {(output || error || streaming) && (
        <div
          ref={outputRef}
          className={cn(
            "rounded-md border p-3 overflow-y-auto",
            embedded
              ? "bg-muted/15 border-border/30 flex-1 min-h-0"
              : "bg-black/30 border-white/10 max-h-72",
            !embedded && !output && streaming && "max-h-72"
          )}
        >
          {error ? (
            <div className={cn(
              "flex items-start gap-2 text-xs",
              embedded ? "text-destructive" : "text-red-400"
            )}>
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : (
            <pre className={cn(
              "text-xs whitespace-pre-wrap font-sans leading-relaxed",
              embedded ? "text-foreground/90" : "text-white/80"
            )}>
              {output}
              {streaming && (
                <span className="inline-block w-1.5 h-3.5 bg-[hsl(213,57%,68%)] ml-0.5 animate-pulse align-text-bottom" />
              )}
            </pre>
          )}
        </div>
      )}

      {!simulationResult && !streaming && !output && (
        <p className={cn(
          "text-xs text-center py-1",
          embedded ? "text-muted-foreground/60" : "text-white/30"
        )}>
          Run a simulation first to enable AI analysis of results.
        </p>
      )}
    </div>
  );

  if (embedded) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border/30 flex-shrink-0">
          <Bot className="w-4 h-4 text-[hsl(213,57%,55%)]" />
          <span className="text-sm font-medium text-foreground">DETONEX AI Analysis</span>
          {statusLoading ? (
            <Loader2 className="w-3 h-3 animate-spin text-muted-foreground/50" />
          ) : aiReady ? (
            <Badge
              variant="outline"
              className="text-[10px] px-1.5 py-0 border-emerald-600/40 text-emerald-600 dark:text-emerald-400"
              title={status?.provider === "cloud-fallback" ? status?.detail ?? "Using a cloud model — dev-only fallback" : undefined}
            >
              <Wifi className="w-2.5 h-2.5 mr-1" />
              {modelLabel}
              {status?.provider === "cloud-fallback" ? " (cloud)" : ""}
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="text-[10px] px-1.5 py-0 border-muted-foreground/30 text-muted-foreground/60"
              title={status?.detail ?? "Local AI Engine is not reachable"}
            >
              <WifiOff className="w-2.5 h-2.5 mr-1" />
              Local AI offline
            </Badge>
          )}
        </div>
        {panelContent}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-lg border border-white/10 bg-[hsl(220,15%,11%)] overflow-hidden",
        className
      )}
    >
      <button
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-white/5 transition-colors"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[hsl(213,57%,68%)]" />
          <span className="text-sm font-medium text-white/90">DETONEX AI Analysis</span>
          {statusLoading ? (
            <Loader2 className="w-3 h-3 animate-spin text-white/40" />
          ) : aiReady ? (
            <Badge
              variant="outline"
              className="text-[10px] px-1.5 py-0 border-emerald-700/50 text-emerald-400"
              title={status?.provider === "cloud-fallback" ? status?.detail ?? "Using a cloud model — dev-only fallback" : undefined}
            >
              <Wifi className="w-2.5 h-2.5 mr-1" />
              {modelLabel}
              {status?.provider === "cloud-fallback" ? " (cloud)" : ""}
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="text-[10px] px-1.5 py-0 border-amber-700/50 text-amber-400"
              title={status?.detail ?? "Local AI Engine is not reachable"}
            >
              <WifiOff className="w-2.5 h-2.5 mr-1" />
              Local AI offline
            </Badge>
          )}
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-white/40" />
        ) : (
          <ChevronDown className="w-4 h-4 text-white/40" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-white/10">
          {panelContent}
        </div>
      )}
    </div>
  );
}
