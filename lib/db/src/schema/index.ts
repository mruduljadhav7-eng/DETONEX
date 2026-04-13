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
