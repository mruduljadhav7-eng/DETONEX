import React from "react";
import { useShell } from "./AppShell";

function useUtcClock() {
  const [time, setTime] = React.useState(() =>
    new Date().toISOString().replace("T", "  ").slice(0, 19) + " UTC"
  );
  React.useEffect(() => {
    const id = setInterval(() => {
      setTime(new Date().toISOString().replace("T", "  ").slice(0, 19) + " UTC");
    }, 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

function formatAutoSaveTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function StatusBar() {
  const { statusMessage, engineOnline, lastAutoSavedAt } = useShell();
  const clock = useUtcClock();

  const autoSaveTooltip = lastAutoSavedAt
    ? `Last auto-saved: ${formatAutoSaveTime(lastAutoSavedAt)}`
    : "Not yet auto-saved this session";

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[60] flex items-center justify-between px-3 print:hidden"
      style={{
        height: 22,
        background: "hsl(var(--shell-bg))",
        color: "hsl(var(--shell-fg))",
        fontSize: 11,
        fontFamily: "var(--font-mono)",
        borderTop: "1px solid hsl(var(--shell-bg) / 0.6)",
        letterSpacing: "0.01em",
      }}
    >
      {/* Left — page / mode */}
      <span
        className="truncate opacity-90 max-w-[40%] cursor-default"
        title={autoSaveTooltip}
      >
        {statusMessage || "MJ Labs Virtual Chemistry Lab"}
      </span>

      {/* Centre — app name */}
      <span className="absolute left-1/2 -translate-x-1/2 opacity-70 hidden sm:block">
        MJ Labs Virtual Chemistry Lab
      </span>

      {/* Right — engine health + clock */}
      <div className="flex items-center gap-3 flex-shrink-0">
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block rounded-full"
            style={{
              width: 7,
              height: 7,
              background: engineOnline ? "#4ade80" : "#f87171",
              boxShadow: engineOnline ? "0 0 5px #4ade8088" : "none",
            }}
          />
          <span className="opacity-80">
            {engineOnline ? "Engine ready" : "Engine offline"}
          </span>
        </span>
        <span className="opacity-70">{clock}</span>
      </div>
    </div>
  );
}
