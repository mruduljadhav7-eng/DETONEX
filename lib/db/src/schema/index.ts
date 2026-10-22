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
import type { z } from "zod/v4";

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

// ── Production Reaction Database (multi-layer ingestion architecture) ─────────
//
// raw_uspto_reactions    — raw reaction strings exactly as downloaded, no RDKit processing
// raw_ord_parquet_manifest — ORD file provenance (which files extracted, checksums)
// clean_reactions        — canonicalized, deduplicated records from any source
// reaction_components    — per-role explosion (reactant / product / agent / solvent)
// reaction_templates     — extracted SMARTS transformation hashes for retrosynthesis ranking
// reaction_condition_stats — per-(reaction_type, solvent/reagent) aggregated condition priors
// reaction_fingerprints  — Morgan FP + MinHash keys for fast similarity queries
//
// The existing `reaction_precedents` table (88 curated rows) continues to serve as
// the curated fallback.  Production queries merge both tables.

export const rawUsptoReactionsTable = pgTable("raw_uspto_reactions", {
  id:              text("id").primaryKey(),                 // sha256 of raw reaction_smiles
  sourceName:      text("source_name").notNull(),           // 'tdc_uspto' | 'cxsmiles_file' | …
  sourceRecordId:  text("source_record_id"),               // original row index / patent id
  reactionSmiles:  text("reaction_smiles").notNull(),
  rawJson:         jsonb("raw_json"),                       // original row from parquet/CSV
  loadedAt:        timestamp("loaded_at").defaultNow().notNull(),
});

export const rawOrdParquetManifestTable = pgTable("raw_ord_parquet_manifest", {
  id:              text("id").primaryKey(),                 // sha256 of file path + mtime
  filePath:        text("file_path").notNull(),
  fileName:        text("file_name").notNull(),
  sourceSha256:    text("source_sha256"),
  rowCount:        integer("row_count"),
  extractedRows:   integer("extracted_rows"),
  status:          text("status").notNull().default("pending"), // pending|extracted|loaded|error
  errorMsg:        text("error_msg"),
  extractedAt:     timestamp("extracted_at"),
  loadedAt:        timestamp("loaded_at"),
});

export const cleanReactionsTable = pgTable("clean_reactions", {
  reactionId:              text("reaction_id").primaryKey(),  // sha256 of canonical rxn smiles
  sourceName:              text("source_name").notNull(),
  sourceRecordId:          text("source_record_id"),
  reactionSmiles:          text("reaction_smiles").notNull(),
  reactantsSmiles:         text("reactants_smiles"),
  agentsSmiles:            text("agents_smiles"),
  productsSmiles:          text("products_smiles"),
  canonicalReactionSmiles: text("canonical_reaction_smiles"),
  reactionHash:            text("reaction_hash"),
  reactionType:            text("reaction_type"),
  parsedOk:                boolean("parsed_ok").default(false),
  yieldPct:                real("yield_pct"),
  temperature:             real("temperature"),
  solvent:                 text("solvent"),
  ordJson:                 jsonb("ord_json"),
  metadata:                jsonb("metadata"),
  pipelineVersion:         text("pipeline_version"),
  createdAt:               timestamp("created_at").defaultNow().notNull(),
});

export const reactionComponentsTable = pgTable("reaction_components", {
  id:          text("id").primaryKey(),        // sha256(reaction_id + role + smiles)
  reactionId:  text("reaction_id").notNull(),  // → clean_reactions.reaction_id
  role:        text("role").notNull(),         // 'reactant' | 'product' | 'agent' | 'solvent' | 'catalyst'
  smiles:      text("smiles").notNull(),
  canonSmiles: text("canon_smiles"),
  amount:      text("amount"),
  moles:       real("moles"),
  equivalent:  real("equivalent"),
  createdAt:   timestamp("created_at").defaultNow().notNull(),
});

export const reactionTemplatesTable = pgTable("reaction_templates", {
  id:                text("id").primaryKey(),        // sha256 of template_smarts
  templateSmarts:    text("template_smarts").notNull(),
  templateHash:      text("template_hash").notNull(),
  reactionType:      text("reaction_type"),
  occurrenceCount:   integer("occurrence_count").default(1),
  exampleReactionId: text("example_reaction_id"),
  createdAt:         timestamp("created_at").defaultNow().notNull(),
});

export const reactionConditionStatsTable = pgTable("reaction_condition_stats", {
  id:            text("id").primaryKey(),   // sha256(reaction_type + solvent + reagent)
  reactionType:  text("reaction_type"),
  solvent:       text("solvent"),
  reagent:       text("reagent"),
  catalyst:      text("catalyst"),
  base:          text("base"),
  count:         integer("count").default(0),
  yieldMean:     real("yield_mean"),
  yieldStd:      real("yield_std"),
  yieldP25:      real("yield_p25"),
  yieldMedian:   real("yield_median"),
  yieldP75:      real("yield_p75"),
  tempMean:      real("temp_mean"),
  tempP25:       real("temp_p25"),
  tempMedian:    real("temp_median"),
  tempP75:       real("temp_p75"),
  timeMeanMin:   real("time_mean_min"),
  createdAt:     timestamp("created_at").defaultNow().notNull(),
  updatedAt:     timestamp("updated_at").defaultNow().notNull(),
});

export const reactionFingerprintsTable = pgTable("reaction_fingerprints", {
  id:             text("id").primaryKey(),        // = clean_reactions.reaction_id
  reactionId:     text("reaction_id").notNull(),
  productSmiles:  text("product_smiles"),
  reactantSmiles: text("reactant_smiles"),        // first/primary reactant
  productFp:      text("product_fp"),             // hex 2048-bit Morgan FP radius=2 (product)
  reactantFp:     text("reactant_fp"),            // hex 2048-bit Morgan FP (primary reactant)
  reactionType:   text("reaction_type"),
  yieldPct:       real("yield_pct"),
  temperature:    real("temperature"),
  solvent:        text("solvent"),
  sourceName:     text("source_name"),
  reference:      text("reference"),
  createdAt:      timestamp("created_at").defaultNow().notNull(),
});

// ── Search-ready derivative tables ───────────────────────────────────────────
//
// Built by services/chem-engine/etl/build_search_tables.py after bulk load.
// The app queries these instead of scanning clean_reactions directly.

export const precedentByProductTable = pgTable("precedent_by_product", {
  productSmiles:  text("product_smiles").primaryKey(),
  reactionType:   text("reaction_type"),
  reactionCount:  integer("reaction_count").default(0),
  yieldMedian:    real("yield_median"),
  tempMedian:     real("temp_median"),
  exampleRxnId:   text("example_rxn_id"),
  updatedAt:      timestamp("updated_at").defaultNow().notNull(),
});

export const conditionRangesByTypeTable = pgTable("condition_ranges_by_type", {
  reactionType:   text("reaction_type").primaryKey(),
  nReactions:     integer("n_reactions"),
  tempP10:        real("temp_p10"),
  tempP25:        real("temp_p25"),
  tempMedian:     real("temp_median"),
  tempP75:        real("temp_p75"),
  tempP90:        real("temp_p90"),
  timeP25Min:     real("time_p25_min"),
  timeMedianMin:  real("time_median_min"),
  timeP75Min:     real("time_p75_min"),
  yieldP25:       real("yield_p25"),
  yieldMedian:    real("yield_median"),
  yieldP75:       real("yield_p75"),
  updatedAt:      timestamp("updated_at").defaultNow().notNull(),
});

export const commonReagentsByTypeTable = pgTable("common_reagents_by_type", {
  id:           text("id").primaryKey(),
  reactionType: text("reaction_type"),
  role:         text("role"),    // 'solvent' | 'reagent'
  name:         text("name"),
  occurrence:   integer("occurrence"),
  pctOfType:    real("pct_of_type"),
  updatedAt:    timestamp("updated_at").defaultNow().notNull(),
});

export const insertCleanReactionSchema = createInsertSchema(cleanReactionsTable).omit({ createdAt: true });
export type InsertCleanReaction = z.infer<typeof insertCleanReactionSchema>;
export type DbCleanReaction     = typeof cleanReactionsTable.$inferSelect;

export const insertReactionFingerprintSchema = createInsertSchema(reactionFingerprintsTable).omit({ createdAt: true });
export type InsertReactionFingerprint = z.infer<typeof insertReactionFingerprintSchema>;
export type DbReactionFingerprint     = typeof reactionFingerprintsTable.$inferSelect;

// ── Reaction Precedents (curated fallback — 88 rows) ──────────────────────────
//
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

// ── Custom / Natural / Biological Materials ───────────────────────────────────
// For non-catalogue inputs: egg shell powder, plant extracts, biomass ash, etc.
// Based on ORD-like component modeling — never forces a natural material into a
// single pure-molecule identity.

export const materialClassEnum = pgEnum("material_class", [
  "pure_chemical",
  "natural_material",
  "biological_material",
  "mineral_feedstock",
  "enzyme_or_biocatalyst",
  "waste_derived",
  "undefined_extract",
  "mixture",
]);

export const compositionModeEnum = pgEnum("composition_mode", [
  "exact",
  "approximate",
  "unknown_mixture",
  "undefined",
]);

export const customMaterialsTable = pgTable("custom_materials", {
  id:              text("id").primaryKey(),
  name:            text("name").notNull(),
  materialClass:   materialClassEnum("material_class").notNull().default("undefined_extract"),
  compositionMode: compositionModeEnum("composition_mode").notNull().default("undefined"),
  /** JSON array of { name, fraction_note } — known components with rough fractions */
  knownComponents: jsonb("known_components").$type<{ name: string; fraction_note?: string }[]>().default([]),
  /** Preprocessing steps applied before use (washed, dried, calcined, powdered, etc.) */
  pretreatment:    jsonb("pretreatment").$type<string[]>().default([]),
  sourceNote:      text("source_note"),
  dbStatus:        text("db_status").notNull().default("custom_material"),
  /** If a likely active component is identified (e.g. CaO from egg shell), store hypothesis here */
  activeHypothesis: text("active_hypothesis"),
  reviewRequired:  boolean("review_required").notNull().default(true),
  createdAt:       timestamp("created_at").defaultNow().notNull(),
});

export const insertCustomMaterialSchema = createInsertSchema(customMaterialsTable).omit({
  createdAt: true,
});
export type InsertCustomMaterial = z.infer<typeof insertCustomMaterialSchema>;
export type DbCustomMaterial     = typeof customMaterialsTable.$inferSelect;

// ── Defence Research Sources ──────────────────────────────────────────────────
// Tracks ingested defence journals, books, and institutional reports.

export const defenceSourcesTable = pgTable("defence_sources", {
  sourceId:       text("source_id").primaryKey(),
  name:           text("name").notNull(),
  publisher:      text("publisher"),
  issn:           text("issn"),
  country:        text("country"),
  accessType:     text("access_type").notNull().default("open"),
  url:            text("url"),
  /** 1 = highest priority; used when ranking evidence in retrosynthesis */
  priorityWeight: real("priority_weight").notNull().default(1.0),
  domain:         text("domain").notNull().default("defence"),
  createdAt:      timestamp("created_at").defaultNow().notNull(),
});

export type DbDefenceSource = typeof defenceSourcesTable.$inferSelect;

// ── Defence Articles (article-level metadata, pre-extraction) ──────────────────

export const defenceArticlesTable = pgTable("defence_articles", {
  articleId:    text("article_id").primaryKey(),
  sourceId:     text("source_id").notNull().references(() => defenceSourcesTable.sourceId),
  title:        text("title").notNull(),
  authors:      jsonb("authors").$type<string[]>().default([]),
  year:         integer("year"),
  doi:          text("doi"),
  abstract:     text("abstract"),
  keywords:     jsonb("keywords").$type<string[]>().default([]),
  domain:       text("domain").notNull().default("defence"),
  extractionStatus: text("extraction_status").notNull().default("pending"),
  createdAt:    timestamp("created_at").defaultNow().notNull(),
});

export type DbDefenceArticle = typeof defenceArticlesTable.$inferSelect;

// ── Ballistic Experiments ─────────────────────────────────────────────────────
// Extracted performance data from defence papers and firing tables.

export const ballisticExperimentsTable = pgTable("ballistic_experiments", {
  experimentId:  text("experiment_id").primaryKey(),
  articleId:     text("article_id").references(() => defenceArticlesTable.articleId),
  /** Platform: small_arms | artillery | rocket | missile | mortar | gas_generator | pyrotechnic */
  platform:      text("platform"),
  /** Raw composition as { component: string, mass_fraction: number | null }[] */
  composition:   jsonb("composition").$type<{ component: string; role: string; mass_fraction: number | null }[]>().default([]),
  /** Grain geometry family */
  grainGeometry: text("grain_geometry"),
  /** Measured burning rate (mm/s) at reference pressure */
  burningRateMmS: real("burning_rate_mm_s"),
  /** Reference pressure (MPa) for burning rate */
  pressureMpa:   real("pressure_mpa"),
  /** Pressure exponent n from Vieille law */
  pressureExponent: real("pressure_exponent"),
  /** Muzzle velocity (m/s) or specific impulse (s) */
  muzzleVelocityMs: real("muzzle_velocity_ms"),
  specificImpulseS: real("specific_impulse_s"),
  /** Peak chamber pressure (MPa) */
  peakPressureMpa: real("peak_pressure_mpa"),
  /** Sensitivity data as {test: string, value: number, unit: string}[] */
  sensitivityData: jsonb("sensitivity_data").$type<{ test: string; value: number; unit: string }[]>().default([]),
  /** Test setup details */
  testSetup:     text("test_setup"),
  notes:         text("notes"),
  createdAt:     timestamp("created_at").defaultNow().notNull(),
});

export type DbBallisticExperiment = typeof ballisticExperimentsTable.$inferSelect;

// ── UI Preferences (server-session persistence) ───────────────────────────────
// Keyed by a server-issued session UUID (`mjlabs_sid` httpOnly cookie).
// The server assigns the UUID on first contact and stores it in an httpOnly
// SameSite=Lax cookie — the client never supplies its own identity.
// Preferences persist within the same browser session.
// Cross-device/cross-browser persistence requires user authentication (future).

export const uiPreferencesTable = pgTable("ui_preferences", {
  clientId:    text("client_id").primaryKey(),
  previewTheme: text("preview_theme").notNull().default("default"),
  previewMode:  text("preview_mode").notNull().default("autodyn"),
  previewBg:    text("preview_bg").notNull().default("dark"),
  updatedAt:    timestamp("updated_at").defaultNow().notNull(),
});

export const insertUiPreferencesSchema = createInsertSchema(uiPreferencesTable).omit({
  updatedAt: true,
});
export type InsertUiPreferences = z.infer<typeof insertUiPreferencesSchema>;
export type DbUiPreferences     = typeof uiPreferencesTable.$inferSelect;
