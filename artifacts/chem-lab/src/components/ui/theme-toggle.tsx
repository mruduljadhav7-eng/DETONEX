import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border transition-all duration-150",
        "border-border hover:border-primary/40 bg-transparent hover:bg-primary/8",
        "text-muted-foreground hover:text-primary",
        className
      )}
    >
      {theme === "dark" ? (
        <>
          <Sun className="w-3.5 h-3.5" />
          <span className="text-[11px] font-medium tracking-wide hidden sm:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5" />
          <span className="text-[11px] font-medium tracking-wide hidden sm:inline">Dark</span>
        </>
      )}
    </button>
  );
}
