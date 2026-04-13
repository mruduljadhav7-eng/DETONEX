/**
 * Reaction history — backed by Postgres via Drizzle ORM.
 */
import { db } from "@workspace/db";
import { reactionsTable } from "@workspace/db/schema";
import { desc, eq } from "drizzle-orm";
import type { ReactionOutput, ReactionInput } from "./reactionEngine";
import { CHEMICALS } from "../data/chemicals";
import { CATALYST_CHEMICALS } from "../data/chemicals.catalysts";
import { MATERIAL_CHEMICALS } from "../data/chemicals.materials";

const ALL_CHEMICALS = [...CHEMICALS, ...CATALYST_CHEMICALS, ...MATERIAL_CHEMICALS];

function resolveChemicalName(id: string): string {
  return ALL_CHEMICALS.find(c => c.id === id)?.name ?? id;
}

function pickHazardLevel(result: ReactionOutput): string {
  const structured = (result as any).structuredSafety;
  if (structured?.overall_hazard_level) return structured.overall_hazard_level;
  const warnings = result.safetyWarnings ?? [];
  if (warnings.some(w => /explosive|critical|extreme/i.test(w))) return "HIGH";
  if (warnings.length > 2) return "MEDIUM";
  if (warnings.length > 0) return "LOW";
  return "SAFE";
}

function buildTitle(input: ReactionInput, result: ReactionOutput): string {
  const reagentNames = input.chemicals
    .slice(0, 2)
    .map(c => resolveChemicalName(c.chemicalId))
    .join(" + ");
  const type = result.reactionType ?? "Reaction";
  return `${type}: ${reagentNames}`;
}

export async function addToHistory(result: ReactionOutput, input: ReactionInput): Promise<void> {
  try {
    await db.insert(reactionsTable).values({
      id: result.id,
      inputJson: input as any,
      resultJson: result as any,
      title: buildTitle(input, result),
      mainProduct: result.products?.[0] ?? null,
      yieldPercent: null,
      hazardLevel: pickHazardLevel(result),
      equation: result.equation ?? null,
      reactionType: result.reactionType ?? null,
      success: result.success,
    }).onConflictDoNothing();
  } catch (err) {
    console.error("[reactionHistory] DB write failed:", err);
  }
}

export async function getHistory(limit = 50): Promise<object[]> {
  try {
    return await db
      .select({
        id: reactionsTable.id,
        title: reactionsTable.title,
        mainProduct: reactionsTable.mainProduct,
        hazardLevel: reactionsTable.hazardLevel,
        equation: reactionsTable.equation,
        reactionType: reactionsTable.reactionType,
        success: reactionsTable.success,
        createdAt: reactionsTable.createdAt,
      })
      .from(reactionsTable)
      .orderBy(desc(reactionsTable.createdAt))
      .limit(limit);
  } catch (err) {
    console.error("[reactionHistory] DB read failed:", err);
    return [];
  }
}

export async function getReactionById(id: string): Promise<object | null> {
  try {
    const rows = await db.select().from(reactionsTable).where(eq(reactionsTable.id, id)).limit(1);
    return rows[0] ?? null;
  } catch (err) {
    console.error("[reactionHistory] DB read by id failed:", err);
    return null;
  }
}

export async function clearHistory(): Promise<void> {
  try {
    await db.delete(reactionsTable);
  } catch (err) {
    console.error("[reactionHistory] DB clear failed:", err);
  }
}
