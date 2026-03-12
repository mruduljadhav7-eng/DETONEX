import type { ReactionOutput } from "./reactionEngine";
import { CHEMICALS } from "../data/chemicals";

interface ReactionRecord {
  id: string;
  hypothesis: string;
  chemicals: string[];
  equation?: string;
  success: boolean;
  timestamp: string;
  summary: string;
}

const reactionHistory: ReactionRecord[] = [];

export function addToHistory(reaction: ReactionOutput, chemicalIds: string[]): void {
  const chemicalNames = chemicalIds
    .map((id) => CHEMICALS.find((c) => c.id === id)?.name || id)
    .filter(Boolean);

  const summary = reaction.products.length > 0
    ? `Produced: ${reaction.products.slice(0, 3).join(", ")}${reaction.products.length > 3 ? "..." : ""}`
    : reaction.observations[0] || "No significant reaction";

  reactionHistory.unshift({
    id: reaction.id,
    hypothesis: reaction.hypothesis,
    chemicals: chemicalNames,
    equation: reaction.equation,
    success: reaction.success,
    timestamp: reaction.timestamp,
    summary,
  });

  if (reactionHistory.length > 50) {
    reactionHistory.splice(50);
  }
}

export function getHistory(): ReactionRecord[] {
  return [...reactionHistory];
}

export function clearHistory(): void {
  reactionHistory.splice(0, reactionHistory.length);
}
