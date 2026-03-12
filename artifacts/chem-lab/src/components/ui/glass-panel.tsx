import React from "react";
import { cn } from "@/lib/utils";

interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  variant?: "default" | "dark" | "glow";
}

export function GlassPanel({ children, className, variant = "default", ...props }: GlassPanelProps) {
  return (
    <div
      className={cn(
        "backdrop-blur-xl border rounded-2xl shadow-2xl transition-all duration-300",
        variant === "default" && "bg-glass border-glass-border",
        variant === "dark" && "bg-background/80 border-border shadow-black/50",
        variant === "glow" && "bg-glass border-primary/30 shadow-[0_0_30px_rgba(0,0,0,0.5),inset_0_0_20px_rgba(0,255,255,0.05)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
