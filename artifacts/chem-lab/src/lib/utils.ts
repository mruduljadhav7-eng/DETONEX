import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatHazard(level: string) {
  return level.charAt(0).toUpperCase() + level.slice(1);
}

export function getHazardColorClass(level: string) {
  switch (level.toLowerCase()) {
    case 'safe': return 'text-hazard-safe border-hazard-safe/30 bg-hazard-safe/10';
    case 'low': return 'text-hazard-low border-hazard-low/30 bg-hazard-low/10';
    case 'medium': return 'text-hazard-medium border-hazard-medium/30 bg-hazard-medium/10';
    case 'high': return 'text-hazard-high border-hazard-high/30 bg-hazard-high/10';
    case 'extreme': return 'text-hazard-extreme border-hazard-extreme/30 bg-hazard-extreme/10';
    default: return 'text-muted-foreground border-border bg-muted/50';
  }
}
