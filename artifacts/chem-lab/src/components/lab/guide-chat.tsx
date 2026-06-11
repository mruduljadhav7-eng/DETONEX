import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import {
  MessageCircle, X, Send, Loader2, ChevronRight,
  BookOpen, AlertTriangle, ShieldOff, Lightbulb,
  ArrowRight, RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

interface UiAction {
  type: "navigate" | "open_modal" | "highlight" | "none";
  target: string | null;
}

interface GuideResponse {
  routing: "APP_GUIDE" | "NEEDS_EXPERT_REVIEW" | "SAFE_REFUSAL";
  intent: string;
  message: string;
  ui_action: UiAction;
  steps: string[];
  follow_up_suggestion: string;
}

interface Message {
  id: string;
  role: "user" | "guide";
  text?: string;
  response?: GuideResponse;
  loading?: boolean;
  error?: boolean;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const NAVIGATE_LABELS: Record<string, string> = {
  "/": "Go to Lab Workspace",
  "/retro": "Go to Retrosynthesis",
  "results_modal": "Open Results",
  "optimise_modal": "Open Optimise",
  "history_drawer": "Open History",
  "equipment_tab": "Switch to Equipment tab",
  "char_tab": "Switch to Char. tab",
  "timeline_tab": "Switch to Timeline tab",
  "vessel_tab": "Switch to Vessel tab",
};

function routingIcon(routing: GuideResponse["routing"]) {
  if (routing === "NEEDS_EXPERT_REVIEW") return <Lightbulb className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />;
  if (routing === "SAFE_REFUSAL") return <ShieldOff className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />;
  return <BookOpen className="w-3.5 h-3.5 text-primary flex-shrink-0" />;
}

function routingBadge(routing: GuideResponse["routing"]) {
  if (routing === "NEEDS_EXPERT_REVIEW") {
    return (
      <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border bg-amber-500/10 text-amber-600 border-amber-500/30 uppercase tracking-wide">
        Expert Review
      </span>
    );
  }
  if (routing === "SAFE_REFUSAL") {
    return (
      <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border bg-red-500/10 text-red-600 border-red-500/30 uppercase tracking-wide">
        Restricted Topic
      </span>
    );
  }
  return null;
}

// ── Suggested starters ────────────────────────────────────────────────────────

const SUGGESTED = [
  "How do I run a reaction?",
  "What is the Retrosynthesis page?",
  "How do I optimise conditions?",
  "What is ARM mode?",
  "How do I read the results?",
];

// ── Response bubble ───────────────────────────────────────────────────────────

function GuideBubble({
  response,
  onNavigate,
}: {
  response: GuideResponse;
  onNavigate: (target: string) => void;
}) {
  const navLabel = response.ui_action.target
    ? (NAVIGATE_LABELS[response.ui_action.target] ?? `Go to ${response.ui_action.target}`)
    : null;
  const showNav =
    (response.ui_action.type === "navigate" || response.ui_action.type === "open_modal") &&
    navLabel &&
    response.routing !== "SAFE_REFUSAL";

  return (
    <div className="space-y-2.5">
      {/* Routing badge */}
      <div className="flex items-center gap-1.5">
        {routingIcon(response.routing)}
        {routingBadge(response.routing)}
      </div>

      {/* Main message */}
      <p className="text-xs text-foreground/90 leading-relaxed">{response.message}</p>

      {/* Steps */}
      {response.steps && response.steps.length > 0 && (
        <ol className="space-y-1.5 mt-1">
          {response.steps.map((step, i) => (
            <li key={i} className="flex items-start gap-2 text-[13px] text-foreground/80 leading-relaxed">
              <span className="flex-shrink-0 w-4 h-4 rounded-full bg-primary/15 text-primary text-[11px] font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      )}

      {/* Navigate CTA */}
      {showNav && (
        <button
          onClick={() => response.ui_action.target && onNavigate(response.ui_action.target)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/12 border border-primary/30 rounded-md text-[12px] text-primary font-semibold hover:bg-primary/20 transition-colors mt-1"
        >
          <ArrowRight className="w-3 h-3" />
          {navLabel}
        </button>
      )}

      {/* Follow-up suggestion */}
      {response.follow_up_suggestion && (
        <div className="flex items-start gap-1.5 pt-2 border-t border-border/30">
          <ChevronRight className="w-3 h-3 text-primary/40 flex-shrink-0 mt-0.5" />
          <p className="text-[12px] text-muted-foreground/60 italic leading-relaxed">
            {response.follow_up_suggestion}
          </p>
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function GuideChat({ pageContext }: {
  pageContext?: { currentPage?: string; openModal?: string | null; activeTab?: string | null };
}) {
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const msgId = () => `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: Message = { id: msgId(), role: "user", text: trimmed };
    const loadingMsg: Message = { id: msgId(), role: "guide", loading: true };
    setMessages(prev => [...prev, userMsg, loadingMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, pageContext }),
      });

      if (!res.ok) throw new Error("Guide unavailable");
      const data: GuideResponse = await res.json();

      setMessages(prev =>
        prev.map(m => m.loading ? { ...m, loading: false, response: data } : m)
      );
    } catch {
      setMessages(prev =>
        prev.map(m =>
          m.loading
            ? { ...m, loading: false, error: true, text: "Sorry, I'm having trouble connecting right now. Please try again." }
            : m
        )
      );
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }

  function handleNavigate(target: string) {
    if (target === "/" || target === "/retro") {
      navigate(target);
      setOpen(false);
    }
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  }

  function reset() {
    setMessages([]);
    setInput("");
    setTimeout(() => inputRef.current?.focus(), 80);
  }

  const isEmpty = messages.length === 0;

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setOpen(v => !v)}
        aria-label="Open MJ Labs Guide"
        className={cn(
          "fixed bottom-6 left-6 z-40 w-11 h-11 rounded-full border shadow-xl flex items-center justify-center transition-all hover:scale-105",
          open
            ? "bg-primary text-primary-foreground border-primary/60"
            : "bg-card/95 backdrop-blur-md border-border/60 text-muted-foreground hover:text-primary hover:border-primary/40"
        )}
      >
        {open ? <X className="w-4.5 h-4.5" /> : <MessageCircle className="w-5 h-5" />}
      </button>

      {/* Panel */}
      <AnimatePresence>
        {open && (
          <>
            {/* Backdrop (mobile) */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/20 backdrop-blur-[1px] z-40 sm:hidden"
              onClick={() => setOpen(false)}
            />

            <motion.div
              initial={{ x: "-100%", opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: "-100%", opacity: 0 }}
              transition={{ type: "spring", damping: 28, stiffness: 240 }}
              className="fixed left-0 top-0 bottom-0 w-80 max-w-[90vw] bg-card border-r border-border/60 shadow-2xl z-50 flex flex-col"
            >
              {/* Header */}
              <div className="px-4 py-3.5 border-b border-border/50 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-primary/12 border border-primary/25 flex items-center justify-center">
                    <BookOpen className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-foreground">MJ Labs Guide</p>
                    <p className="text-[11px] text-muted-foreground/55 font-mono">In-app assistant</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {!isEmpty && (
                    <button
                      onClick={reset}
                      title="New conversation"
                      className="p-1.5 hover:bg-muted/40 rounded-md text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => setOpen(false)}
                    className="p-1.5 hover:bg-muted/40 rounded-md text-muted-foreground/50 hover:text-foreground transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Messages area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
                {/* Welcome + starters */}
                {isEmpty && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-3"
                  >
                    <div className="px-3.5 py-3 bg-primary/6 border border-primary/15 rounded-xl space-y-1.5">
                      <p className="text-xs font-semibold text-foreground">
                        Hi! I'm your MJ Labs guide.
                      </p>
                      <p className="text-[13px] text-muted-foreground/75 leading-relaxed">
                        Ask me anything about the app — how to run reactions, navigate pages, set up equipment, or use retrosynthesis.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted-foreground/50 px-0.5">
                        Try asking:
                      </p>
                      {SUGGESTED.map((s, i) => (
                        <button
                          key={i}
                          onClick={() => send(s)}
                          className="w-full text-left px-3 py-2 text-[13px] text-foreground/80 bg-muted/20 hover:bg-muted/40 border border-border/40 hover:border-border/70 rounded-lg transition-all flex items-center gap-2 group"
                        >
                          <ChevronRight className="w-3 h-3 text-primary/40 group-hover:text-primary/70 flex-shrink-0 transition-colors" />
                          {s}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Conversation */}
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    {msg.role === "user" ? (
                      <div className="flex justify-end">
                        <div className="max-w-[85%] px-3 py-2 bg-primary/12 border border-primary/20 rounded-xl rounded-tr-sm text-xs text-foreground/90 leading-relaxed">
                          {msg.text}
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-start">
                        <div className="max-w-[95%] px-3.5 py-3 bg-muted/25 border border-border/50 rounded-xl rounded-tl-sm">
                          {msg.loading ? (
                            <div className="flex items-center gap-2">
                              <Loader2 className="w-3.5 h-3.5 text-primary/60 animate-spin" />
                              <span className="text-[13px] text-muted-foreground/60 font-mono">Thinking…</span>
                            </div>
                          ) : msg.error ? (
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
                              <p className="text-[13px] text-muted-foreground/70">{msg.text}</p>
                            </div>
                          ) : msg.response ? (
                            <GuideBubble response={msg.response} onNavigate={handleNavigate} />
                          ) : null}
                        </div>
                      </div>
                    )}
                  </motion.div>
                ))}

                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <div className="p-3.5 border-t border-border/50 flex-shrink-0">
                <div className="flex items-center gap-2 bg-input border border-border/60 rounded-xl px-3 py-2 focus-within:border-primary/40 focus-within:ring-1 focus-within:ring-primary/15 transition-all">
                  <input
                    ref={inputRef}
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={handleKey}
                    placeholder="Ask about any feature…"
                    disabled={sending}
                    className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground/35 focus:outline-none disabled:opacity-50"
                  />
                  <button
                    onClick={() => send(input)}
                    disabled={!input.trim() || sending}
                    className="flex-shrink-0 w-6 h-6 rounded-md bg-primary/90 hover:bg-primary text-primary-foreground flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    {sending ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Send className="w-3 h-3" />
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground/35 font-mono text-center mt-2">
                  MJ Labs Guide · press Enter to send
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
