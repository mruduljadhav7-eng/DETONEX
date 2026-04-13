/**
 * Seed script — migrates static TypeScript chemical arrays into Postgres.
 * Run with: pnpm --filter @workspace/api-server tsx src/scripts/seed.ts
 */
import { db } from "@workspace/db";
import { chemicalsTable } from "@workspace/db/schema";
import { CHEMICALS } from "../data/chemicals";
import { CATALYST_CHEMICALS } from "../data/chemicals.catalysts";
import { MATERIAL_CHEMICALS } from "../data/chemicals.materials";
import type { Chemical } from "../data/chemicals";

const VALID_CATEGORIES = new Set([
  "acid","base","salt","organic","metal","gas","solvent","oxidizer",
  "indicator","other","polymer","biopolymer","nanomaterial","mof",
  "zeolite","reagent","amino_acid","catalyst",
]);
const VALID_HAZARD = new Set(["safe","low","medium","high","extreme"]);
const VALID_STATE = new Set(["solid","liquid","gas","aqueous"]);

function sanitiseCategory(cat: string): any {
  return VALID_CATEGORIES.has(cat) ? cat : "other";
}
function sanitiseHazard(h: string): any {
  return VALID_HAZARD.has(h) ? h : "low";
}
function sanitiseState(s: string): any {
  return VALID_STATE.has(s) ? s : "solid";
}

function mapChemical(c: Chemical, type: "reagent" | "catalyst" | "material") {
  return {
    id: c.id,
    type,
    name: c.name,
    formula: c.formula,
    category: sanitiseCategory(c.category),
    state: sanitiseState(c.state),
    color: c.color ?? null,
    description: c.description ?? null,
    molarMass: c.molarMass ?? null,
    density: c.density ?? null,
    boilingPoint: c.boilingPoint ?? null,
    meltingPoint: c.meltingPoint ?? null,
    hazardLevel: sanitiseHazard(c.hazardLevel),
    iupacName: (c as any).iupacName ?? null,
    synonyms: (c as any).synonyms ?? [],
  };
}

async function seed() {
  console.log("🌱 Seeding chemicals database…");

  const reagents = CHEMICALS.map(c => mapChemical(c, "reagent"));
  const catalysts = CATALYST_CHEMICALS.map(c => mapChemical(c, "catalyst"));
  const materials = MATERIAL_CHEMICALS.map(c => mapChemical(c, "material"));

  const deduped = new Map<string, ReturnType<typeof mapChemical>>();
  for (const c of [...reagents, ...catalysts, ...materials]) {
    deduped.set(c.id, c);
  }

  const rows = [...deduped.values()];
  console.log(`  Inserting ${rows.length} chemicals…`);

  const BATCH = 100;
  for (let i = 0; i < rows.length; i += BATCH) {
    await db.insert(chemicalsTable)
      .values(rows.slice(i, i + BATCH) as any)
      .onConflictDoNothing();
    process.stdout.write(`  ${Math.min(i + BATCH, rows.length)}/${rows.length}\r`);
  }

  console.log(`\n✅ Seeded ${rows.length} chemicals.`);
  process.exit(0);
}

seed().catch(err => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
