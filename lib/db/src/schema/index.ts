import {
  pgTable,
  text,
  real,
  boolean,
  timestamp,
  jsonb,
  integer,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ── Enums ─────────────────────────────────────────────────────────────────────

export const chemicalTypeEnum = pgEnum("chemical_type", [
  "reagent",
  "catalyst",
  "material",
]);

export const hazardLevelEnum = pgEnum("hazard_level", [
  "safe",
  "low",
  "medium",
  "high",
  "extreme",
]);

export const chemicalStateEnum = pgEnum("chemical_state", [
  "solid",
  "liquid",
  "gas",
  "aqueous",
]);

export const chemicalCategoryEnum = pgEnum("chemical_category", [
  "acid",
  "base",
  "salt",
  "organic",
  "metal",
  "gas",
  "solvent",
  "oxidizer",
  "indicator",
  "other",
  "polymer",
  "biopolymer",
  "nanomaterial",
  "mof",
  "zeolite",
  "reagent",
  "amino_acid",
  "catalyst",
]);

export const feedbackRatingEnum = pgEnum("feedback_rating", [
  "good",
  "acceptable",
  "unrealistic",
]);

// ── Chemicals (reagents + catalysts + materials in one table) ─────────────────

export const chemicalsTable = pgTable("chemicals", {
  id: text("id").primaryKey(),
  type: chemicalTypeEnum("type").notNull().default("reagent"),
  name: text("name").notNull(),
  formula: text("formula").notNull(),
  category: chemicalCategoryEnum("category").notNull().default("other"),
  state: chemicalStateEnum("state").notNull().default("solid"),
  color: text("color"),
  description: text("description"),
  molarMass: real("molar_mass"),
  density: real("density"),
  boilingPoint: real("boiling_point"),
  meltingPoint: real("melting_point"),
  hazardLevel: hazardLevelEnum("hazard_level").notNull().default("low"),
  iupacName: text("iupac_name"),
  synonyms: jsonb("synonyms").$type<string[]>().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertChemicalSchema = createInsertSchema(chemicalsTable).omit({
  createdAt: true,
});
export type InsertChemical = z.infer<typeof insertChemicalSchema>;
export type DbChemical = typeof chemicalsTable.$inferSelect;

// ── Reactions ─────────────────────────────────────────────────────────────────

export const reactionsTable = pgTable("reactions", {
  id: text("id").primaryKey(),
  inputJson: jsonb("input_json").notNull(),
  resultJson: jsonb("result_json").notNull(),
  title: text("title"),
  mainProduct: text("main_product"),
  yieldPercent: real("yield_percent"),
  hazardLevel: text("hazard_level"),
  equation: text("equation"),
  reactionType: text("reaction_type"),
  success: boolean("success").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertReactionSchema = createInsertSchema(reactionsTable).omit({
  createdAt: true,
});
export type InsertReaction = z.infer<typeof insertReactionSchema>;
export type DbReaction = typeof reactionsTable.$inferSelect;

// ── Retrosynthesis Routes ─────────────────────────────────────────────────────

export const retroRoutesTable = pgTable("retrosynthesis_routes", {
  id: text("id").primaryKey(),
  target: text("target").notNull(),
  routesJson: jsonb("routes_json").notNull(),
  recommendedRouteId: text("recommended_route_id"),
  targetFormula: text("target_formula"),
  routeCount: integer("route_count").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertRetroRouteSchema = createInsertSchema(retroRoutesTable).omit({
  createdAt: true,
});
export type InsertRetroRoute = z.infer<typeof insertRetroRouteSchema>;
export type DbRetroRoute = typeof retroRoutesTable.$inferSelect;

// ── ELN Records ───────────────────────────────────────────────────────────────

export const elnRecordsTable = pgTable("eln_records", {
  id: text("id").primaryKey(),
  reactionId: text("reaction_id"),
  title: text("title"),
  contentJson: jsonb("content_json").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertElnRecordSchema = createInsertSchema(elnRecordsTable).omit({
  createdAt: true,
});
export type InsertElnRecord = z.infer<typeof insertElnRecordSchema>;
export type DbElnRecord = typeof elnRecordsTable.$inferSelect;

// ── SOP Documents ─────────────────────────────────────────────────────────────

export const sopDocsTable = pgTable("sop_docs", {
  id: text("id").primaryKey(),
  routeId: text("route_id"),
  retroId: text("retro_id"),
  title: text("title"),
  contentJson: jsonb("content_json").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSopDocSchema = createInsertSchema(sopDocsTable).omit({
  createdAt: true,
});
export type InsertSopDoc = z.infer<typeof insertSopDocSchema>;
export type DbSopDoc = typeof sopDocsTable.$inferSelect;

// ── Retro Feedback ────────────────────────────────────────────────────────────

export const retroFeedbackTable = pgTable("retro_feedback", {
  id: text("id").primaryKey(),
  retroId: text("retro_id").notNull(),
  routeId: text("route_id").notNull(),
  rating: feedbackRatingEnum("rating").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertRetroFeedbackSchema = createInsertSchema(retroFeedbackTable).omit({
  createdAt: true,
});
export type InsertRetroFeedback = z.infer<typeof insertRetroFeedbackSchema>;
export type DbRetroFeedback = typeof retroFeedbackTable.$inferSelect;

// ── ARM Permissions ───────────────────────────────────────────────────────────

export const armPermissionsTable = pgTable("arm_permissions", {
  id: text("id").primaryKey(),
  institution: text("institution").notNull(),
  userRole: text("user_role"),
  permissionLevel: text("permission_level").notNull().default("standard"),
  allowedCategories: jsonb("allowed_categories").$type<string[]>().default([]),
  grantedAt: timestamp("granted_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at"),
});

export const insertArmPermissionSchema = createInsertSchema(armPermissionsTable).omit({
  grantedAt: true,
});
export type InsertArmPermission = z.infer<typeof insertArmPermissionSchema>;
export type DbArmPermission = typeof armPermissionsTable.$inferSelect;

// ── Reaction Precedents (unified USPTO / CRD / ORD database) ─────────────────
//
// Each row is one published/curated reaction with its conditions, yield, and
// provenance.  The Python chem-engine computes a Morgan fingerprint of the
// canonical product SMILES at insert time; that fingerprint is the primary
// handle for real-time similarity search at query time.
//
// Columns keep the ORD-inspired schema so rows from the three canonical
// sources can be loaded by the ETL script without schema changes.

export const reactionPrecedentsTable = pgTable("reaction_precedents", {
  id:               text("id").primaryKey(),
  source:           text("source").notNull(),         // 'ORD' | 'USPTO' | 'CRD' | 'curated'
  reactionType:     text("reaction_type"),            // 'esterification', 'amide_coupling', …
  reactionSmiles:   text("reaction_smiles"),          // full rxn SMILES  (reactants>>products)
  productSmiles:    text("product_smiles").notNull(), // canonical product SMILES
  reactantSmiles:   jsonb("reactant_smiles").$type<string[]>().default([]),
  reagentSmiles:    jsonb("reagent_smiles").$type<string[]>().default([]),
  solventSmiles:    jsonb("solvent_smiles").$type<string[]>().default([]),
  conditions:       jsonb("conditions").$type<{
    temperature_c?: [number, number] | number | null;
    time_min?:      [number, number] | number | null;
    atmosphere?:    string | null;
    catalyst?:      string | null;
    base?:          string | null;
    pressure_atm?:  number | null;
    scale?:         string | null;
    notes?:         string | null;
  }>().default({}),
  yieldPct:         real("yield_pct"),                // median / typical yield
  reference:        text("reference"),                // DOI, patent, ORD-id
  tier:             integer("tier").default(2),       // 1=exact-lit 2=template 3=analog 4=AI
  notes:            text("notes"),
  productFp:        text("product_fp"),               // hex-encoded 2048-bit Morgan fp (radius=2)
  createdAt:        timestamp("created_at").defaultNow().notNull(),
});

export const insertReactionPrecedentSchema = createInsertSchema(reactionPrecedentsTable).omit({
  createdAt: true,
});
export type InsertReactionPrecedent = z.infer<typeof insertReactionPrecedentSchema>;
export type DbReactionPrecedent    = typeof reactionPrecedentsTable.$inferSelect;
