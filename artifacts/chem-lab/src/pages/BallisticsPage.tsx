import React, { useState, useMemo, useEffect, useCallback, useRef, createContext, useContext } from "react";
import { createPortal } from "react-dom";
import { CHART_COLORS, CHART_ANNOTATION_COLORS, CHART_REF_CURVE_COLORS } from "@workspace/chart-tokens";
import type {
  NormalisedPhysicsResult,
  NormalisedDesignResponse,
  DesignFormulation,
  FormulationCompositionEntry,
  ProvenanceTag,
  IspOfPoint,
  IspOfCurve,
  IspEpsPoint,
  IspEpsCurve,
  TimeToOnsetPoint,
  KineticsResult,
  AgeingCurvePoint,
  AgeingCurveAtTemp,
  CompositeTgPoint,
  CompositeModulusPoint,
  TempVsLifePoint,
  AgeingResult,
  GrainProfilePoint,
  GrainProfile,
  JWLIngredientCoverage,
  JWLResult,
  DetonationResult,
  NozzleStation,
  NozzlePerformance,
  NozzleStations,
  SolverProvenance,
  SolverBlock,
  SolverBlocks,
  ProductEntry,
  EosNotes,
} from "@workspace/shared-types";
import { ProductTable } from "@/components/ballistics/ProductTable";
import {
  saveFormulation, saveRecoveryDraft, getRecoveryDraft, clearRecoveryDraft, getSaved,
  type FormulationSnapshot, type RecoveryDraft,
} from "@/lib/formulation-storage";
import JSZip from "jszip";
import html2canvas from "html2canvas";
import { useLocation } from "wouter";
import {
  Loader2, AlertTriangle, ShieldAlert, ChevronDown, ChevronUp,
  Zap, FlaskConical, Info, CheckCircle2, Target, Settings2,
  Crosshair, Flame, Wind, Gauge, X, BookOpen, Activity,
  TrendingUp, Database, Plus, Trash2, BarChart2, Library, Download, Upload, Clock, Sliders, Trophy, Pencil, Sparkles,
  Copy, Check, Thermometer, LayoutGrid, RotateCcw, Sun, Moon, Columns2, Square, CheckSquare,
  Rocket, Image as ImageIcon, Layers,
} from "lucide-react";

/* ── Platform icon PNGs ─────────────────────────────────────────────────────── */

function makePlatformIcon(src: string, alt: string) {
  return function PlatformIcon({ className }: { className?: string }) {
    const sizeMatch = (className ?? "").match(/w-(\S+)/);
    return (
      <img
        src={src}
        alt={alt}
        className={["flex-shrink-0 object-contain",
          sizeMatch ? `w-${sizeMatch[1]} h-${sizeMatch[1]}` : "w-7 h-7",
          (className ?? "").includes("opacity-70") ? "opacity-70" : "",
        ].filter(Boolean).join(" ")}
        draggable={false}
      />
    );
  };
}

const IconSmallArms   = makePlatformIcon("/small-arms.png",    "Small Arms");
const IconArtillery   = makePlatformIcon("/artillery.png",     "Artillery");
const IconRocketMotor = makePlatformIcon("/rocket-motor.png",  "Rocket Motor");
const IconMissile     = makePlatformIcon("/missile.svg",       "Missile");
const IconMortar      = makePlatformIcon("/mortar.png",        "Mortar");
const IconGasGen      = makePlatformIcon("/gas-generator.png", "Gas Generator");
const IconPyrotechnic = makePlatformIcon("/pyrotechnic.png",   "Pyrotechnic");
import {
  ComposedChart, Scatter, Line, XAxis, YAxis, CartesianGrid,
  Tooltip as ReTooltip, ResponsiveContainer, Legend, ReferenceDot, ReferenceLine, ReferenceArea,
} from "recharts";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  Tooltip as RadixTooltip,
  TooltipTrigger as RadixTooltipTrigger,
  TooltipContent as RadixTooltipContent,
  TooltipProvider as RadixTooltipProvider,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import { downloadFormulationPDF, downloadTestMatrixPDF, buildFormulationReportFilename, type TestMatrixPDFOpts, type TestMatrixRow } from "@/lib/reportExport";
import { ISp, CStar, BurnRate, Tf, Density, Pc, Eps } from "@/components/ui/chem-sym";
import { useShell } from "@/components/shell/AppShell";
import { AiAnalysisPanel } from "@/components/ballistics/AiAnalysisPanel";
import {
  type KineticsConfidence,
  CLIENT_STAB_KINETICS as _CLIENT_STAB_KINETICS,
  CONFIDENCE_LABEL as _CONFIDENCE_LABEL,
  CONFIDENCE_BADGE_CLS as _CONFIDENCE_BADGE_CLS,
  resolveKinetics as _resolveKinetics,
} from "@/lib/stabiliserKinetics";

// ── Cold-start retry helper ──────────────────────────────────────────────────
// On first load after idle, Replit spins up the backend services from sleep.
// The proxy returns 502/503/504 for a few seconds while they boot.
// This utility retries automatically so the user never sees a raw "HTTP 502".
async function fetchWithRetry(
  url: string,
  init: RequestInit,
  onRetry?: (attempt: number, maxRetries: number) => void,
  maxRetries = 4,
  baseDelayMs = 2500,
): Promise<Response> {
  const GATEWAY_ERRORS = new Set([502, 503, 504]);
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(url, init);
    if (!GATEWAY_ERRORS.has(res.status)) return res;
    if (attempt === maxRetries) return res;
    onRetry?.(attempt + 1, maxRetries);
    await new Promise(r => setTimeout(r, baseDelayMs + attempt * 1000));
  }
  return fetch(url, init);
}

// ── Types ───────────────────────────────────────────────────────────────────────

const PLATFORMS = [
  { id: "small_arms",    label: "Small Arms",    icon: IconSmallArms,   desc: "Pistols, rifles, carbines",          color: "text-red-600" },
  { id: "artillery",     label: "Artillery",     icon: IconArtillery,   desc: "Howitzers, large-calibre guns",      color: "text-zinc-800 dark:text-zinc-200" },
  { id: "rocket",        label: "Rocket Motor",  icon: IconRocketMotor, desc: "Solid rocket motors",                color: "text-blue-600" },
  { id: "missile",       label: "Missile",       icon: IconMissile,     desc: "Tactical & strategic missiles",      color: "text-green-700" },
  { id: "mortar",        label: "Mortar",        icon: IconMortar,      desc: "Low-pressure tube launch",           color: "text-zinc-800 dark:text-zinc-200" },
  { id: "gas_generator", label: "Gas Generator", icon: IconGasGen,      desc: "Airbags, ejection seats, actuators", color: "text-blue-700" },
  { id: "pyrotechnic",   label: "Pyrotechnic",   icon: IconPyrotechnic, desc: "Flares, igniters, tracers, smoke",   color: "text-red-700" },
] as const;

type Platform = (typeof PLATFORMS)[number]["id"];

const OBJECTIVES: { id: string; label: string }[] = [
  { id: "maximize_specific_impulse",   label: "Maximize Specific Impulse (Isp)" },
  { id: "maximize_muzzle_velocity",    label: "Maximize Muzzle Velocity" },
  { id: "minimize_sensitivity",        label: "Minimize Sensitivity / Maximize Safety" },
  { id: "minimize_erosion",            label: "Minimize Barrel Erosion" },
  { id: "maximize_burn_time",          label: "Maximize Burn Time (pyrotechnic)" },
  { id: "optimize_pressure_exponent",  label: "Optimize Pressure Exponent (plateau/mesa)" },
  { id: "maximize_density",            label: "Maximize Density / Packing Fraction" },
  { id: "minimize_smoke",              label: "Minimize Smoke Signature" },
  { id: "custom",                      label: "Custom objective (describe below)" },
];

interface CompositionRow {
  component: string;
  role: string;
  mass_fraction: string;
  /** Original trade name typed/selected by the user, if it differs from the canonical name */
  tradeNameUsed?: string;
  /** Supplier name associated with the trade name (e.g. "Chemring Nobel") */
  tradeNameSupplier?: string;
}

const ROLES = [
  "oxidiser",
  "fuel",
  "binder",
  "plasticiser",
  "burn_rate_modifier",
  "stabiliser",
  "bonding_agent",
  "curing_agent",
  "solvent",
  "nanomaterial",
  "pyrotechnic",
  "primary_explosive",
  "gas_generator",
  "specialty",
  "coolant",
  "ballistic_modifier",
  "coating",
  "filler",
];

const ROLE_LABELS: Record<string, string> = {
  oxidiser:          "oxidiser",
  fuel:              "fuel",
  binder:            "binder",
  plasticiser:       "plasticiser",
  burn_rate_modifier:"burn-rate modifier",
  stabiliser:        "stabiliser",
  bonding_agent:     "bonding agent",
  curing_agent:      "curing agent",
  solvent:           "solvent",
  nanomaterial:      "nanomaterial",
  pyrotechnic:       "pyrotechnic",
  primary_explosive: "primary explosive",
  gas_generator:     "gas generator",
  specialty:         "specialty",
  coolant:           "coolant",
  ballistic_modifier:"ballistic modifier",
  coating:           "coating",
  filler:            "filler",
};

function categoryToRole(category: string): string {
  const map: Record<string, string> = {
    "Oxidiser":               "oxidiser",
    "High-energy Filler":     "filler",
    "Metal Fuel":             "fuel",
    "Binder":                 "binder",
    "Plasticiser (energetic)":"plasticiser",
    "Plasticiser (inert)":    "plasticiser",
    "Burn-rate Modifier":     "burn_rate_modifier",
    "Stabiliser":             "stabiliser",
    "Bonding Agent":          "bonding_agent",
    "Curing Agent":           "curing_agent",
    "Nanomaterial":           "nanomaterial",
    "Pyrotechnic":            "pyrotechnic",
    "Primary Explosive":      "primary_explosive",
    "Gas Generator":          "gas_generator",
    "Solvent":                "solvent",
    "Specialty":              "specialty",
  };
  return map[category] ?? "fuel";
}

const PROPELLANT_CLASS_LABELS: Record<string, string> = {
  composite:     "composite (AP/HTPB)",
  double_base:   "double-base (NC/NG)",
  rdx_based:     "RDX-based",
  hmx_based:     "HMX-based",
  adn_based:     "ADN-based",
  cl20_based:    "CL-20-based",
  tagn_based:    "TAGN-based",
  green_monoprop: "green monoprop (TAGN/BNCP)",
};

// ── Propellant ingredient catalogue ──────────────────────────────────────────
// Covers all components recognised by the CEA engine backend.
// Each entry includes a canonical display name, role hint, and aliases for
// freeform-entry matching and autocomplete.

interface PropellantIngredient {
  name: string;
  roleHint: string;
  aliases: string[];
  category: string;
  /** role_primary from the DB (e.g. "oxidiser", "fuel", "binder"). Derived from category for hardcoded entries. */
  rolePrimary?: string;
  /** Chemical family from the DB (e.g. "perchlorate", "nitramine", "polyurethane"). Only set for DB-sourced entries. */
  family?: string;
  formula?: string;
  density?: number;
  mw?: number;
  is_custom?: boolean;
  custom_id?: number;
  /** Canonical compound this entry is a trade name for (e.g. "Ammonium perchlorate") */
  tradeNameOf?: string;
  /** Supplier / manufacturer name for trade-name entries (e.g. "Chemring Nobel") */
  supplier?: string;
  /** CAS registry number (Dobratz / NIST source) */
  cas?: string;
  /** Standard enthalpy of formation at 298 K, kJ/mol (Dobratz / NIST) */
  hf_kj_mol?: number;
  /** Oxygen balance, % (standard formula: OB% = 1600/MW × (O − 2C − H/2)) */
  ob_pct?: number;
  /** Literature source keys (e.g. ["Dobratz1985", "NIST"]) */
  sources?: string[];
}

const PROPELLANT_INGREDIENTS: PropellantIngredient[] = [

  // ── Oxidisers ─────────────────────────────────────────────────────────────
  { name: "Ammonium perchlorate",   roleHint: "Oxidiser",                          aliases: ["AP", "ammonium perchlorate"],                                                        category: "Oxidiser",              formula: "NH₄ClO₄",         density: 1.95,  mw: 117.5  },

  // ── AP supplier trade names (resolve to Ammonium perchlorate) ──────────────
  // Chemring Nobel / Chemring Energetics grades
  { name: "Chemring AP",     roleHint: "Oxidiser (Chemring — resolves to AP)",    aliases: ["chemring ap"],       category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Chemring Nobel" },
  { name: "Chemring AP 2",   roleHint: "Oxidiser (Chemring 2 µm — resolves to AP)", aliases: ["chemring ap 2"],   category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Chemring Nobel" },
  { name: "Chemring AP 20",  roleHint: "Oxidiser (Chemring 20 µm — resolves to AP)", aliases: ["chemring ap 20"], category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Chemring Nobel" },
  { name: "Chemring AP 90",  roleHint: "Oxidiser (Chemring 90 µm — resolves to AP)", aliases: ["chemring ap 90"], category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Chemring Nobel" },
  { name: "Chemring AP 200", roleHint: "Oxidiser (Chemring 200 µm — resolves to AP)", aliases: ["chemring ap 200"], category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Chemring Nobel" },
  { name: "Chemring AP 400", roleHint: "Oxidiser (Chemring 400 µm — resolves to AP)", aliases: ["chemring ap 400"], category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Chemring Nobel" },
  // Daicel Corporation grades
  { name: "Daicel AP",       roleHint: "Oxidiser (Daicel — resolves to AP)",       aliases: ["daicel ap"],        category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Daicel" },
  { name: "Daicel AP-S",     roleHint: "Oxidiser (Daicel superfine — resolves to AP)", aliases: ["daicel ap-s", "daicel aps"], category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Daicel" },
  { name: "Daicel Fine AP",  roleHint: "Oxidiser (Daicel fine — resolves to AP)",  aliases: ["daicel fine ap"],   category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Daicel" },
  // Kerox Ltd grades
  { name: "Kerox AP",        roleHint: "Oxidiser (Kerox — resolves to AP)",        aliases: ["kerox ap"],         category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Kerox" },
  { name: "Kerox 90",        roleHint: "Oxidiser (Kerox 90 µm — resolves to AP)",  aliases: ["kerox 90"],         category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Kerox" },
  { name: "Kerox 200",       roleHint: "Oxidiser (Kerox 200 µm — resolves to AP)", aliases: ["kerox 200"],        category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "Kerox" },
  // MIL-spec designation
  { name: "MIL-P-13942",     roleHint: "Oxidiser (MIL-spec AP)",                   aliases: ["mil-p-13942", "mil p 13942"], category: "Oxidiser", formula: "NH₄ClO₄", density: 1.95, mw: 117.5, tradeNameOf: "Ammonium perchlorate", supplier: "MIL-spec" },

  { name: "Ammonium nitrate",       roleHint: "Oxidiser (low cost, hygroscopic)",  aliases: ["AN", "ammonium nitrate"],                                                            category: "Oxidiser",              formula: "NH₄NO₃",          density: 1.725, mw: 80.0   },
  { name: "Potassium nitrate",      roleHint: "Oxidiser / pyrotechnic",            aliases: ["KNO3", "KNO₃", "potassium nitrate", "KN"],                                           category: "Oxidiser",              formula: "KNO₃",             density: 2.11,  mw: 101.1  },
  { name: "Potassium perchlorate",  roleHint: "Oxidiser (pyrotechnic, high density)", aliases: ["KP", "KClO4", "potassium perchlorate"],                                           category: "Oxidiser",              formula: "KClO₄",            density: 2.524, mw: 138.6  },
  { name: "Sodium nitrate",         roleHint: "Oxidiser (pyrotechnic / smoke)",    aliases: ["NaNO3", "sodium nitrate"],                                                           category: "Oxidiser",              formula: "NaNO₃",            density: 2.261, mw: 85.0   },
  { name: "Strontium nitrate",      roleHint: "Oxidiser (red signal / flare)",     aliases: ["SrN", "Sr(NO3)2", "strontium nitrate"],                                              category: "Oxidiser",              formula: "Sr(NO₃)₂",        density: 2.986, mw: 211.6  },
  { name: "Barium nitrate",         roleHint: "Oxidiser (green signal / delay)",   aliases: ["BaN", "Ba(NO3)2", "barium nitrate"],                                                 category: "Oxidiser",              formula: "Ba(NO₃)₂",        density: 3.24,  mw: 261.3  },
  { name: "HAN",                    roleHint: "Liquid oxidiser (gun propellants)", aliases: ["hydroxylammonium nitrate", "hydroxylamine nitrate"],                                  category: "Oxidiser",              formula: "NH₃OHNO₃",        density: 1.84,  mw: 96.1   },
  { name: "ADN",                    roleHint: "Oxidiser (halogen-free)",           aliases: ["ammonium dinitramide", "ADNDN"],                                                      category: "Oxidiser",              formula: "H₄N₄O₄",           density: 1.82,  mw: 124.1  },
  { name: "TAGN",                   roleHint: "Oxidiser salt (green)",             aliases: ["triaminoguanidine nitrate", "triaminoguanidinium nitrate"],                           category: "Oxidiser",              formula: "CH₉N₇O₃",          density: 1.565, mw: 167.1  },
  { name: "BNCP",                   roleHint: "Oxidiser (green, Co-complex)",      aliases: ["bis(5-nitrotetrazolato)tetraammine cobalt perchlorate", "cobalt perchlorate complex"], category: "Oxidiser",             formula: "C₂H₁₂CoClN₁₄O₆", density: 1.97,  mw: 422.6  },

  // ── Primary Explosives ────────────────────────────────────────────────────
  { name: "Lead azide",             roleHint: "Primary explosive (initiator)",     aliases: ["PbN6", "lead azide"],                                                                category: "Primary Explosive",     formula: "PbN₆",             density: 4.71,  mw: 291.2  },
  { name: "Lead styphnate",         roleHint: "Primary explosive (primer)",        aliases: ["lead trinitroresorcinate", "lead 2,4,6-trinitroresorcinate"],                         category: "Primary Explosive",     formula: "C₆HN₃O₈Pb",       density: 3.1,   mw: 468.3  },
  { name: "Mercury fulminate",      roleHint: "Primary explosive (historic)",      aliases: ["Hg(CNO)2", "fulminate of mercury"],                                                   category: "Primary Explosive",     formula: "Hg(CNO)₂",         density: 4.43,  mw: 284.6  },
  { name: "DDNP",                   roleHint: "Primary explosive (lead-free)",     aliases: ["diazodinitrophenol", "dinitroso phenol"],                                             category: "Primary Explosive",     formula: "C₆H₂N₄O₅",        density: 1.63,  mw: 210.1  },
  { name: "Silver azide",           roleHint: "Primary explosive (research)",      aliases: ["AgN3", "silver azide"],                                                               category: "Primary Explosive",     formula: "AgN₃",             density: 5.1,   mw: 149.9  },
  { name: "Tetrazene",              roleHint: "Sensitiser (primers)",              aliases: ["tetrazene", "guanyl nitrosamino guanyl tetrazene"],                                    category: "Primary Explosive",     formula: "C₂H₈N₁₀O",        density: 1.65,  mw: 188.1  },

  // ── Secondary HE — Nitramines ─────────────────────────────────────────────
  { name: "RDX",                    roleHint: "High-energy filler (nitramine)",    aliases: ["cyclonite", "cyclotrimethylenetrinitramine", "hexogen"],                              category: "High-energy Filler",   formula: "C₃H₆N₆O₆",        density: 1.806, mw: 222.1  },
  { name: "HMX",                    roleHint: "High-energy filler (nitramine)",    aliases: ["octogen", "cyclotetramethylenetetranitramine"],                                       category: "High-energy Filler",   formula: "C₄H₈N₈O₈",        density: 1.905, mw: 296.2  },
  { name: "CL-20",                  roleHint: "High-energy filler (HNIW)",         aliases: ["CL20", "HNIW", "hexanitrohexaazaisowurtzitane", "epsilon-CL-20"],                   category: "High-energy Filler",   formula: "C₆H₆N₁₂O₁₂",     density: 2.044, mw: 438.2  },
  { name: "TNAZ",                   roleHint: "Melt-castable nitramine",           aliases: ["1,3,3-trinitroazetidine", "trinitroazetidine"],                                       category: "High-energy Filler",   formula: "C₃H₄N₄O₈",        density: 1.838, mw: 212.1  },
  { name: "DINGU",                  roleHint: "Research nitramine",                aliases: ["dinitroglycoluril", "glycoluril dinitrate"],                                          category: "High-energy Filler",   formula: "C₄H₄N₆O₈",        density: 1.94,  mw: 268.1  },
  { name: "MEDINA",                 roleHint: "Methylene dinitramine",             aliases: ["methylene dinitramine", "methylenedinitramine"],                                       category: "High-energy Filler",   formula: "CH₄N₄O₄",          density: 1.65,  mw: 136.1  },

  // ── Secondary HE — Nitroaromatics ─────────────────────────────────────────
  { name: "TNT",                    roleHint: "Melt-castable explosive (reference)", aliases: ["trinitrotoluene", "2,4,6-trinitrotoluene"],                                        category: "High-energy Filler",   formula: "C₇H₅N₃O₆",        density: 1.654, mw: 227.1  },
  { name: "Tetryl",                 roleHint: "Booster explosive (legacy)",         aliases: ["tetryl", "2,4,6-trinitrophenylmethylnitramine"],                                    category: "High-energy Filler",   formula: "C₇H₅N₅O₈",        density: 1.73,  mw: 287.1  },
  { name: "Picric acid",            roleHint: "Nitroaromatic explosive (corrosive)", aliases: ["TNP", "trinitrophenol", "2,4,6-trinitrophenol", "melinite"],                       category: "High-energy Filler",   formula: "C₆H₃N₃O₇",        density: 1.763, mw: 229.1  },
  { name: "DATB",                   roleHint: "Insensitive nitroaromatic",          aliases: ["diaminotrinitrobenzene", "1,3-diamino-2,4,6-trinitrobenzene"],                       category: "High-energy Filler",   formula: "C₆H₅N₅O₆",        density: 1.84,  mw: 243.1  },
  { name: "TATB",                   roleHint: "Insensitive high-energy filler (IHE)", aliases: ["triaminotrinitrobenzene", "1,3,5-triamino-2,4,6-trinitrobenzene"],               category: "High-energy Filler",   formula: "C₆H₆N₆O₆",        density: 1.938, mw: 258.1  },
  { name: "HNS",                    roleHint: "High-temperature stable explosive",  aliases: ["hexanitrostilbene", "2,2',4,4',6,6'-hexanitrostilbene"],                            category: "High-energy Filler",   formula: "C₁₄H₆N₆O₁₂",     density: 1.745, mw: 450.2  },
  { name: "DIPAM",                  roleHint: "Insensitive explosive (MIL-STD-1316)", aliases: ["dipicrylamine", "hexanitrodiphenylamine"],                                       category: "High-energy Filler",   formula: "C₁₂H₈N₆O₈",       density: 1.84,  mw: 380.2  },
  { name: "TNB",                    roleHint: "Stable nitroaromatic explosive",     aliases: ["trinitrobenzene", "1,3,5-trinitrobenzene", "1,3,5-TNB"],                            category: "High-energy Filler",   formula: "C₆H₃N₃O₆",        density: 1.69,  mw: 213.1  },
  { name: "Ammonium picrate",       roleHint: "Bursting charge (historical)",       aliases: ["Dunnite", "ammonium 2,4,6-trinitrophenolate", "AP picrate"],                        category: "High-energy Filler",   formula: "C₆H₆N₄O₇",        density: 1.72,  mw: 246.1  },
  { name: "TNA",                    roleHint: "Nitroaromatic (picric acid derivative)", aliases: ["trinitroaniline", "2,4,6-trinitroaniline"],                                    category: "High-energy Filler",   formula: "C₆H₄N₄O₆",        density: 1.72,  mw: 228.1  },

  // ── Insensitive HE / Melt-cast Matrix ─────────────────────────────────────
  { name: "NTO",                    roleHint: "Insensitive high-energy filler (IHE)", aliases: ["3-nitro-1,2,4-triazol-5-one", "3-nitrotriazolone"],                              category: "High-energy Filler",   formula: "C₂H₂N₄O₃",        density: 1.928, mw: 130.1  },
  { name: "FOX-7",                  roleHint: "Ultra-insensitive high-energy filler", aliases: ["DADNE", "1,1-diamino-2,2-dinitroethylene", "diaminodinitroethylene"],            category: "High-energy Filler",   formula: "C₂H₄N₄O₄",        density: 1.885, mw: 148.1  },
  { name: "DNAN",                   roleHint: "Melt-cast matrix / desensitiser",   aliases: ["dinitroanisole", "2,4-dinitroanisole"],                                               category: "High-energy Filler",   formula: "C₇H₆N₂O₅",        density: 1.341, mw: 198.1  },
  { name: "PETN",                   roleHint: "High-energy filler / initiator",    aliases: ["pentaerythritol tetranitrate", "penthrite"],                                          category: "High-energy Filler",   formula: "C₅H₈N₄O₁₂",       density: 1.778, mw: 316.1  },
  { name: "Nitroguanidine",         roleHint: "High-energy filler / flash suppressant", aliases: ["NQ", "picrite"],                                                               category: "High-energy Filler",   formula: "CH₄N₄O₂",          density: 1.715, mw: 104.1  },

  // ── Melt-Cast Explosive Compositions ──────────────────────────────────────
  { name: "Comp B",                 roleHint: "Melt-cast composition (RDX/TNT)",   aliases: ["composition B", "compB", "RDX/TNT 60/40"],                                           category: "Melt-Cast Composition", formula: "RDX 60 / TNT 40", density: 1.72              },
  { name: "Comp B-3",               roleHint: "Melt-cast composition (MIL spec)",  aliases: ["composition B-3", "compB3"],                                                          category: "Melt-Cast Composition", formula: "RDX 59.5/TNT 39.5/wax 1", density: 1.72      },
  { name: "Cyclotol 75/25",         roleHint: "Melt-cast (high RDX content)",      aliases: ["cyclotol", "RDX/TNT 75/25"],                                                          category: "Melt-Cast Composition", formula: "RDX 75 / TNT 25", density: 1.754             },
  { name: "Octol 70/30",            roleHint: "Melt-cast HMX-based bursting charge", aliases: ["octol", "HMX/TNT 70/30"],                                                         category: "Melt-Cast Composition", formula: "HMX 70 / TNT 30", density: 1.821             },
  { name: "IMX-101",                roleHint: "Insensitive melt-cast (Comp B replacement)", aliases: ["IMX101", "NTO/DNAN/NQ"],                                                   category: "Melt-Cast Composition", formula: "NTO/DNAN/NQ",     density: 1.75              },
  { name: "IMX-104",                roleHint: "Insensitive melt-cast (warhead fill)", aliases: ["IMX104", "RDX/NTO/DNAN"],                                                         category: "Melt-Cast Composition", formula: "RDX/NTO/DNAN",    density: 1.80              },

  // ── Plastic-Bonded Explosives (PBX) ───────────────────────────────────────
  { name: "Comp A-3",               roleHint: "PBX (RDX/wax, pressed)",            aliases: ["composition A-3", "compA3"],                                                          category: "PBX Formulation",      formula: "RDX 91 / wax 9",  density: 1.63              },
  { name: "Comp A-4",               roleHint: "PBX (RDX/VAAR)",                    aliases: ["composition A-4", "compA4"],                                                          category: "PBX Formulation",      formula: "RDX 97 / VAAR 3", density: 1.65              },
  { name: "Comp A-5",               roleHint: "PBX (pressed RDX)",                 aliases: ["composition A-5", "compA5"],                                                          category: "PBX Formulation",      formula: "RDX 98.5 / stearate 1.5", density: 1.68        },
  { name: "Comp CH-6",              roleHint: "PBX (RDX/PIB)",                     aliases: ["composition CH-6", "compCH6"],                                                        category: "PBX Formulation",      formula: "RDX 97 / Ca stearate / PIB", density: 1.64     },
  { name: "PBXN-5",                 roleHint: "PBX (HMX/Viton, Navy IHE)",         aliases: ["PBXN5"],                                                                              category: "PBX Formulation",      formula: "HMX 95 / Viton A 5", density: 1.65            },
  { name: "PBXN-6",                 roleHint: "PBX (HMX/BDNPA-F)",                 aliases: ["PBXN6"],                                                                              category: "PBX Formulation",      formula: "HMX / BDNPA-F / binder", density: 1.80         },
  { name: "PBXN-109",               roleHint: "PBX (RDX/Al/HTPB, naval warhead)",  aliases: ["PBXN109"],                                                                            category: "PBX Formulation",      formula: "RDX 64 / Al 5 / HTPB", density: 1.68           },
  { name: "XTX-8003",               roleHint: "PBX (PETN/silicone, extrudable)",   aliases: ["XTX8003"],                                                                            category: "PBX Formulation",      formula: "PETN 80 / Sylgard 20", density: 1.53           },
  { name: "LX-14",                  roleHint: "PBX (HMX/Estane, LLNL)",            aliases: ["LX14"],                                                                               category: "PBX Formulation",      formula: "HMX 95.5 / Estane 4.5", density: 1.833         },
  { name: "PBX-9407",               roleHint: "PBX (PETN/Exon)",                   aliases: ["PBX9407"],                                                                            category: "PBX Formulation",      formula: "PETN / Exon 461", density: 1.60               },

  // ── Nitrate Ester Plasticisers / Explosives ────────────────────────────────
  { name: "Nitroglycerin",          roleHint: "Energetic plasticiser / DB base",   aliases: ["NG", "nitroglycerine", "glyceryl trinitrate"],                                        category: "Plasticiser (energetic)", formula: "C₃H₅N₃O₉",     density: 1.593, mw: 227.1  },
  { name: "EGDN",                   roleHint: "Nitrate ester / NG freezing-point depressant", aliases: ["nitroglycol", "ethylene glycol dinitrate"],                               category: "Plasticiser (energetic)", formula: "C₂H₄N₂O₆",     density: 1.491, mw: 152.1  },
  { name: "TMETN",                  roleHint: "Nitrate ester plasticiser",         aliases: ["trimethylolethane trinitrate", "trimethylol ethane trinitrate"],                       category: "Plasticiser (energetic)", formula: "C₅H₉N₃O₉",     density: 1.47,  mw: 255.1  },
  { name: "BTTN",                   roleHint: "Nitrate ester plasticiser",         aliases: ["1,2,4-butanetriol trinitrate", "butanetriol trinitrate"],                              category: "Plasticiser (energetic)", formula: "C₄H₇N₃O₉",     density: 1.52,  mw: 241.1  },
  { name: "TEGDN",                  roleHint: "Nitrate ester plasticiser",         aliases: ["triethyleneglycol dinitrate", "triethylene glycol dinitrate"],                         category: "Plasticiser (energetic)", formula: "C₆H₁₂N₂O₈",   density: 1.33,  mw: 240.2  },
  { name: "DEGDN",                  roleHint: "Nitrate ester plasticiser",         aliases: ["diethylene glycol dinitrate", "diethyleneglycol dinitrate"],                           category: "Plasticiser (energetic)", formula: "C₄H₈N₂O₇",     density: 1.38,  mw: 196.1  },
  { name: "DINA",                   roleHint: "Energetic plasticiser",             aliases: ["diethylnitramine dinitrate", "DMNA", "DNDA"],                                          category: "Plasticiser (energetic)", formula: "C₄H₈N₄O₈",     density: 1.49,  mw: 240.1  },
  { name: "BDNPA/F",                roleHint: "Energetic plasticiser (binary)",    aliases: ["bis(2,2-dinitropropyl) acetal/formal", "BDNPA", "BDNPF"],                              category: "Plasticiser (energetic)", formula: "C₇H₁₂N₄O₁₀",  density: 1.39,  mw: 328.2  },
  { name: "Bu-NENA",                roleHint: "Energetic plasticiser (low migration)", aliases: ["n-butyl-NENA", "n-butyl-N-(2-nitroxyethyl)nitramine", "butyl NENA"],              category: "Plasticiser (energetic)", formula: "C₆H₁₃N₃O₅",   density: 1.22,  mw: 195.2  },

  // ── Inert Plasticisers ────────────────────────────────────────────────────
  { name: "DBP",                    roleHint: "Inert plasticiser",                 aliases: ["dibutyl phthalate"],                                                                   category: "Plasticiser (inert)", formula: "C₁₆H₂₂O₄",       density: 1.047, mw: 278.3  },
  { name: "DOA",                    roleHint: "Inert plasticiser (flexibility)",   aliases: ["dioctyl adipate"],                                                                     category: "Plasticiser (inert)", formula: "C₂₂H₄₂O₄",       density: 0.924, mw: 370.6  },
  { name: "DOP",                    roleHint: "Inert plasticiser (legacy)",        aliases: ["dioctyl phthalate", "bis(2-ethylhexyl) phthalate"],                                    category: "Plasticiser (inert)", formula: "C₂₄H₃₈O₄",       density: 0.986, mw: 390.6  },

  // ── Inert Binders ─────────────────────────────────────────────────────────
  { name: "HTPB",                   roleHint: "Elastomeric binder (industry std)", aliases: ["hydroxyl-terminated polybutadiene", "HTPB R-45M", "binder"],                          category: "Binder",             formula: "(C₄H₆)ₙ·diol",   density: 0.905             },
  { name: "HTPE",                   roleHint: "Binder (low-smoke HTPB replacement)", aliases: ["hydroxyl-terminated polyether", "HTPE binder"],                                    category: "Binder",             formula: "(C₄H₈O)ₙ·triol", density: 0.95              },
  { name: "PBAN",                   roleHint: "Binder (Space Shuttle SRM)",        aliases: ["polybutadiene acrylonitrile", "polybutadiene acrylic acid acrylonitrile"],             category: "Binder",             formula: "—",               density: 0.98              },
  { name: "CTPB",                   roleHint: "Binder (legacy carboxyl-terminated)", aliases: ["carboxyl-terminated polybutadiene", "CTPB binder"],                                 category: "Binder",             formula: "(C₄H₆)ₙ·diacid", density: 0.91              },
  { name: "PEG",                    roleHint: "Binder extender (gun / mortar)",    aliases: ["polyethylene glycol", "PEG 400", "PEG 1000", "PEG binder"],                           category: "Binder",             formula: "HO(C₂H₄O)ₙH",    density: 1.13              },
  { name: "PCP",                    roleHint: "Binder (cold-temp flexibility)",    aliases: ["polycaprolactone", "polycaprolactone polyol"],                                          category: "Binder",             formula: "(C₆H₁₀O₂)ₙ",     density: 1.07              },

  // ── Energetic Binders / Polymers ──────────────────────────────────────────
  { name: "Nitrocellulose",         roleHint: "Energetic binder / matrix",         aliases: ["NC", "nitrocellulose", "NC 13.4%N"],                                                  category: "Binder",             formula: "C₆H₇N₃O₁₁",     density: 1.67,  mw: 297.1  },
  { name: "GAP",                    roleHint: "Energetic binder (azide)",           aliases: ["glycidyl azide polymer", "poly(glycidyl azide)", "poly glycidyl azide"],              category: "Binder",             formula: "(C₃H₅N₃O)ₙ",    density: 1.30,  mw: 99.09  },
  { name: "polyNIMMO",              roleHint: "Energetic binder (nitrate ester)",   aliases: ["poly(3-nitratomethyl-3-methyloxetane)", "poly NIMMO"],                                category: "Binder",             formula: "(C₅H₉NO₄)ₙ",    density: 1.26              },
  { name: "polyGLYN",               roleHint: "Energetic binder (glycidyl nitrate)", aliases: ["poly-glycidyl nitrate", "polyglycoldinitrate", "polyGLYN"],                         category: "Binder",             formula: "(C₃H₅NO₃)ₙ",    density: 1.39              },
  { name: "polyAMMO",               roleHint: "Energetic binder (azide)",           aliases: ["poly(azidomethyl methyl oxetane)", "PAMMO"],                                          category: "Binder",             formula: "(C₄H₇N₃O)ₙ",    density: 1.04              },
  { name: "BAMO",                   roleHint: "Energetic binder (azide homopolymer)", aliases: ["bis-azidomethyl oxetane", "poly-BAMO"],                                            category: "Binder",             formula: "(C₅H₈N₆O)ₙ",    density: 1.30              },
  { name: "AMMO",                   roleHint: "Energetic binder (azide oxetane)",   aliases: ["azidomethyl methyl oxetane", "AMMO monomer"],                                        category: "Binder",             formula: "C₄H₇N₃O",        density: 1.04              },
  { name: "polyNIMMO/BAMO",         roleHint: "Energetic binder copolymer (IHE)",   aliases: ["polyNIMMO BAMO copolymer", "NIMMO-BAMO"],                                            category: "Binder",             formula: "copolymer",       density: 1.33              },
  { name: "polyBIMO",               roleHint: "Energetic binder (bis-azide oxetane)", aliases: ["poly-BIMO", "bis-azidomethyl oxetane polymer"],                                   category: "Binder",             formula: "(C₅H₈N₆O)ₙ",    density: 1.35              },

  // ── Gun Propellant Base Compositions ──────────────────────────────────────
  { name: "NC single-base",         roleHint: "Gun propellant base (single-base)",  aliases: ["NC single base", "single base powder", "NC 13.4%N single"],                         category: "Gun Propellant",     formula: "NC",              density: 1.66              },
  { name: "NC/NG double-base",      roleHint: "Gun propellant base (double-base)",  aliases: ["double base powder", "DB propellant", "NC NG"],                                      category: "Gun Propellant",     formula: "NC / NG",         density: 1.61              },
  { name: "NC/NG/NQ triple-base",   roleHint: "Gun propellant base (triple-base, flash-reduced)", aliases: ["triple base powder", "TB propellant"],                                category: "Gun Propellant",     formula: "NC / NG / NQ",    density: 1.66              },
  { name: "NC/RDX/NQ",              roleHint: "Gun propellant (tank gun / DRDO)",   aliases: ["RDX NQ propellant", "tank gun propellant"],                                           category: "Gun Propellant",     formula: "NC / RDX / NQ",   density: 1.67              },
  { name: "LOVA",                   roleHint: "Gun propellant (insensitive, NQ-rich)", aliases: ["low vulnerability ammunition", "LOVA propellant"],                                category: "Gun Propellant",     formula: "NQ-rich LOVA",    density: 1.65              },
  { name: "Ball powder",            roleHint: "Gun propellant (spherical / small arms)", aliases: ["ball propellant", "spherical powder"],                                          category: "Gun Propellant",     formula: "NC-based sphere", density: 0.95              },
  { name: "Flake powder",           roleHint: "Gun propellant (flake / artillery)",  aliases: ["flake propellant", "artillery flake powder"],                                        category: "Gun Propellant",     formula: "NC-based flake",  density: 0.85              },

  // ── Pyrotechnic Compositions ───────────────────────────────────────────────
  { name: "Black powder",           roleHint: "Pyrotechnic (igniter / propellant)", aliases: ["BP", "gunpowder", "KNO3/C/S", "black powder"],                                       category: "Pyrotechnic",        formula: "KNO₃/C/S 75/15/10", density: 1.70            },
  { name: "BKNO₃",                  roleHint: "Pyrotechnic igniter (boron/KNO₃)",   aliases: ["BKN", "BKNO3", "boron potassium nitrate"],                                           category: "Pyrotechnic",        formula: "B/KNO₃ 24/71",   density: 1.95              },
  { name: "Mg/NaNO₃",               roleHint: "Pyrotechnic flare (white/illuminant)", aliases: ["magnesium sodium nitrate", "Mg NaNO3 flare"],                                     category: "Pyrotechnic",        formula: "Mg/NaNO₃ 35/65", density: 1.80              },
  { name: "Flash powder",           roleHint: "Pyrotechnic (report / salute, very sensitive)", aliases: ["KClO4/Al", "potassium perchlorate aluminum", "flash comp"],             category: "Pyrotechnic",        formula: "KClO₄/Al 70/30", density: 1.60              },
  { name: "Thermite",               roleHint: "Pyrotechnic (incendiary / delay)",    aliases: ["Fe2O3/Al thermite", "iron oxide aluminum"],                                          category: "Pyrotechnic",        formula: "Fe₂O₃/Al 77/23", density: 3.60              },
  { name: "Delay composition",      roleHint: "Pyrotechnic (fuze delay)",             aliases: ["MnO2/Pb3O4/Si/Sb2S3", "delay comp", "delay mix"],                                  category: "Pyrotechnic",        formula: "MnO₂/Pb₃O₄/Si/Sb₂S₃", density: 4.0         },
  { name: "Smoke (HC)",             roleHint: "Screening smoke (hexachloroethane)",   aliases: ["HC smoke", "hexachloroethane smoke", "ZnCl2 smoke"],                               category: "Pyrotechnic",        formula: "C₂Cl₆/Zn/Al",    density: 1.80              },

  // ── Metal Fuels & High-Energy Additives ───────────────────────────────────
  { name: "Aluminum",               roleHint: "Metal fuel (standard)",              aliases: ["Aluminium", "Al", "AL", "aluminum powder"],                                           category: "Metal Fuel",         formula: "Al",              density: 2.70,  mw: 26.98  },
  { name: "Magnesium",              roleHint: "Metal fuel (flare / incendiary)",    aliases: ["Mg", "MG", "magnesium powder"],                                                       category: "Metal Fuel",         formula: "Mg",              density: 1.74,  mw: 24.31  },
  { name: "Boron",                  roleHint: "High-energy metal fuel (highest gravimetric energy)", aliases: ["B", "boron powder"],                                                category: "Metal Fuel",         formula: "B",               density: 2.34,  mw: 10.81  },
  { name: "Titanium",               roleHint: "Metal fuel (delay / pyrotechnic)",   aliases: ["Ti", "titanium powder"],                                                              category: "Metal Fuel",         formula: "Ti",              density: 4.51,  mw: 47.87  },
  { name: "Zirconium",              roleHint: "Metal fuel (ignition-sensitive, squib)", aliases: ["Zr", "zirconium powder"],                                                        category: "Metal Fuel",         formula: "Zr",              density: 6.51,  mw: 91.22  },
  { name: "Mg/Al alloy",            roleHint: "Metal fuel (pyrotechnic, better burn than Mg)", aliases: ["magnalium", "Mg-Al alloy", "magnesium aluminum"],                         category: "Metal Fuel",         formula: "Mg/Al",           density: 1.78              },
  { name: "Silicon",                roleHint: "Metal fuel (pyrotechnic delay)",      aliases: ["Si", "silicon powder"],                                                              category: "Metal Fuel",         formula: "Si",              density: 2.33,  mw: 28.09  },
  { name: "Tungsten",               roleHint: "Metal additive (fragmentation / high-density)", aliases: ["W", "tungsten powder"],                                                  category: "Metal Fuel",         formula: "W",               density: 19.3,  mw: 183.84 },
  { name: "Antimony trisulfide",    roleHint: "Pyrotechnic fuel (friction-sensitive)", aliases: ["Sb2S3", "antimony sulfide"],                                                     category: "Metal Fuel",         formula: "Sb₂S₃",           density: 4.56,  mw: 339.7  },
  { name: "Red phosphorus",         roleHint: "Pyrotechnic fuel / smoke",           aliases: ["RP", "red P", "red phosphorus"],                                                      category: "Metal Fuel",         formula: "P",               density: 2.34,  mw: 30.97  },
  { name: "Boron carbide",          roleHint: "High-energy ceramic fuel",           aliases: ["B4C", "B₄C"],                                                                         category: "Metal Fuel",         formula: "B₄C",             density: 2.52,  mw: 55.25  },
  { name: "Boron nitride",          roleHint: "Inert ceramic / moderator",          aliases: ["BN"],                                                                                 category: "Metal Fuel",         formula: "BN",              density: 2.10,  mw: 24.82  },
  { name: "Carbon",                 roleHint: "Fuel / inert filler",                aliases: ["C(gr)", "graphite", "carbon black"],                                                  category: "Metal Fuel",         formula: "C",               density: 2.26,  mw: 12.01  },

  // ── Burn-rate Catalysts & Modifiers ───────────────────────────────────────
  { name: "Iron oxide",             roleHint: "Burn-rate catalyst (AP/HTPB)",       aliases: ["Fe2O3", "FE2O3", "ferric oxide"],                                                     category: "Burn-rate Modifier", formula: "Fe₂O₃",           density: 5.24,  mw: 159.7  },
  { name: "Copper oxide",           roleHint: "Burn-rate catalyst (strong)",        aliases: ["CuO", "cupric oxide"],                                                                category: "Burn-rate Modifier", formula: "CuO",             density: 6.31,  mw: 79.55  },
  { name: "Copper chromite",        roleHint: "Burn-rate modifier (HTPB composites)", aliases: ["CuCr2O4", "Cu chromite"],                                                         category: "Burn-rate Modifier", formula: "CuCr₂O₄",         density: 5.00,  mw: 231.5  },
  { name: "Ferrocene",              roleHint: "Burn-rate accelerator (liquid, migrates)", aliases: ["ferrocene", "dicyclopentadienyliron"],                                         category: "Burn-rate Modifier", formula: "Fe(C₅H₅)₂",       density: 1.49,  mw: 186.0  },
  { name: "Catocene",               roleHint: "Burn-rate accelerator (stable ferrocene)", aliases: ["n-BuFe", "catocene", "n-butyl ferrocene"],                                    category: "Burn-rate Modifier", formula: "C₄H₉·Fe(C₅H₄)₂", density: 1.50              },
  { name: "Ammonium dichromate",    roleHint: "Burn-rate modifier (toxic, minimise)", aliases: ["(NH4)2Cr2O7", "ammonium dichromate"],                                              category: "Burn-rate Modifier", formula: "(NH₄)₂Cr₂O₇",     density: 2.115, mw: 252.1  },
  { name: "MnO₂",                   roleHint: "Burn-rate catalyst (pyrotechnic)",    aliases: ["manganese dioxide", "MnO2"],                                                         category: "Burn-rate Modifier", formula: "MnO₂",            density: 5.03,  mw: 86.94  },
  { name: "Copper phthalocyanine",  roleHint: "Burn-rate suppressant",              aliases: ["copper phthalocyanine", "CuPc"],                                                      category: "Burn-rate Modifier", formula: "C₃₂H₁₆CuN₈",     density: 1.63,  mw: 576.1  },
  { name: "Lead stearate",          roleHint: "Burn-rate modifier",                 aliases: ["PBSTEA", "lead octadecanoate"],                                                       category: "Burn-rate Modifier", formula: "Pb(C₁₈H₃₅O₂)₂",  density: 1.40,  mw: 774.2  },
  { name: "Oxamide",                roleHint: "Burn-rate coolant",                  aliases: ["oxamide", "ethanediamide"],                                                           category: "Burn-rate Modifier", formula: "C₂H₄N₂O₂",        density: 1.671, mw: 88.07  },

  // ── Chemical Stabilisers ───────────────────────────────────────────────────
  { name: "DPA",                    roleHint: "Stabiliser (NC/NG primary marker)",  aliases: ["diphenylamine", "diphenyl amine"],                                                    category: "Stabiliser",         formula: "C₁₂H₁₁N",        density: 1.158, mw: 169.2  },
  { name: "Ethyl centralite",       roleHint: "Stabiliser (EC, thermally stable)",  aliases: ["EC", "centralite I", "diethyldiphenylurea", "sym-diethyldiphenylurea"],              category: "Stabiliser",         formula: "C₁₇H₂₀N₂O",      density: 1.14,  mw: 268.4  },
  { name: "Methyl centralite",      roleHint: "Stabiliser / coolant",               aliases: ["MC", "methyl centralite", "dimethyldiphenylurea"],                                   category: "Stabiliser",         formula: "C₁₅H₁₆N₂O",      density: 1.18,  mw: 240.3  },
  { name: "Akardite II",            roleHint: "Stabiliser (XLDB / gun, high-temp)", aliases: ["Akardite 2", "methyl diphenyl urea", "1-methyl-3,3-diphenylurea"],                  category: "Stabiliser",         formula: "C₁₄H₁₄N₂O",      density: 1.17,  mw: 226.3  },
  { name: "2-NDPA",                 roleHint: "Stabiliser (alternative to DPA)",    aliases: ["2-nitrodiphenylamine", "NDPA"],                                                       category: "Stabiliser",         formula: "C₁₂H₁₀N₂O₂",     density: 1.18,  mw: 214.2  },
  { name: "Resorcinol",             roleHint: "Antioxidant (HTPB composite binder)", aliases: ["resorcinol", "1,3-dihydroxybenzene"],                                               category: "Stabiliser",         formula: "C₆H₆O₂",          density: 1.285, mw: 110.1  },
  { name: "MgO",                    roleHint: "Thermal stabiliser (polysulfide/PBAN)", aliases: ["magnesium oxide", "magnesia"],                                                    category: "Stabiliser",         formula: "MgO",              density: 3.58,  mw: 40.30  },
  { name: "AOX",                    roleHint: "Antioxidant (HTPB ageing)",           aliases: ["alkylated diphenylamine", "alkyl diphenylamine antioxidant"],                        category: "Stabiliser",         formula: "C₁₂H₁₁N·alkyl",  density: 1.10              },
  { name: "4-NDPA",                 roleHint: "Stabiliser (modern NATO gun propellant, more stable than DPA)", aliases: ["4-nitrodiphenylamine", "para-nitrodiphenylamine", "p-nitrodiphenylamine"],  category: "Stabiliser",         formula: "C₁₂H₁₀N₂O₂",     density: 1.38,  mw: 214.2  },
  { name: "MNA",                    roleHint: "Stabiliser (triple-base NC/NG/NQ gun propellants)",            aliases: ["N-methyl-p-nitroaniline", "N-methyl-4-nitroaniline", "methyl nitroaniline"],  category: "Stabiliser",         formula: "C₇H₈N₂O₂",        density: 1.21,  mw: 152.2  },
  { name: "PBN",                    roleHint: "Antioxidant/stabiliser (PBAN, polysulfide, HTPB composites)",  aliases: ["phenyl-beta-naphthylamine", "N-phenyl-2-naphthylamine", "phenyl naphthylamine"], category: "Stabiliser",        formula: "C₁₆H₁₃N",         density: 1.22,  mw: 219.3  },
  { name: "DPG",                    roleHint: "Stabiliser / cure accelerator (composite & nitramine propellants)", aliases: ["diphenylguanidine", "N,N'-diphenylguanidine", "1,3-diphenylguanidine"],  category: "Stabiliser",         formula: "C₁₃H₁₃N₃",        density: 1.13,  mw: 211.3  },
  { name: "Phenothiazine",          roleHint: "Radical-scavenger stabiliser (ADN-based / HTPB composite)",   aliases: ["thiodiphenylamine", "dibenzo-1,4-thiazine"],                                   category: "Stabiliser",         formula: "C₁₂H₉NS",          density: 1.36,  mw: 199.3  },

  // ── Bonding Agents & Crosslinkers ─────────────────────────────────────────
  { name: "HX-752",                 roleHint: "AP–binder bonding agent (HTPB)",      aliases: ["HX752", "bis-isophthal oxazolidine"],                                                category: "Bonding Agent",      formula: "—",               density: 1.10              },
  { name: "TEPAN",                  roleHint: "AP bonding agent (modern)",            aliases: ["TEPAN bonding agent", "tetraethylenepentamine acrylonitrile"],                       category: "Bonding Agent",      formula: "—",               density: 1.05              },
  { name: "MAPO",                   roleHint: "Bonding agent + crosslinker (legacy)", aliases: ["MAPO bonding agent", "tris(2-methyl-1-aziridinyl)phosphine oxide"],                 category: "Bonding Agent",      formula: "C₉H₁₈N₃OP",      density: 1.10              },
  { name: "MT-4",                   roleHint: "Multifunctional bonding agent (HTPB)", aliases: ["MT4 bonding agent"],                                                                category: "Bonding Agent",      formula: "—",               density: 1.10              },
  { name: "IPDI",                   roleHint: "Crosslinker / curing agent (HTPB)",   aliases: ["isophorone diisocyanate", "3-isocyanatomethyl-3,5,5-trimethylcyclohexyl isocyanate"], category: "Bonding Agent",    formula: "C₁₂H₁₈N₂O₂",     density: 1.062, mw: 222.3  },
  { name: "MDI",                    roleHint: "Crosslinker / curing agent (HTPB)",   aliases: ["methylene diphenyl diisocyanate", "4,4'-MDI"],                                       category: "Bonding Agent",      formula: "C₁₅H₁₀N₂O₂",     density: 1.197, mw: 250.3  },
  { name: "TDI",                    roleHint: "Crosslinker (HTPB/GAP, legacy/volatile)", aliases: ["toluene diisocyanate", "2,4-TDI"],                                             category: "Bonding Agent",      formula: "C₉H₆N₂O₂",        density: 1.22,  mw: 174.2  },
  { name: "HMDI",                   roleHint: "Crosslinker (GAP / polyNIMMO, non-yellowing)", aliases: ["hexamethylene diisocyanate", "HDI"],                                       category: "Bonding Agent",      formula: "C₈H₁₂N₂O₂",       density: 1.047, mw: 168.2  },
  { name: "DEZ",                    roleHint: "Cure catalyst (HTPB/IPDI rate control)", aliases: ["diethyl zinc", "diethylzinc", "zinc diethyl"],                                   category: "Bonding Agent",      formula: "Zn(C₂H₅)₂",       density: 1.21,  mw: 123.5  },

  // ── Nanomaterials & Advanced Additives ────────────────────────────────────
  { name: "Nano-aluminium",         roleHint: "Metal fuel (nano, 2–4× higher burn rate)", aliases: ["nAl", "nano Al", "nano aluminium", "ALEX"],                                  category: "Nanomaterial",       formula: "Al",              density: 2.70,  mw: 26.98  },
  { name: "Nano-CuO",               roleHint: "Catalyst (nano, enhanced activity)",  aliases: ["nCuO", "nano cupric oxide", "CuO nanopowder"],                                       category: "Nanomaterial",       formula: "CuO",             density: 6.31,  mw: 79.55  },
  { name: "Nano-MnO₂",              roleHint: "Catalyst (nanowire, high surface area)", aliases: ["nMnO2", "MnO2 nanowire", "manganese dioxide nanowire"],                         category: "Nanomaterial",       formula: "MnO₂",            density: 5.03,  mw: 86.94  },
  { name: "Graphene oxide",         roleHint: "Burn-rate modifier (research stage)", aliases: ["GO", "graphene oxide additive"],                                                      category: "Nanomaterial",       formula: "—",               density: 1.80              },
  { name: "CNTs",                   roleHint: "Mechanical reinforcement / conductivity modifier", aliases: ["carbon nanotubes", "MWCNT", "SWCNT", "CNT"],                           category: "Nanomaterial",       formula: "C",               density: 1.35              },
];

// Normalize string for fuzzy matching
function normIngredient(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Convert a DB component record to the local PropellantIngredient shape
function dbItemToIngredient(item: Record<string, unknown>): PropellantIngredient {
  const aliases = Array.isArray(item.aliases) ? (item.aliases as string[]) : [];
  const nameShort = (item.name_short as string | null) ?? "";
  const allAliases = nameShort && !aliases.includes(nameShort)
    ? [nameShort, ...aliases]
    : aliases;
  return {
    name: item.name_common as string,
    roleHint: (item.role_secondary as string | null) ?? (item.role_primary as string),
    aliases: allAliases,
    category: (item.category as string | null) ?? (item.role_primary as string),
    rolePrimary: (item.role_primary as string | null) ?? undefined,
    family: (item.family as string | null) ?? undefined,
    formula: (item.formula as string | null) ?? undefined,
    density: (item.density_g_cm3 as number | null) ?? undefined,
    mw: (item.molecular_weight as number | null) ?? undefined,
    is_custom: !!(item.is_custom as boolean),
    custom_id: (item.id as number | null) ?? undefined,
    cas: (item.cas as string | null) ?? undefined,
    hf_kj_mol: (item.hf_kj_mol as number | null) ?? undefined,
    ob_pct: (item.oxygen_balance_pct as number | null) ?? undefined,
    sources: Array.isArray(item.sources) ? (item.sources as string[]) : undefined,
  };
}

// ── Reactant DB cache (CAS / Hf / OB% / sources from YAML database) ──────────
// Fetched from /database/reactants; falls back to bundled reactants.json.
interface ReactantDbEntry {
  name: string;
  cas: string | null;
  hf_kj_mol: number | null;
  density_g_cm3: number | null;
  oxygen_balance_pct: number | null;
  sources: string[];
  class: string | null;
}
let _reactantDbMap: Map<string, ReactantDbEntry> | null = null;

function _normKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

async function _loadReactantDb(base: string): Promise<Map<string, ReactantDbEntry>> {
  if (_reactantDbMap !== null) return _reactantDbMap;
  let items: ReactantDbEntry[] = [];
  try {
    const resp = await fetch(`${base}/api/ballistics/database/reactants?limit=2000`);
    if (resp.ok) {
      const data = await resp.json() as { items?: ReactantDbEntry[] };
      items = data.items ?? [];
    }
  } catch { /* fallthrough to offline bundle */ }
  if (items.length === 0) {
    try {
      const resp = await fetch(`${(import.meta.env.BASE_URL ?? "/").replace(/\/$/, "")}/reactants.json`);
      if (resp.ok) {
        const data = await resp.json() as { reactants?: ReactantDbEntry[] };
        items = data.reactants ?? [];
      }
    } catch { /* no-op */ }
  }
  const map = new Map<string, ReactantDbEntry>();
  for (const entry of items) {
    if (entry.name) map.set(_normKey(entry.name), entry);
  }
  _reactantDbMap = map;
  return map;
}

// Module-level ingredient cache: populated once when the DB fetch succeeds.
// The hardcoded list is always the fallback.
let _dbIngredientCache: PropellantIngredient[] | null = null;

function useMergedIngredients(): PropellantIngredient[] {
  const [dbList, setDbList] = useState<PropellantIngredient[]>(_dbIngredientCache ?? []);

  useEffect(() => {
    if (_dbIngredientCache !== null) return;
    let cancelled = false;
    fetch("/api/ballistics/components?limit=5000")
      .then(r => r.ok ? r.json() : null)
      .then((data: { items?: unknown[] } | null) => {
        if (cancelled || !data?.items) return;
        const converted = data.items.map(i => dbItemToIngredient(i as Record<string, unknown>));
        _dbIngredientCache = converted;
        setDbList(converted);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  return useMemo(() => {
    if (!dbList.length) return PROPELLANT_INGREDIENTS;
    // DB items take priority; fill in any local-only items not yet in DB
    const dbNames = new Set(dbList.map(i => normIngredient(i.name)));
    const localOnly = PROPELLANT_INGREDIENTS.filter(i => !dbNames.has(normIngredient(i.name)));
    return [...dbList, ...localOnly];
  }, [dbList]);
}

// Search ingredient list and return ranked matches.
// Searches: name, formula, and all aliases.
function searchIngredients(query: string, list: PropellantIngredient[]): PropellantIngredient[] {
  const q = query.trim();
  if (!q) return list;
  const qn = normIngredient(q);
  const scored: Array<{ ing: PropellantIngredient; score: number }> = [];
  for (const ing of list) {
    // Include formula as a searchable token (formula search scores slightly lower than name/alias)
    const primaryTokens = [ing.name, ...ing.aliases];
    const formulaTokens = ing.formula ? [ing.formula] : [];
    const tokens = primaryTokens.map(t => ({ raw: t.toLowerCase(), norm: normIngredient(t), isFormula: false }))
      .concat(formulaTokens.map(t => ({ raw: t.toLowerCase(), norm: normIngredient(t), isFormula: true })));
    let best = -1;
    for (const { raw, norm, isFormula } of tokens) {
      const boost = isFormula ? -5 : 0; // formula matches score slightly lower than name/alias
      if (raw === q.toLowerCase() || norm === qn) { best = Math.max(best, 100 + boost); break; }
      if (raw.startsWith(q.toLowerCase()) || norm.startsWith(qn)) { best = Math.max(best, 70 + boost); }
      else if (raw.includes(q.toLowerCase()) || norm.includes(qn)) { best = Math.max(best, 40 + boost); }
    }
    if (best >= 0) scored.push({ ing, score: best });
  }
  return scored.sort((a, b) => b.score - a.score).map(x => x.ing);
}

// ── PickerCategoryContext ─────────────────────────────────────────────────────
// Shares the last-used class filter across all IngredientCombobox instances
// within the same BallisticsPage mount. Resets naturally when the page unmounts
// (SPA navigation) and can be explicitly cleared via the Reset button.
interface PickerCategoryCtx {
  lastCategory: string | null;
  setLastCategory: (cat: string | null) => void;
}
const PickerCategoryContext = createContext<PickerCategoryCtx>({
  lastCategory: null,
  setLastCategory: () => {},
});

// ── IngredientCombobox ────────────────────────────────────────────────────────
// Replaces the plain <input> in component pool / composition rows.
// Includes faceted filters: class pills, OB% range, density range.

const PICKER_OB_MIN = -300;
const PICKER_OB_MAX = 60;
const PICKER_DENSITY_MIN = 0.5;
const PICKER_DENSITY_MAX = 6.0;

function IngredientCombobox({
  value,
  onChange,
  onPick,
  placeholder,
  className,
  inputClassName,
}: {
  value: string;
  onChange: (val: string) => void;
  onPick?: (ing: PropellantIngredient) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
}) {
  const pickerCtx = useContext(PickerCategoryContext);
  const [open, setOpen] = useState(false);
  const [dropPos, setDropPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const [highlighted, setHighlighted] = useState(0);
  const [filterCategory, setFilterCategoryLocal] = useState<string | null>(pickerCtx.lastCategory);
  // Wrapper that keeps local state and shared context in sync
  function setFilterCategory(cat: string | null) {
    setFilterCategoryLocal(cat);
    pickerCtx.setLastCategory(cat);
  }
  const [obMin, setObMin] = useState(PICKER_OB_MIN);
  const [obMax, setObMax] = useState(PICKER_OB_MAX);
  const [densityMin, setDensityMin] = useState(PICKER_DENSITY_MIN);
  const [densityMax, setDensityMax] = useState(PICKER_DENSITY_MAX);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [sortKey, setSortKey]   = useState<"name" | "ob" | "density" | null>(null);
  const [sortDir, setSortDir]   = useState<"asc" | "desc">("asc");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  // Stable ref so the open-sync effect always reads the latest context value
  const pickerCtxRef = useRef(pickerCtx);
  pickerCtxRef.current = pickerCtx;
  const allIngredients = useMergedIngredients();

  // Unique categories derived from the full ingredient list
  const categories = useMemo(() => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const ing of allIngredients) {
      if (ing.category && !seen.has(ing.category)) {
        seen.add(ing.category);
        result.push(ing.category);
      }
    }
    return result.sort();
  }, [allIngredients]);

  // Whether OB% or density sliders are non-default
  const obActive = obMin !== PICKER_OB_MIN || obMax !== PICKER_OB_MAX;
  const densityActive = densityMin !== PICKER_DENSITY_MIN || densityMax !== PICKER_DENSITY_MAX;

  // Apply category + OB% + density filters, then text search
  const suggestions = useMemo(() => {
    let list = allIngredients;
    if (filterCategory) {
      list = list.filter(i => i.category === filterCategory);
    }
    if (obActive) {
      list = list.filter(i => i.ob_pct === undefined || (i.ob_pct >= obMin && i.ob_pct <= obMax));
    }
    if (densityActive) {
      list = list.filter(i => i.density === undefined || (i.density >= densityMin && i.density <= densityMax));
    }
    let result = searchIngredients(value, list).slice(0, value.trim() ? 10 : 14);

    // When no query, default to name-alpha; with query, default to relevance.
    // An explicit sortKey always overrides the default.
    const key = sortKey ?? (value.trim() ? null : "name");
    if (key) {
      const INF = sortDir === "asc" ? Infinity : -Infinity;
      result = [...result].sort((a, b) => {
        let cmp = 0;
        if (key === "name") {
          cmp = a.name.localeCompare(b.name);
        } else if (key === "ob") {
          const av = a.ob_pct ?? INF;
          const bv = b.ob_pct ?? INF;
          cmp = av - bv;
        } else {
          const av = a.density ?? INF;
          const bv = b.density ?? INF;
          cmp = av - bv;
        }
        return sortDir === "asc" ? cmp : -cmp;
      });
    }
    return result;
  }, [value, allIngredients, filterCategory, obMin, obMax, densityMin, densityMax, obActive, densityActive, sortKey, sortDir]);

  function handleSortClick(key: "name" | "ob" | "density") {
    if (sortKey === key) {
      if (sortDir === "asc") { setSortDir("desc"); }
      else { setSortKey(null); setSortDir("asc"); }
    } else {
      setSortKey(key); setSortDir("asc");
    }
  }

  function resetFilters() {
    setFilterCategory(null);
    setObMin(PICKER_OB_MIN);
    setObMax(PICKER_OB_MAX);
    setDensityMin(PICKER_DENSITY_MIN);
    setDensityMax(PICKER_DENSITY_MAX);
    setShowAdvanced(false);
    setSortKey(null);
    setSortDir("asc");
  }

  function openDropdown() {
    if (inputRef.current) {
      const rect = inputRef.current.getBoundingClientRect();
      setDropPos({ top: rect.bottom + 4, left: rect.left, width: Math.max(rect.width, 320) });
    }
    setOpen(true);
    setHighlighted(0);
  }

  function closeDropdown() {
    setOpen(false);
    setShowAdvanced(false); // collapse the slider panel; other filters persist
  }

  // Close on outside click — check both the wrapper and the portal div
  useEffect(() => {
    function handler(e: MouseEvent) {
      const target = e.target as Node;
      const inWrap = wrapRef.current?.contains(target);
      const inList = listRef.current?.contains(target);
      if (!inWrap && !inList) closeDropdown();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Sync class filter from shared context each time the picker opens.
  // Uses pickerCtxRef so the effect dep array is stable (only `open` changes).
  useEffect(() => {
    if (open) { setFilterCategoryLocal(pickerCtxRef.current.lastCategory); }
  }, [open]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open) { if (e.key === "ArrowDown") { openDropdown(); } return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setHighlighted(i => Math.min(i + 1, suggestions.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHighlighted(i => Math.max(i - 1, 0)); }
    else if (e.key === "Enter" && suggestions[highlighted]) {
      e.preventDefault();
      pick(suggestions[highlighted]);
    }
    else if (e.key === "Escape") { closeDropdown(); }
  }

  function pick(ing: PropellantIngredient) {
    onChange(ing.name);
    onPick?.(ing);
    closeDropdown();
    inputRef.current?.focus();
  }

  const anyFilterActive = filterCategory !== null || obActive || densityActive;

  return (
    <div ref={wrapRef} className={cn("relative", className)}>
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={e => { onChange(e.target.value); openDropdown(); }}
        onFocus={() => openDropdown()}
        onKeyDown={handleKeyDown}
        className={inputClassName ?? "w-full bg-transparent text-foreground focus:outline-none text-xs placeholder:text-muted-foreground/35"}
        autoComplete="off"
      />
      {open && dropPos && createPortal(
        <div
          ref={listRef}
          style={{ position: "fixed", top: dropPos.top, left: dropPos.left, width: dropPos.width, zIndex: 9999 }}
          className="rounded-lg border border-border/60 bg-popover shadow-xl overflow-hidden"
        >
          {/* ── Filter panel ── */}
          <div className="border-b border-border/40 px-2.5 pt-2 pb-1.5 space-y-1.5">
            {/* Advanced filters toggle */}
            <div className="flex items-center justify-between">
              <button
                onMouseDown={e => { e.preventDefault(); setShowAdvanced(v => !v); }}
                className="text-[10px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
              >
                <svg className={cn("w-2.5 h-2.5 transition-transform", showAdvanced && "rotate-90")} viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M2 1l3 3-3 3"/>
                </svg>
                OB% &amp; density
                {(obActive || densityActive) && (
                  <span className="w-1.5 h-1.5 rounded-full bg-primary/70 inline-block ml-0.5" />
                )}
              </button>
              {anyFilterActive && (
                <button
                  onMouseDown={e => { e.preventDefault(); resetFilters(); }}
                  className="text-[10px] text-muted-foreground/60 hover:text-destructive transition-colors"
                >
                  Reset
                </button>
              )}
            </div>

            {/* OB% and density sliders */}
            {showAdvanced && (
              <div className="space-y-2 pt-0.5">
                {/* OB% range */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[10px] text-muted-foreground">OB%</span>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {obMin === PICKER_OB_MIN ? "−∞" : obMin} → {obMax === PICKER_OB_MAX ? "+∞" : obMax}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="range"
                      min={PICKER_OB_MIN}
                      max={PICKER_OB_MAX}
                      step={5}
                      value={obMin}
                      onMouseDown={e => e.stopPropagation()}
                      onChange={e => { const v = Number(e.target.value); setObMin(Math.min(v, obMax - 5)); }}
                      className="flex-1 h-1 accent-primary cursor-pointer"
                    />
                    <input
                      type="range"
                      min={PICKER_OB_MIN}
                      max={PICKER_OB_MAX}
                      step={5}
                      value={obMax}
                      onMouseDown={e => e.stopPropagation()}
                      onChange={e => { const v = Number(e.target.value); setObMax(Math.max(v, obMin + 5)); }}
                      className="flex-1 h-1 accent-primary cursor-pointer"
                    />
                  </div>
                </div>
                {/* Density range */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[10px] text-muted-foreground">Density (g/cm³)</span>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {densityMin === PICKER_DENSITY_MIN ? "—" : densityMin.toFixed(1)} → {densityMax === PICKER_DENSITY_MAX ? "—" : densityMax.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="range"
                      min={PICKER_DENSITY_MIN}
                      max={PICKER_DENSITY_MAX}
                      step={0.1}
                      value={densityMin}
                      onMouseDown={e => e.stopPropagation()}
                      onChange={e => { const v = Number(e.target.value); setDensityMin(Math.min(v, densityMax - 0.1)); }}
                      className="flex-1 h-1 accent-primary cursor-pointer"
                    />
                    <input
                      type="range"
                      min={PICKER_DENSITY_MIN}
                      max={PICKER_DENSITY_MAX}
                      step={0.1}
                      value={densityMax}
                      onMouseDown={e => e.stopPropagation()}
                      onChange={e => { const v = Number(e.target.value); setDensityMax(Math.max(v, densityMin + 0.1)); }}
                      className="flex-1 h-1 accent-primary cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── Sort header ── */}
          {suggestions.length > 0 && (
            <div className="flex items-center gap-0 px-2 py-1 border-b border-border/25 bg-muted/15">
              {(["name", "ob", "density"] as const).map(key => {
                const label = key === "name" ? "Name" : key === "ob" ? "OB%" : "ρ";
                const active = sortKey === key || (sortKey === null && key === "name" && !value.trim());
                const dir = active ? (sortKey === null ? "asc" : sortDir) : null;
                return (
                  <button
                    key={key}
                    onMouseDown={e => { e.preventDefault(); handleSortClick(key); }}
                    title={`Sort by ${label}`}
                    className={cn(
                      "flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-medium transition-colors select-none",
                      active
                        ? "text-primary bg-primary/10"
                        : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-muted/40"
                    )}
                  >
                    {label}
                    <svg className="w-2.5 h-2.5 ml-0.5 shrink-0" viewBox="0 0 8 10" fill="none" stroke="currentColor" strokeWidth="1.4">
                      {(!dir || dir === "asc") && <path d="M4 7V2M2 4l2-2 2 2" opacity={dir === "asc" || !dir ? "1" : "0.25"} />}
                      {(!dir || dir === "desc") && <path d="M4 3v5M2 6l2 2 2-2" opacity={dir === "desc" || !dir ? "1" : "0.25"} />}
                    </svg>
                  </button>
                );
              })}
            </div>
          )}

          {/* ── Results list ── */}
          {suggestions.length === 0 ? (
            <div className="px-3 py-3 text-xs text-muted-foreground text-center">No matches</div>
          ) : (
            suggestions.map((ing, i) => {
              const qn = normIngredient(value);
              const matchedAlias = value.trim().length > 0 && qn !== normIngredient(ing.name)
                ? ing.aliases.find(a => normIngredient(a).includes(qn) || normIngredient(a).startsWith(qn))
                : undefined;
              const chipAliases = ing.aliases
                .filter(a => a.length <= 8 && /^[A-Z0-9₃₂-]+$/.test(a) && normIngredient(a) !== normIngredient(ing.name))
                .slice(0, 2);
              return (
                <div
                  key={ing.name}
                  onMouseDown={e => { e.preventDefault(); pick(ing); }}
                  onMouseEnter={() => setHighlighted(i)}
                  className={cn(
                    "px-3 py-1.5 cursor-pointer flex items-start justify-between gap-2 transition-colors",
                    i === highlighted ? "bg-primary/15" : "hover:bg-muted/40"
                  )}
                >
                  <div className="min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-xs font-medium text-foreground">{ing.name}</span>
                      {chipAliases.map(a => (
                        <span key={a} className="px-1 py-0 text-[10px] bg-primary/8 border border-primary/15 text-primary/50 rounded font-mono">{a}</span>
                      ))}
                    </div>
                    {matchedAlias && normIngredient(matchedAlias) !== normIngredient(ing.name) && (
                      <span className="text-[10px] text-muted-foreground/55 font-mono leading-none">also: {matchedAlias}</span>
                    )}
                    {(ing.ob_pct !== undefined || ing.density !== undefined) && (
                      <div className="flex items-center gap-2 mt-0.5">
                        {ing.ob_pct !== undefined && (
                          <span className="text-[10px] font-mono text-muted-foreground/60">
                            OB {ing.ob_pct > 0 ? "+" : ""}{ing.ob_pct.toFixed(1)}%
                          </span>
                        )}
                        {ing.density !== undefined && (
                          <span className="text-[10px] font-mono text-muted-foreground/60">
                            ρ {ing.density.toFixed(2)} g/cm³
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] text-primary/60 whitespace-nowrap mt-0.5 shrink-0 text-right max-w-[100px] leading-tight">{ing.roleHint}</span>
                </div>
              );
            })
          )}
        </div>,
        document.body
      )}
    </div>
  );
}

interface OptimizerPoolRow {
  component: string;
  role: string;
  min_fraction: string;
  max_fraction: string;
  mass_fraction?: string;
}

interface BeforeAfterRow {
  component: string;
  role: string;
  before_fraction: number;
  after_fraction: number;
}

interface OptimizerConstraintRow {
  type: string;
  component: string;
  value: string;
  pressure_mpa: string;
}

interface OptimizationCandidateComp {
  component: string;
  role: string;
  mass_fraction: number;
}

interface OptimizationCandidate {
  rank: number;
  score: number;
  composition: OptimizationCandidateComp[];
  isp_s: number | null;
  c_star_m_s: number | null;
  t_flame_k: number | null;
  density_g_cm3: number | null;
  impact_j: number | null;
  friction_n: number | null;
  burn_rate_mm_s: number | null;
  burn_time_proxy: number | null;
  total_impulse_ns?: number | null;
  provenance_tc: string;
}

type CandidateMetricKey = "isp_s" | "c_star_m_s" | "density_g_cm3" | "impact_j" | "burn_rate_mm_s";

// ── Grain Geometry ────────────────────────────────────────────────────────────

type GrainType = "bates" | "cylindrical_core" | "finocyl" | "star" | "end_burning";

interface GrainGeometryState {
  geometry_type: GrainType;
  outer_diameter_mm: string;
  port_diameter_mm: string;
  segment_length_mm: string;
  n_segments: string;
  n_fins: string;
  n_star_points: string;
  star_half_angle_deg: string;
}

const DEFAULT_GRAIN_GEOMETRY: GrainGeometryState = {
  geometry_type: "bates",
  outer_diameter_mm: "50",
  port_diameter_mm: "25",
  segment_length_mm: "200",
  n_segments: "4",
  n_fins: "6",
  n_star_points: "5",
  star_half_angle_deg: "30",
};

const GRAIN_GEOMETRY_LS_KEY    = "mjlabs.ballistics.grain_geometry.v1";
const MOTOR_PROP_MASS_LS_KEY   = "mjlabs.ballistics.motor_prop_mass_kg.v1";
const CUSTOM_JWL_LS_KEY        = "mjlabs.ballistics.custom_jwl_entries.v1";

const JWL_PARAM_CONFIG = {
  A:     { min: 100,   max: 3000,  margMin: 150,  margMax: 2500, unit: "GPa",   rangeLabel: "100–3000 GPa",   fullDesc: "Pressure coefficient A — typical range 100–3000 GPa" },
  B:     { min: 0.5,   max: 200,   margMin: 1,    margMax: 150,  unit: "GPa",   rangeLabel: "0.5–200 GPa",    fullDesc: "Pressure coefficient B — typical range 0.5–200 GPa" },
  R1:    { min: 2,     max: 8,     margMin: 2.5,  margMax: 7.5,  unit: "—",     rangeLabel: "2–8",            fullDesc: "Exponential decay parameter R₁ — typical range 2–8" },
  R2:    { min: 0.5,   max: 4,     margMin: 0.8,  margMax: 3.5,  unit: "—",     rangeLabel: "0.5–4",          fullDesc: "Exponential decay parameter R₂ — typical range 0.5–4" },
  omega: { min: 0.1,   max: 1.0,   margMin: 0.15, margMax: 0.9,  unit: "—",     rangeLabel: "0.1–1.0",        fullDesc: "Grüneisen parameter ω — typical range 0.1–1.0" },
  E0:    { min: 1,     max: 50,    margMin: 2,    margMax: 40,   unit: "GJ/m³", rangeLabel: "1–50 GJ/m³",    fullDesc: "Initial specific internal energy E₀ — typical range 1–50 GJ/m³" },
  rho0:  { min: 0.5,   max: 4.0,   margMin: 0.8,  margMax: 3.5,  unit: "g/cm³", rangeLabel: "0.5–4.0 g/cm³", fullDesc: "Reference (crystal) density ρ₀ — typical range 0.5–4.0 g/cm³" },
} as const satisfies Record<string, { min: number; max: number; margMin: number; margMax: number; unit: string; rangeLabel: string; fullDesc: string }>;

type JwlParamKey = keyof typeof JWL_PARAM_CONFIG;

function getJwlFieldState(key: JwlParamKey, value: string): "empty" | "ok" | "marginal" | "invalid" {
  if (!value || value.trim() === "") return "empty";
  const v = parseFloat(value);
  if (isNaN(v)) return "invalid";
  const cfg = JWL_PARAM_CONFIG[key];
  if (v < cfg.min || v > cfg.max) return "invalid";
  if (v < cfg.margMin || v > cfg.margMax) return "marginal";
  return "ok";
}
const _VALID_GRAIN_TYPES: ReadonlySet<GrainType> = new Set([
  "bates", "cylindrical_core", "finocyl", "star", "end_burning",
]);

function loadGrainGeometryFromStorage(): GrainGeometryState {
  if (typeof window === "undefined") return DEFAULT_GRAIN_GEOMETRY;
  try {
    const raw = window.localStorage.getItem(GRAIN_GEOMETRY_LS_KEY);
    if (!raw) return DEFAULT_GRAIN_GEOMETRY;
    const parsed = JSON.parse(raw) as Partial<GrainGeometryState>;
    const gt = parsed.geometry_type as GrainType | undefined;
    return {
      geometry_type:        gt && _VALID_GRAIN_TYPES.has(gt) ? gt : DEFAULT_GRAIN_GEOMETRY.geometry_type,
      outer_diameter_mm:    typeof parsed.outer_diameter_mm    === "string" ? parsed.outer_diameter_mm    : DEFAULT_GRAIN_GEOMETRY.outer_diameter_mm,
      port_diameter_mm:     typeof parsed.port_diameter_mm     === "string" ? parsed.port_diameter_mm     : DEFAULT_GRAIN_GEOMETRY.port_diameter_mm,
      segment_length_mm:    typeof parsed.segment_length_mm    === "string" ? parsed.segment_length_mm    : DEFAULT_GRAIN_GEOMETRY.segment_length_mm,
      n_segments:           typeof parsed.n_segments           === "string" ? parsed.n_segments           : DEFAULT_GRAIN_GEOMETRY.n_segments,
      n_fins:               typeof parsed.n_fins               === "string" ? parsed.n_fins               : DEFAULT_GRAIN_GEOMETRY.n_fins,
      n_star_points:        typeof parsed.n_star_points        === "string" ? parsed.n_star_points        : DEFAULT_GRAIN_GEOMETRY.n_star_points,
      star_half_angle_deg:  typeof parsed.star_half_angle_deg  === "string" ? parsed.star_half_angle_deg  : DEFAULT_GRAIN_GEOMETRY.star_half_angle_deg,
    };
  } catch {
    return DEFAULT_GRAIN_GEOMETRY;
  }
}

function loadMotorPropMassFromStorage(): string {
  if (typeof window === "undefined") return "1.0";
  try {
    const raw = window.localStorage.getItem(MOTOR_PROP_MASS_LS_KEY);
    if (!raw) return "1.0";
    const parsed = JSON.parse(raw);
    return typeof parsed === "string" ? parsed : "1.0";
  } catch {
    return "1.0";
  }
}

const _CUSTOM_JWL_STRING_KEYS: ReadonlyArray<keyof CustomJwlEntry> = [
  "compound", "A", "B", "R1", "R2", "omega", "E0", "rho0",
];

function loadCustomJwlFromStorage(): CustomJwlEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_JWL_LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CustomJwlEntry =>
      item !== null &&
      typeof item === "object" &&
      _CUSTOM_JWL_STRING_KEYS.every(k => typeof item[k] === "string")
    );
  } catch {
    return [];
  }
}

// ── Gun / Mortar Parameters ────────────────────────────────────────────────────

interface GunParamsState {
  bore_diameter_mm: string;
  barrel_length_mm: string;
  projectile_mass_g: string;
}

/** Defaults match the ballistics-engine GunParams schema defaults. */
const DEFAULT_GUN_PARAMS: GunParamsState = {
  bore_diameter_mm: "9.0",
  barrel_length_mm: "450.0",
  projectile_mass_g: "8.0",
};

interface GeomCompareCurve {
  geometry_type: string;
  label: string;
  burn_classification: string;
  t_ms: number[];
  thrust_n: number[];
  peak_thrust_n?: number | null;
  total_impulse_ns?: number | null;
  burn_time_s?: number | null;
}

const GEOM_COMPARE_COLORS: Record<string, string> = {
  bates:            "hsl(var(--primary))",
  cylindrical_core: "#10b981",
  finocyl:          "#f59e0b",
  star:             "#8b5cf6",
  end_burning:      "#ef4444",
};

interface OptimizeResult {
  candidates: OptimizationCandidate[];
  n_evaluated: number;
  n_feasible: number;
  objective: string;
  provenance: string;
  note?: string | null;
  before_after?: BeforeAfterRow[] | null;
}

interface CustomJwlEntry {
  compound: string;
  A: string;
  B: string;
  R1: string;
  R2: string;
  omega: string;
  E0: string;
  rho0: string;
}

type PhysicsData = NormalisedPhysicsResult;

interface BallisticResult {
  design_summary?: string;
  platform?: string;
  objective?: string;
  formulations?: Formulation[];
  safety_warnings?: string[];
  recommended_characterisation?: string[];
  next_steps?: string[];
}

/** Alias kept for local readability; shape is authoritative in shared-types. */
type Formulation = DesignFormulation;

// ── Formulation-label persistence ───────────────────────────────────────────────
const LS_FORMULATION_LABELS_KEY = "formulation_labels";

function formulationFingerprint(f: Formulation): string {
  const components = (f.composition ?? []).map(c => c.component).sort();
  return components.join("|");
}

function loadLabelMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LS_FORMULATION_LABELS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveLabelMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(LS_FORMULATION_LABELS_KEY, JSON.stringify(map));
  } catch { /* quota exceeded or private browsing — silently ignore */ }
}

function applyStoredLabels(result: BallisticResult): BallisticResult {
  if (!result.formulations?.length) return result;
  const labelMap = loadLabelMap();
  const formulations = result.formulations.map(f => {
    const fp = formulationFingerprint(f);
    const stored = labelMap[fp];
    return stored ? { ...f, label: stored } : f;
  });
  return { ...result, formulations };
}

// ── Helpers ─────────────────────────────────────────────────────────────────────

function confidenceCls(c?: string) {
  if (!c) return "bg-muted/30 text-muted-foreground/60 border-border/40";
  if (c === "literature_reported")    return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30";
  if (c === "strong_analog_evidence") return "bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30";
  if (c === "physics_computed")       return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30";
  if (c === "mechanistic_hypothesis") return "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30";
  return "bg-violet-500/15 text-violet-700 dark:text-violet-400 border-violet-500/30";
}

function fmt(v: number | null | undefined, unit: string, digits = 1) {
  if (v == null) return null;
  return `${v.toFixed(digits)} ${unit}`;
}

// ── Provenance Badge ─────────────────────────────────────────────────────────────

function ProvenanceBadge({ label, color }: { label: string; color: string }) {
  const cls: Record<string, string> = {
    green: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
    blue:  "bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30",
    amber: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
    gray:  "bg-muted/30 text-muted-foreground/60 border-border/40",
  };
  return (
    <span className={cn(
      "inline-block text-[13px] font-mono font-semibold px-1 py-0.5 rounded border leading-none whitespace-nowrap ml-1 align-middle",
      cls[color] ?? cls.gray,
    )}>
      {label}
    </span>
  );
}

// ── Physics Confidence Bar ───────────────────────────────────────────────────────

function PhysicsConfidenceBar({ confidence, tags }: { confidence: number; tags?: ProvenanceTag[] }) {
  const pct = Math.round(confidence * 100);
  const color = pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-muted-foreground/40";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Activity className="w-5 h-5 text-foreground" />
          <span className="text-xs font-bold uppercase tracking-wider text-foreground">
            Physics Confidence
          </span>
        </div>
        <span className="text-xs font-mono font-bold text-foreground/70">{pct}%</span>
      </div>
      <div className="w-full h-1.5 bg-muted/30 rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", color)}
          style={{ width: `${pct}%` }}
        />
      </div>
      {tags && tags.length > 0 && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {tags.map((t, i) => (
            <ProvenanceBadge key={i} label={t.label} color={t.color} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Burn-Rate Reference Law ──────────────────────────────────────────────────────
// Values are sourced from the backend evaluate response (reference_law field).

// ── Burn-Rate Curve Chart ────────────────────────────────────────────────────────

function computeAutoRange(chamberPressureMpa?: number | null): { pMin: number; pMax: number } {
  if (chamberPressureMpa != null && chamberPressureMpa > 0) {
    const pMin = Math.max(0.5, +(chamberPressureMpa / 3).toFixed(1));
    const pMax = Math.min(2000, +(chamberPressureMpa * 3).toFixed(1));
    return { pMin, pMax };
  }
  return { pMin: 1, pMax: 400 };
}

function getBurnRegime(n: number): { label: string; colorClass: string; title: string } {
  if (n < 0.2) {
    return {
      label: "Plateau",
      colorClass: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
      title: `n = ${n.toFixed(3)} — plateau regime (n < 0.2): burn rate is nearly pressure-insensitive`,
    };
  }
  if (n <= 0.5) {
    return {
      label: "Mesa",
      colorClass: "bg-sky-500/15 text-sky-600 border-sky-500/30",
      title: `n = ${n.toFixed(3)} — mesa regime (0.2 ≤ n ≤ 0.5): moderate pressure sensitivity`,
    };
  }
  return {
    label: "Cliff – unstable",
    colorClass: "bg-rose-500/15 text-rose-600 border-rose-500/30",
    title: `n = ${n.toFixed(3)} — cliff regime (n > 0.5): high pressure sensitivity, potentially unstable`,
  };
}

function BurnRateCurveChart({
  reg,
  referenceLaw,
  provenanceTags,
  chamberPressureMpa,
  platform,
}: {
  reg?: { a?: number; n?: number; r2?: number; law_form?: string; reference?: string };
  referenceLaw?: { a: number; n: number; label: string; pressure_min_mpa?: number | null; pressure_max_mpa?: number | null; citation?: string | null } | null;
  provenanceTags?: ProvenanceTag[];
  chamberPressureMpa?: number | null;
  platform?: string;
}) {
  const a = reg?.a;
  const n = reg?.n;
  const burnRegime = n != null ? getBurnRegime(n) : null;
  const chartRef = useRef<HTMLDivElement>(null);

  const autoRange = useMemo(() => computeAutoRange(chamberPressureMpa), [chamberPressureMpa]);

  const storageKey = `burnRatePressureRange_${platform ?? "default"}`;

  const readStoredRange = (): { pMin: number; pMax: number } | null => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        typeof parsed.pMin === "number" &&
        typeof parsed.pMax === "number" &&
        parsed.pMin >= 0.1 &&
        parsed.pMax > parsed.pMin
      ) {
        return { pMin: parsed.pMin, pMax: parsed.pMax };
      }
    } catch {
    }
    return null;
  };

  const stored = readStoredRange();

  const [isManualRange, setIsManualRange] = useState(() => stored !== null);
  const [pMin, setPMin] = useState(stored ? stored.pMin : autoRange.pMin);
  const [pMax, setPMax] = useState(stored ? stored.pMax : autoRange.pMax);
  const [inputMin, setInputMin] = useState(stored ? String(stored.pMin) : String(autoRange.pMin));
  const [inputMax, setInputMax] = useState(stored ? String(stored.pMax) : String(autoRange.pMax));

  useEffect(() => {
    if (isManualRange) return;
    setPMin(autoRange.pMin);
    setPMax(autoRange.pMax);
    setInputMin(String(autoRange.pMin));
    setInputMax(String(autoRange.pMax));
  }, [autoRange.pMin, autoRange.pMax, isManualRange]);

  useEffect(() => {
    const rehydrated = readStoredRange();
    if (rehydrated) {
      setPMin(rehydrated.pMin);
      setPMax(rehydrated.pMax);
      setInputMin(String(rehydrated.pMin));
      setInputMax(String(rehydrated.pMax));
      setIsManualRange(true);
    } else {
      setPMin(autoRange.pMin);
      setPMax(autoRange.pMax);
      setInputMin(String(autoRange.pMin));
      setInputMax(String(autoRange.pMax));
      setIsManualRange(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const saveRangeToStorage = useCallback((lo: number, hi: number) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ pMin: lo, pMax: hi }));
    } catch {
    }
  }, [storageKey]);

  const applyRange = () => {
    const lo = parseFloat(inputMin);
    const hi = parseFloat(inputMax);
    if (!isNaN(lo) && !isNaN(hi) && lo >= 0.1 && hi > lo) {
      setPMin(lo);
      setPMax(hi);
      setIsManualRange(true);
      saveRangeToStorage(lo, hi);
    }
  };

  const resetRange = () => {
    setPMin(autoRange.pMin);
    setPMax(autoRange.pMax);
    setInputMin(String(autoRange.pMin));
    setInputMax(String(autoRange.pMax));
    setIsManualRange(false);
    try { localStorage.removeItem(storageKey); } catch { }
  };

  const pMinRef = useRef(pMin);
  const pMaxRef = useRef(pMax);
  useEffect(() => { pMinRef.current = pMin; }, [pMin]);
  useEffect(() => { pMaxRef.current = pMax; }, [pMax]);

  const touchRef = useRef<{ dist: number; pMin: number; pMax: number } | null>(null);

  const applyZoom = useCallback((newMin: number, newMax: number) => {
    const lo = Math.max(0.1, newMin);
    const hi = Math.min(2000, newMax);
    if (hi > lo + 0.1) {
      setPMin(lo);
      setPMax(hi);
      setInputMin(lo.toFixed(2));
      setInputMax(hi.toFixed(2));
      setIsManualRange(true);
      saveRangeToStorage(lo, hi);
    }
  }, [saveRangeToStorage]);

  useEffect(() => {
    const el = chartRef.current;
    if (!el) return;

    const ZOOM_FACTOR = 0.85;
    const LEFT_MARGIN = 56;
    const RIGHT_MARGIN = 10;

    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const rect = el!.getBoundingClientRect();
      const usableWidth = rect.width - LEFT_MARGIN - RIGHT_MARGIN;
      const mouseX = e.clientX - rect.left - LEFT_MARGIN;
      const fraction = Math.max(0, Math.min(1, mouseX / usableWidth));
      const curMin = pMinRef.current;
      const curMax = pMaxRef.current;
      const pivot = curMin + fraction * (curMax - curMin);
      const factor = e.deltaY > 0 ? 1 / ZOOM_FACTOR : ZOOM_FACTOR;
      applyZoom(pivot - factor * (pivot - curMin), pivot + factor * (curMax - pivot));
    }

    function onTouchStart(e: TouchEvent) {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        touchRef.current = {
          dist: Math.sqrt(dx * dx + dy * dy),
          pMin: pMinRef.current,
          pMax: pMaxRef.current,
        };
      }
    }

    function onTouchMove(e: TouchEvent) {
      if (e.touches.length === 2 && touchRef.current) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const scale = touchRef.current.dist / dist;
        const { pMin: initMin, pMax: initMax } = touchRef.current;
        const mid = (initMin + initMax) / 2;
        const halfRange = ((initMax - initMin) / 2) * scale;
        applyZoom(mid - halfRange, mid + halfRange);
      }
    }

    function onTouchEnd() {
      touchRef.current = null;
    }

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);

    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [applyZoom]);

  const chartData = useMemo(() => {
    if (a == null || n == null) return null;

    const isUserCalibrated = referenceLaw != null && (
      provenanceTags?.some(t => t.source === "db_calibration") ??
      (Math.abs(a - referenceLaw.a) > 1e-6 || Math.abs(n - referenceLaw.n) > 1e-6)
    );

    const NUM_POINTS = 80;
    const P_MIN = Math.max(0.1, pMin);
    const P_MAX = Math.max(P_MIN + 0.1, pMax);

    const points = Array.from({ length: NUM_POINTS }, (_, i) => {
      const P = P_MIN + (i * (P_MAX - P_MIN)) / (NUM_POINTS - 1);
      const r_calibrated = a * Math.pow(Math.max(P, 1e-9), n);
      const r_reference =
        isUserCalibrated && referenceLaw
          ? +(referenceLaw.a * Math.pow(Math.max(P, 1e-9), referenceLaw.n)).toFixed(3)
          : undefined;
      return {
        p: +P.toFixed(2),
        r_used: +r_calibrated.toFixed(3),
        r_ref: r_reference,
      };
    });

    return { points, isUserCalibrated, refLaw: referenceLaw };
  }, [a, n, referenceLaw, provenanceTags, pMin, pMax]);

  if (!chartData) return null;

  const { points, isUserCalibrated, refLaw } = chartData;

  const axisProps = {
    tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };

  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };

  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  const noClassReference = referenceLaw == null;
  const calibratedLabel = isUserCalibrated ? "Calibrated" : (noClassReference ? "Modeled" : "Reference");
  const calibratedColor = CHART_COLORS.burnRate;
  const referenceColor = CHART_COLORS.pc;

  const isOpPressureInRange =
    chamberPressureMpa != null && chamberPressureMpa >= pMin && chamberPressureMpa <= pMax;

  const calibratedPMin = referenceLaw?.pressure_min_mpa ?? null;
  const calibratedPMax = referenceLaw?.pressure_max_mpa ?? null;

  const isOpOutsideCalibratedRange =
    chamberPressureMpa != null &&
    (calibratedPMin != null || calibratedPMax != null) &&
    (
      (calibratedPMin != null && chamberPressureMpa < calibratedPMin) ||
      (calibratedPMax != null && chamberPressureMpa > calibratedPMax)
    );

  const opBurnRate = useMemo(() => {
    if (a == null || n == null || chamberPressureMpa == null || chamberPressureMpa <= 0) return null;
    return +(a * Math.pow(chamberPressureMpa, n)).toFixed(3);
  }, [a, n, chamberPressureMpa]);

  const opScatterData = useMemo(() => {
    if (!isOpPressureInRange || opBurnRate == null || chamberPressureMpa == null) return [];
    return [{ p: chamberPressureMpa, r_op: opBurnRate }];
  }, [isOpPressureInRange, opBurnRate, chamberPressureMpa]);

  const isCustomRange = pMin !== autoRange.pMin || pMax !== autoRange.pMax;

  const [csvCopied, setCsvCopied] = useState(false);

  const handleDownloadCSV = useCallback(() => {
    if (!chartData) return;
    const { points: pts } = chartData;
    const meta: string[] = [];
    const lawForm = reg?.law_form ?? "r = a * P^n";
    meta.push(`# Law form: ${lawForm}`);
    if (reg?.a != null) meta.push(`# a: ${reg.a}`);
    if (reg?.n != null) meta.push(`# n: ${reg.n}`);
    if (reg?.r2 != null) meta.push(`# R²: ${reg.r2}`);
    if (chamberPressureMpa != null) meta.push(`# Chamber pressure (MPa): ${chamberPressureMpa}`);
    const rows: string[] = [...meta, "pressure_mpa,burn_rate_calibrated_mm_s,burn_rate_reference_mm_s"];
    for (const pt of pts) {
      rows.push([pt.p, pt.r_used, pt.r_ref ?? ""].join(","));
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(blob);
    anchor.download = "burn_rate_curve.csv";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 5000);
  }, [chartData, reg, chamberPressureMpa]);

  const handleCopyCSV = useCallback(() => {
    if (!chartData) return;
    const { points: pts } = chartData;
    const rows: string[] = ["pressure_mpa,burn_rate_calibrated_mm_s,burn_rate_reference_mm_s"];
    for (const pt of pts) {
      rows.push([pt.p, pt.r_used, pt.r_ref ?? ""].join(","));
    }
    const text = rows.join("\n");
    if (!navigator.clipboard) {
      toast.error("Clipboard not available in this browser");
      return;
    }
    navigator.clipboard.writeText(text).then(() => {
      setCsvCopied(true);
      setTimeout(() => setCsvCopied(false), 2000);
    }).catch(() => {
      toast.error("Failed to copy to clipboard");
    });
  }, [chartData]);

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-xs text-foreground font-bold tracking-wide">
          <BurnRate className="text-foreground" /> vs Chamber Pressure
        </p>
        <div className="flex items-center gap-2">
          <ExportButton
            onClick={() => chartRef.current && downloadSvgAsPng(chartRef.current, "burn_rate_curve.png")}
            label="Download PNG"
          />
          <ExportButton onClick={handleDownloadCSV} label="Download CSV" />
          <CopyButton onClick={handleCopyCSV} copied={csvCopied} />
          {chamberPressureMpa != null && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground/60">
              <span className="inline-block w-2 h-2 rounded-full bg-rose-500/70" />
              {chamberPressureMpa.toFixed(1)} MPa op.
            </span>
          )}
          {burnRegime != null && (
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded border text-xs font-semibold ${burnRegime.colorClass}`}
              title={burnRegime.title}
            >
              {burnRegime.label}
            </span>
          )}
          {isUserCalibrated && refLaw && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground/60">
              <span className="inline-block w-4 h-0.5 bg-amber-500/70 rounded" />
              {refLaw.label}
            </span>
          )}
          <span className="flex items-center gap-1 text-xs text-muted-foreground/60">
            <span
              className="inline-block w-4 h-0.5 rounded"
              style={{ backgroundColor: calibratedColor }}
            />
            {calibratedLabel}
          </span>
        </div>
      </div>
      {/* No class-specific reference notice */}
      {noClassReference && (
        <div className="flex items-center gap-1.5 px-2 py-1.5 mb-2 bg-muted/10 border border-border/30 rounded text-xs text-muted-foreground/60 leading-snug">
          <Info className="w-3 h-3 shrink-0 opacity-60" />
          <span>No class-specific reference curve available — curve shows modeled burn rate only.</span>
        </div>
      )}
      {/* Pressure range controls */}
      <div className="flex items-center gap-1.5 mb-2">
        <Sliders className="w-3 h-3 text-muted-foreground/40 shrink-0" />
        <span className="text-xs text-foreground shrink-0">Range:</span>
        <input
          type="number"
          min={0.1}
          step={1}
          value={inputMin}
          onChange={e => setInputMin(e.target.value)}
          onKeyDown={e => e.key === "Enter" && applyRange()}
          className="w-16 px-1.5 py-0.5 text-xs font-mono bg-muted/20 border border-border/40 rounded focus:outline-none focus:border-primary/50 text-foreground/80"
          placeholder="min"
          aria-label="Minimum pressure (MPa)"
        />
        <span className="text-xs text-muted-foreground/40">–</span>
        <input
          type="number"
          min={0.2}
          step={1}
          value={inputMax}
          onChange={e => setInputMax(e.target.value)}
          onKeyDown={e => e.key === "Enter" && applyRange()}
          className="w-16 px-1.5 py-0.5 text-xs font-mono bg-muted/20 border border-border/40 rounded focus:outline-none focus:border-primary/50 text-foreground/80"
          placeholder="max"
          aria-label="Maximum pressure (MPa)"
        />
        <span className="text-xs text-muted-foreground/40">MPa</span>
        <button
          onClick={applyRange}
          className="px-1.5 py-0.5 text-xs font-medium bg-primary/10 hover:bg-primary/20 border border-primary/30 rounded transition-colors text-primary/80"
        >
          Apply
        </button>
        {(isManualRange || isCustomRange) && (
          <button
            onClick={resetRange}
            className="px-1.5 py-0.5 text-xs font-medium bg-muted/20 hover:bg-muted/30 border border-border/30 rounded transition-colors text-muted-foreground/60"
          >
            Reset to auto
          </button>
        )}
      </div>
      <div ref={chartRef} className="h-96 w-full px-16 text-[24px]" style={{ cursor: "zoom-in", touchAction: "pan-x" }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 6, right: 24, bottom: 28, left: 20 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="p"
              type="number"
              domain={[pMin, pMax]}
              label={{ value: "Pressure (MPa)", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
              {...axisProps}
            />
            <YAxis
              type="number"
              domain={[0, "auto"]}
              tickCount={5}
              label={<BurnRateSvgAxisLabel />}
              width={72}
              {...axisProps}
            />
            <ReTooltip
              contentStyle={tooltipStyle}
              content={({ active, payload, label }) => {
                if (!active || !payload || payload.length === 0) return null;
                const isOp =
                  opScatterData.length > 0 &&
                  Math.abs(Number(label) - opScatterData[0].p) < 0.01 &&
                  payload.some(p => p.name === "r_op");
                if (isOp) {
                  const opVal = opScatterData[0].r_op;
                  return (
                    <div style={tooltipStyle}>
                      <p style={{ margin: 0, fontWeight: 600, color: "hsl(var(--destructive))" }}>
                        {`Operating point: P = ${Number(label).toFixed(2)} MPa, ṙ = ${opVal.toFixed(2)} mm/s`}
                      </p>
                    </div>
                  );
                }
                return (
                  <div style={tooltipStyle}>
                    <p style={{ margin: "0 0 2px", fontWeight: 600 }}>
                      {`P = ${Number(label).toFixed(2)} MPa`}
                    </p>
                    {payload.map((p, i) => (
                      <p key={i} style={{ margin: 0, color: p.color }}>
                        {`${Number(p.value).toFixed(2)} mm/s`}
                        <span style={{ color: "hsl(var(--muted-foreground) / 0.7)", marginLeft: 4 }}>
                          {p.name === "r_used" ? calibratedLabel : refLaw?.label}
                        </span>
                      </p>
                    ))}
                  </div>
                );
              }}
            />
            {isUserCalibrated && (
              <Line
                type="monotone"
                dataKey="r_ref"
                stroke={referenceColor}
                strokeWidth={2.2}
                strokeDasharray="4 3"
                dot={false}
                isAnimationActive={false}
                name="r_ref"
              />
            )}
            <Line
              type="monotone"
              dataKey="r_used"
              stroke={calibratedColor}
              strokeWidth={2.2}
              dot={false}
              isAnimationActive={false}
              name="r_used"
            />
            {/* Shade the extrapolated (out-of-calibration) pressure region(s) */}
            {calibratedPMin != null && calibratedPMin > pMin && (
              <ReferenceArea
                x1={pMin}
                x2={Math.min(calibratedPMin, pMax)}
                fill={`${CHART_COLORS.tf}14`}
                stroke={`${CHART_COLORS.tf}40`}
                strokeDasharray="3 2"
                strokeWidth={1}
                label={{ value: "extrapolated", position: "insideTopLeft", fontSize: 10, fill: `${CHART_COLORS.tf}B3` }}
              />
            )}
            {calibratedPMax != null && calibratedPMax < pMax && (
              <ReferenceArea
                x1={Math.max(calibratedPMax, pMin)}
                x2={pMax}
                fill={`${CHART_COLORS.tf}14`}
                stroke={`${CHART_COLORS.tf}40`}
                strokeDasharray="3 2"
                strokeWidth={1}
                label={{ value: "extrapolated", position: "insideTopRight", fontSize: 10, fill: `${CHART_COLORS.tf}B3` }}
              />
            )}
            {isOpPressureInRange && (
              <ReferenceLine
                x={chamberPressureMpa!}
                stroke="hsl(var(--destructive) / 0.4)"
                strokeDasharray="3 2"
                strokeWidth={1}
              />
            )}
            {opScatterData.length > 0 && (
              <Scatter
                data={opScatterData}
                dataKey="r_op"
                name="r_op"
                fill="hsl(var(--destructive))"
                stroke="hsl(var(--background))"
                strokeWidth={2.2}
                r={5}
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted-foreground/40 mt-1 leading-snug">
        {isUserCalibrated
          ? `Calibrated law r = ${a}·P^${n} (solid) vs ${refLaw?.label} r = ${refLaw?.a}·P^${refLaw?.n} (dashed)`
          : `Reference law r = ${a}·P^${n}`}
        {reg?.r2 != null ? `  ·  R² = ${reg.r2.toFixed(3)}` : ""}
        {chamberPressureMpa != null ? `  ·  op. pressure ${chamberPressureMpa.toFixed(1)} MPa` : ""}
        {burnRegime != null && n != null ? `  ·  ${burnRegime.label} regime (n = ${n.toFixed(3)})` : ""}
      </p>
      {isOpOutsideCalibratedRange && chamberPressureMpa != null && (
        <div className="flex items-start gap-1.5 mt-1.5 px-2 py-1.5 bg-amber-500/10 border border-amber-500/30 rounded text-xs leading-snug">
          <AlertTriangle className="w-3 h-3 text-amber-500/80 flex-shrink-0 mt-0.5" />
          <span className="text-amber-600/80 dark:text-amber-400/80">
            <strong>Extrapolation warning:</strong> operating pressure {chamberPressureMpa.toFixed(1)} MPa is outside the calibrated range
            {calibratedPMin != null && calibratedPMax != null
              ? ` (${calibratedPMin}–${calibratedPMax} MPa)`
              : calibratedPMin != null
              ? ` (≥ ${calibratedPMin} MPa)`
              : ` (≤ ${calibratedPMax} MPa)`}.
            {" "}The burn-rate law r = a·P^n is an extrapolation here and may not be accurate.
          </span>
        </div>
      )}
      {refLaw?.citation && (
        <p className="text-xs text-muted-foreground/40 mt-1 leading-snug italic">
          Ref. source: {refLaw.citation}
        </p>
      )}
    </div>
  );
}

// Shared tooltip base style (used by CHART_TOOLTIP_BASE_STYLE and inline tooltips)
const CHART_TOOLTIP_BASE_STYLE: React.CSSProperties = {
  backgroundColor: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border) / 0.6)",
  borderRadius: 6,
  fontSize: 14,
  color: "hsl(var(--foreground))",
  padding: "6px 10px",
};

// Custom Recharts tooltip content for single-series Isp charts.
// Renders a semantic-color dot + symbol-colored label so the tooltip matches
// the chem-sym visual language.  Recharts clones this element and injects
// active/payload/label as props at runtime.
function IspTooltipContent({
  active,
  payload,
  label,
  labelFormatter,
  seriesColor = CHART_COLORS.isp,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number | null; color?: string }>;
  label?: number;
  labelFormatter: (l: number) => string;
  seriesColor?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0];
  const color = entry.color ?? seriesColor;
  return (
    <div style={CHART_TOOLTIP_BASE_STYLE}>
      {label != null && (
        <p style={{ margin: "0 0 3px", fontWeight: 600, color: "hsl(var(--foreground))" }}>
          {labelFormatter(label)}
        </p>
      )}
      <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 5 }}>
        <span
          style={{
            display: "inline-block",
            width: 8,
            height: 8,
            borderRadius: "50%",
            backgroundColor: color,
            flexShrink: 0,
          }}
        />
        <span style={{ color, fontWeight: 600 }}>{entry.name}</span>
        <span style={{ marginLeft: 2 }}>
          {entry.value != null ? `${Number(entry.value).toFixed(1)} s` : "—"}
        </span>
      </p>
    </div>
  );
}

// ── SVG axis-label helper — renders Isp with proper subscript inside Recharts SVG ──
function IspSvgAxisLabel({
  viewBox,
  prefix = "",
}: {
  viewBox?: { x: number; y: number; width: number; height: number };
  prefix?: string;
}) {
  if (!viewBox) return null;
  const { x, y, height } = viewBox;
  const cx = x + 7;
  const cy = y + height / 2;
  return (
    <text
      x={0}
      y={0}
      transform={`translate(${cx},${cy}) rotate(-90)`}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={13}
      fontWeight={700}
      fill="hsl(var(--foreground))"
      style={{ fontFamily: "inherit" }}
    >
      {prefix && <tspan fontWeight={700}>{prefix} </tspan>}
      <tspan fontWeight={700} fill={CHART_COLORS.isp}>I</tspan>
      <tspan fontWeight={700} fontSize={10} dy={4} fill={CHART_COLORS.isp}>sp</tspan>
      <tspan dy={-4} fontWeight={700} fill="hsl(var(--foreground))"> (s)</tspan>
    </text>
  );
}

// ── Burn-rate SVG axis label — ṙ (mm/s) in CHART_COLORS.burnRate ─────────────

function BurnRateSvgAxisLabel({
  viewBox,
  fontSize = 17,
  dx = 7,
}: {
  viewBox?: { x: number; y: number; width: number; height: number };
  /** Font size passed through to the SVG text element. Defaults to 13. */
  fontSize?: number;
  /** Horizontal offset from the left edge of the viewBox. Defaults to 7. */
  dx?: number;
}) {
  if (!viewBox) return null;
  const { x, y, height } = viewBox;
  const cx = x + dx;
  const cy = y + height / 2;
  return (
    <text
      x={0}
      y={0}
      transform={`translate(${cx},${cy}) rotate(-90)`}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={fontSize}
      fontWeight={700}
      fill="hsl(var(--foreground))"
      style={{ fontFamily: "inherit" }}
    >
      <tspan fontWeight={700} fill={CHART_COLORS.burnRate}>ṙ</tspan>
      <tspan fontWeight={700} fill="hsl(var(--foreground))"> (mm/s)</tspan>
    </text>
  );
}

// ── Generic Y-axis SVG label components ────────────────────────────────────────

function GenericYAxisLabelLeft({
  viewBox,
  value,
  color,
  fontSize = 17,
}: {
  viewBox?: { x: number; y: number; width: number; height: number };
  value?: string;
  color?: string;
  fontSize?: number;
}) {
  if (!viewBox) return null;
  const { x, y, height } = viewBox;
  return (
    <text
      x={0}
      y={0}
      transform={`translate(${x + 7},${y + height / 2}) rotate(-90)`}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={fontSize}
      fontWeight={700}
      fill={color || "hsl(var(--foreground))"}
      style={{ fontFamily: "inherit" }}
    >
      {value}
    </text>
  );
}

function GenericYAxisLabelRight({
  viewBox,
  value,
  color,
  fontSize = 17,
}: {
  viewBox?: { x: number; y: number; width: number; height: number };
  value?: string;
  color?: string;
  fontSize?: number;
}) {
  if (!viewBox) return null;
  const { x, y, width, height } = viewBox;
  return (
    <text
      x={0}
      y={0}
      transform={`translate(${x + width - 7},${y + height / 2}) rotate(90)`}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={fontSize}
      fontWeight={700}
      fill={color || "hsl(var(--foreground))"}
      style={{ fontFamily: "inherit" }}
    >
      {value}
    </text>
  );
}

// ── Isp vs O/F Ratio Chart ──────────────────────────────────────────────────────

function IspVsOfChart({
  ispOfCurve,
  onApplyOptimalOf,
}: {
  ispOfCurve: IspOfCurve;
  onApplyOptimalOf?: (optimalOf: number) => void;
}) {
  const { curve, current_of, optimal_of, optimal_isp_s, note, of_range, propellant_class } = ispOfCurve;
  const chartRef = useRef<HTMLDivElement>(null);
  const [csvCopied, setCsvCopied] = useState(false);

  const chartData = useMemo(() => {
    if (!curve || curve.length === 0) return null;
    return curve.map(pt => ({
      of: pt.of_ratio,
      isp: pt.isp_s,
    }));
  }, [curve]);

  const csvText = useMemo(() => {
    if (!curve || curve.length === 0) return "";
    return ["o_f_mass_ratio,isp_delivered_s", ...curve.map(pt => `${pt.of_ratio},${pt.isp_s}`)].join("\n");
  }, [curve]);

  const handleDownloadCSV = () => {
    if (!csvText) return;
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "isp_of_sweep.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  const handleCopyCSV = () => {
    if (!csvText) return;
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(csvText).then(() => {
      setCsvCopied(true);
      setTimeout(() => setCsvCopied(false), 2000);
    }).catch(() => {});
  };

  if (!chartData) return null;

  const axisProps = {
    tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };

  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };

  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  const currentIsp = current_of != null
    ? curve.find(p => Math.abs(p.of_ratio - current_of) < 0.051)?.isp_s ?? null
    : null;

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-xs text-muted-foreground/50 font-medium capitalize tracking-wide">
          <ISp className="text-muted-foreground/50" /> vs O/F Ratio (CEA sweep)
        </p>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {optimal_of != null && optimal_isp_s != null && (
            <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-mono">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
              Optimal O/F = {optimal_of.toFixed(1)} ({optimal_isp_s.toFixed(0)} s)
            </span>
          )}
          {current_of != null && (
            <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 font-mono">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500" />
              Current O/F = {current_of.toFixed(2)}{currentIsp != null ? ` (${currentIsp.toFixed(0)} s)` : ""}
            </span>
          )}
          {optimal_of != null && onApplyOptimalOf && (
            <button
              onClick={() => onApplyOptimalOf(optimal_of)}
              className="flex items-center gap-1 px-2 py-0.5 text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 rounded text-emerald-700 dark:text-emerald-400 transition-colors"
              title={`Set oxidiser fraction to ${(optimal_of / (1 + optimal_of) * 100).toFixed(1)} wt% and rescale remaining components`}
            >
              <Zap className="w-2.5 h-2.5" />
              Apply optimal O/F
            </button>
          )}
        </div>
      </div>
      <div className="h-96 w-full px-16" ref={chartRef}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart margin={{ top: 6, right: 24, bottom: 28, left: 20 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="of"
              type="number"
              domain={["dataMin", "dataMax"]}
              label={{ value: "O/F mass ratio", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
              {...axisProps}
            />
            <YAxis
              type="number"
              domain={["auto", "auto"]}
              tickCount={5}
              label={<IspSvgAxisLabel />}
              width={70}
              {...axisProps}
            />
            <ReTooltip
              content={
                <IspTooltipContent
                  labelFormatter={(l: number) => `O/F = ${Number(l).toFixed(2)}`}
                  seriesColor={CHART_COLORS.isp}
                />
              }
            />
            <Line
              data={chartData}
              type="monotone"
              dataKey="isp"
              stroke={CHART_COLORS.isp}
              strokeWidth={2.2}
              dot={false}
              isAnimationActive={false}
              name="Isp (vacuum)"
            />
            {/* Current O/F marker */}
            {current_of != null && currentIsp != null && (
              <ReferenceDot
                x={current_of}
                y={currentIsp}
                r={5}
                fill={CHART_COLORS.tf}
                stroke="white"
                strokeWidth={2.2}
                label={undefined}
              />
            )}
            {/* Optimal O/F marker */}
            {optimal_of != null && optimal_isp_s != null && (
              <ReferenceDot
                x={optimal_of}
                y={optimal_isp_s}
                r={6}
                fill={CHART_ANNOTATION_COLORS.optimal}
                stroke="white"
                strokeWidth={2.2}
                label={undefined}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="flex items-center gap-1.5 mt-1.5">
        <ExportButton onClick={handleDownloadCSV} label="Download CSV" />
        <CopyButton onClick={handleCopyCSV} copied={csvCopied} />
        <ExportButton
          onClick={() => chartRef.current && downloadSvgAsPng(chartRef.current, "isp_of_sweep.png")}
          label="Download PNG"
        />
      </div>
      {note && (
        <p className="text-xs text-amber-600/70 dark:text-amber-400/60 mt-1 leading-snug">{note}</p>
      )}
      {!note && (
        <p className="text-xs text-muted-foreground/40 mt-1 leading-snug">
          {of_range
            ? `CEA sweep O/F = ${of_range[0].toFixed(1)} – ${of_range[1].toFixed(1)}${propellant_class ? ` (${PROPELLANT_CLASS_LABELS[propellant_class] ?? propellant_class.replace(/_/g, "-")})` : ""} at constant chamber pressure.`
            : "CEA sweep O/F = 1.0 – 4.0 at constant chamber pressure."}
          {optimal_of != null ? ` Peak Isp at O/F ≈ ${optimal_of.toFixed(1)}.` : ""}
        </p>
      )}
    </div>
  );
}

// ── Isp vs Nozzle Expansion Ratio (ε sweep) Chart ──────────────────────────────

function IspVsEpsChart({ ispEpsSweep }: { ispEpsSweep: IspEpsCurve }) {
  const { curve, current_eps, current_isp_s } = ispEpsSweep;
  const chartRef = useRef<HTMLDivElement>(null);

  const chartData = useMemo(() => {
    if (!curve || curve.length === 0) return null;
    return curve.map(pt => ({ eps: pt.eps, isp: pt.isp_delivered_s }));
  }, [curve]);

  const handleDownloadCSV = () => {
    if (!curve || curve.length === 0) return;
    const rows = ["expansion_ratio,isp_delivered_s", ...curve.map(pt => `${pt.eps},${pt.isp_delivered_s}`)];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "isp_eps_sweep.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  if (!chartData) return null;

  const axisProps = {
    tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };
  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };
  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  const currentChartIsp = current_isp_s;

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-xs text-foreground font-bold capitalize tracking-wide">
          Delivered <ISp className="text-foreground" /> vs Expansion Ratio (<Eps className="text-foreground" /> sweep)
        </p>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {current_eps != null && currentChartIsp != null && (
            <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 font-mono">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500" />
              Current ε = {current_eps.toFixed(1)} ({currentChartIsp.toFixed(0)} s)
            </span>
          )}
        </div>
      </div>
      <div className="h-96 w-full px-16" ref={chartRef}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart margin={{ top: 6, right: 24, bottom: 28, left: 20 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="eps"
              type="number"
              domain={["dataMin", "dataMax"]}
              label={{ value: "Expansion ratio ε = Ae/At", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
              {...axisProps}
            />
            <YAxis
              type="number"
              domain={["auto", "auto"]}
              tickCount={5}
              tickFormatter={(v: number) => v.toFixed(0)}
              label={<IspSvgAxisLabel prefix="del." />}
              width={70}
              {...axisProps}
            />
            <ReTooltip
              content={
                <IspTooltipContent
                  labelFormatter={(l: number) => `ε = ${Number(l).toFixed(1)}`}
                  seriesColor={CHART_COLORS.isp}
                />
              }
            />
            <Line
              data={chartData}
              type="monotone"
              dataKey="isp"
              stroke={CHART_COLORS.isp}
              strokeWidth={2.2}
              dot={false}
              isAnimationActive={false}
              name="Isp delivered"
            />
            {/* Current ε marker */}
            {current_eps != null && currentChartIsp != null && (
              <ReferenceDot
                x={current_eps}
                y={currentChartIsp}
                r={5}
                fill={CHART_COLORS.tf}
                stroke="white"
                strokeWidth={2.2}
                label={undefined}
              />
            )}
            {/* Vertical reference line at current ε */}
            {current_eps != null && (
              <ReferenceLine
                x={current_eps}
                stroke={CHART_COLORS.tf + "80"}
                strokeDasharray="4 3"
                strokeWidth={1}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="flex items-center gap-1.5 mt-1.5">
        <ExportButton onClick={handleDownloadCSV} label="Download CSV" />
        <ExportButton
          onClick={() => chartRef.current && downloadSvgAsPng(chartRef.current, "isp_eps_sweep.png")}
          label="Download PNG"
        />
      </div>
      <p className="text-xs text-foreground mt-1 leading-snug">
        Non-equilibrium nozzle model (combustion efficiency + two-phase drag + divergence + heat loss).
        Higher ε increases divergence efficiency but with diminishing returns beyond ε ≈ 20–30.
      </p>
    </div>
  );
}

// ── Ab vs Web Fraction Chart (Grain Burn-Back Model) ─────────────────────────────

const CLASSIFICATION_COLOR: Record<string, string> = {
  neutral:     "text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/30",
  progressive: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
  regressive:  "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30",
};

const GRAIN_BURN_CLASSIFICATION: Record<string, { label: string; key: "neutral" | "progressive" | "regressive" }> = {
  bates:            { label: "Neutral",     key: "neutral" },
  cylindrical_core: { label: "Progressive", key: "progressive" },
  finocyl:          { label: "Progressive", key: "progressive" },
  star:             { label: "Neutral",     key: "neutral" },
  end_burning:      { label: "Regressive",  key: "regressive" },
};

function AbVsWebChart({ grainProfile }: { grainProfile: GrainProfile }) {
  const { points, burn_classification, Ab_initial_cm2, Ab_final_cm2,
          Kn_initial, Kn_final, throat_area_cm2, geometry_type } = grainProfile;

  const chartData = useMemo(() => {
    if (!points || points.length === 0) return null;
    const step = Math.max(1, Math.floor(points.length / 60));
    return points
      .filter((_, i) => i % step === 0 || i === points.length - 1)
      .map(pt => ({
        wf:    +pt.web_fraction.toFixed(3),
        Ab:    +pt.Ab_cm2.toFixed(3),
        Kn:    pt.Kn != null ? +pt.Kn.toFixed(1) : null,
      }));
  }, [points]);

  if (!chartData) return null;

  const axisProps = {
    tick:     { fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };
  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };
  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border:          "1px solid hsl(var(--border) / 0.6)",
    borderRadius:    6,
    fontSize: 12,
    color:           "hsl(var(--foreground))",
    padding:         "4px 8px",
  };

  const classLabel = burn_classification.charAt(0).toUpperCase() + burn_classification.slice(1);
  const classClr   = CLASSIFICATION_COLOR[burn_classification] ?? CLASSIFICATION_COLOR.neutral;
  const geomLabel  = { bates: "BATES", cylindrical_core: "Cyl. Core", finocyl: "Finocyl", star: "Star", end_burning: "End-Burning" }[geometry_type] ?? geometry_type;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs text-foreground font-bold capitalize tracking-wide">
          Burn Profile — {geomLabel} Grain
        </p>
        <span className={cn("text-xs font-semibold px-1.5 py-0.5 rounded border", classClr)}>
          {classLabel}
        </span>
      </div>

      {/* Ab vs Web Fraction */}
      <div className="h-96 w-full px-16">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 4, right: 52, bottom: 28, left: 20 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="wf"
              type="number"
              domain={[0, 1]}
              label={{ value: "Web Fraction", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
              {...axisProps}
            />
            <YAxis
              yAxisId="Ab"
              type="number"
              domain={["auto", "auto"]}
              tickCount={5}
              label={<GenericYAxisLabelLeft value="Ab (cm²)" />}
              width={72}
              {...axisProps}
            />
            <YAxis
              yAxisId="Kn"
              orientation="right"
              type="number"
              domain={["auto", "auto"]}
              tickCount={5}
              label={<GenericYAxisLabelRight value="Kn" />}
              width={60}
              {...axisProps}
            />
            <ReTooltip
              contentStyle={tooltipStyle}
              formatter={(v: number, name: string) => [
                name === "Ab" ? `${v.toFixed(2)} cm²` : v.toFixed(0),
                name === "Ab" ? "Burning area" : "Kn",
              ]}
              labelFormatter={(l: number) => `Web = ${Number(l).toFixed(2)}`}
            />
            <ReferenceLine
              yAxisId="Kn"
              y={150}
              stroke={CHART_COLORS.tf + "B3"}
              strokeDasharray="5 3"
              label={{ value: "Kn 150", position: "insideTopRight", fontSize: 10, fill: CHART_COLORS.tf + "CC" }}
            />
            <Line
              yAxisId="Kn"
              type="monotone"
              dataKey="Kn"
              stroke={CHART_COLORS.tf + "CC"}
              strokeWidth={2.0}
              strokeDasharray="4 2"
              dot={false}
              isAnimationActive={false}
              name="Kn"
            />
            <Line
              yAxisId="Ab"
              type="monotone"
              dataKey="Ab"
              stroke="hsl(var(--primary))"
              strokeWidth={2.2}
              dot={false}
              isAnimationActive={false}
              name="Ab"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Scalar summary chips */}
      <div className="flex flex-wrap gap-1.5 text-xs font-mono">
        <span className="px-1.5 py-0.5 bg-primary/8 border border-primary/20 rounded">
          Ab₀ = {Ab_initial_cm2.toFixed(1)} cm²
        </span>
        <span className="px-1.5 py-0.5 bg-muted/20 border border-border/40 rounded">
          Ab_f = {Ab_final_cm2.toFixed(1)} cm²
        </span>
        {Kn_initial != null && (
          <span className="px-1.5 py-0.5 bg-muted/20 border border-border/40 rounded">
            Kn₀ = {Kn_initial.toFixed(0)}
          </span>
        )}
        {Kn_final != null && (
          <span className="px-1.5 py-0.5 bg-muted/20 border border-border/40 rounded">
            Kn_f = {Kn_final.toFixed(0)}
          </span>
        )}
        {throat_area_cm2 != null && (
          <span className="px-1.5 py-0.5 bg-muted/20 border border-border/40 rounded">
            At = {throat_area_cm2.toFixed(4)} cm²
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground/40 leading-snug">
        Kn₀ sized to 150 (AP/HTPB design target). Dashed line = Kn reference. Solid = Ab.
        Profile sourced from analytical burn-back model.
      </p>
    </div>
  );
}

// ── IB Time-Series Charts ────────────────────────────────────────────────────────

function downloadSvgAsPng(containerEl: HTMLElement, filename: string) {
  const svg = containerEl.querySelector("svg");
  if (!svg) return;

  const { width, height } = containerEl.getBoundingClientRect();
  const W = Math.round(width) || 600;
  const H = Math.round(height) || 176;

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(W));
  clone.setAttribute("height", String(H));

  const bg = document.createElement("rect");
  bg.setAttribute("width", "100%");
  bg.setAttribute("height", "100%");
  bg.setAttribute("fill", "white");
  clone.insertBefore(bg, clone.firstChild);

  const svgStr = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    const scale = window.devicePixelRatio || 2;
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(scale, scale);
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(img, 0, 0, W, H);
    URL.revokeObjectURL(url);
    canvas.toBlob(pngBlob => {
      if (!pngBlob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(pngBlob);
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }, "image/png");
  };
  img.src = url;
}

function ExportButton({
  onClick,
  label,
}: {
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1 text-xs text-muted-foreground/60 hover:text-muted-foreground/90 transition-colors px-1.5 py-0.5 rounded border border-border/30 hover:border-border/60 hover:bg-muted/20"
      title={label}
    >
      <Download className="w-2.5 h-2.5" />
      {label}
    </button>
  );
}

function CopyButton({ onClick, copied }: { onClick: () => void; copied: boolean }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1 text-xs text-muted-foreground/60 hover:text-muted-foreground/90 transition-colors px-1.5 py-0.5 rounded border border-border/30 hover:border-border/60 hover:bg-muted/20"
      title="Copy CSV to clipboard"
    >
      {copied ? <Check className="w-2.5 h-2.5 text-green-500" /> : <Copy className="w-2.5 h-2.5" />}
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

function IBTimeSeriesCharts({ ts }: {
  ts: { time_s?: number[]; pressure_mpa?: number[]; velocity_m_s?: number[]; position_m?: number[] };
}) {
  const pressureRef = useRef<HTMLDivElement>(null);
  const velocityRef = useRef<HTMLDivElement>(null);

  const pressureData = useMemo(() => {
    const t = ts.time_s ?? [];
    const p = ts.pressure_mpa ?? [];
    const len = Math.min(t.length, p.length);
    if (len === 0) return null;
    return Array.from({ length: len }, (_, i) => ({
      t: t[i],
      p: p[i],
    }));
  }, [ts]);

  const velocityData = useMemo(() => {
    const pos = ts.position_m ?? [];
    const vel = ts.velocity_m_s ?? [];
    const len = Math.min(pos.length, vel.length);
    if (len === 0) return null;
    return Array.from({ length: len }, (_, i) => ({
      x: +pos[i].toFixed(4),
      v: +vel[i].toFixed(2),
    }));
  }, [ts]);

  const handleDownloadCSV = useCallback(() => {
    const t = ts.time_s ?? [];
    const p = ts.pressure_mpa ?? [];
    const vel = ts.velocity_m_s ?? [];
    const pos = ts.position_m ?? [];
    const len = Math.max(t.length, p.length, pos.length, vel.length);

    const rows: string[] = ["time_s,pressure_mpa,velocity_m_s,position_m"];
    for (let i = 0; i < len; i++) {
      const row = [
        t[i] != null ? t[i] : "",
        p[i] != null ? p[i] : "",
        vel[i] != null ? vel[i] : "",
        pos[i] != null ? pos[i] : "",
      ];
      rows.push(row.join(","));
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ib_time_series.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, [ts]);

  if (!pressureData && !velocityData) return null;

  const axisProps = {
    tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };

  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };

  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-wider text-foreground/70 flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-foreground/70" />
          Interior Ballistics Time-Series
        </div>
        <ExportButton onClick={handleDownloadCSV} label="Download CSV" />
      </div>

      {pressureData && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs text-muted-foreground/50 font-medium capitalize tracking-wide">
              Chamber Pressure vs Time
            </p>
            <ExportButton
              onClick={() => pressureRef.current && downloadSvgAsPng(pressureRef.current, "pressure_vs_time.png")}
              label="Download PNG"
            />
          </div>
          <div ref={pressureRef} className="h-96 w-full px-16">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={pressureData} margin={{ top: 6, right: 24, bottom: 28, left: 20 }}>
                <CartesianGrid {...gridProps} />
                <XAxis
                  dataKey="t"
                  type="number"
                  domain={["auto", "auto"]}
                  label={{ value: "Time (s)", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
                  {...axisProps}
                />
                <YAxis
                  dataKey="p"
                  type="number"
                  domain={[0, "auto"]}
                  tickCount={5}
                  label={<GenericYAxisLabelLeft value="Pressure (MPa)" />}
                  width={72}
                  {...axisProps}
                />
                <ReTooltip
                  contentStyle={tooltipStyle}
                  formatter={(v: number) => [`${v.toFixed(2)} MPa`, "Pressure"]}
                  labelFormatter={(l: number) => `t = ${l.toFixed(4)} s`}
                />
                <Line
                  type="basis"
                  dataKey="p"
                  stroke={CHART_COLORS.pc}
                  strokeWidth={2.2}
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {velocityData && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs text-muted-foreground/50 font-medium capitalize tracking-wide">
              Projectile Velocity vs Position
            </p>
            <ExportButton
              onClick={() => velocityRef.current && downloadSvgAsPng(velocityRef.current, "velocity_vs_position.png")}
              label="Download PNG"
            />
          </div>
          <div ref={velocityRef} className="h-96 w-full px-16">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={velocityData} margin={{ top: 6, right: 24, bottom: 28, left: 20 }}>
                <CartesianGrid {...gridProps} />
                <XAxis
                  dataKey="x"
                  type="number"
                  domain={["auto", "auto"]}
                  label={{ value: "Position (m)", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
                  {...axisProps}
                />
                <YAxis
                  dataKey="v"
                  type="number"
                  domain={[0, "auto"]}
                  tickCount={5}
                  label={<GenericYAxisLabelLeft value="Velocity (m/s)" />}
                  width={72}
                  {...axisProps}
                />
                <ReTooltip
                  contentStyle={tooltipStyle}
                  formatter={(v: number) => [`${v.toFixed(1)} m/s`, "Velocity"]}
                  labelFormatter={(l: number) => `x = ${l.toFixed(4)} m`}
                />
                <Line
                  type="basis"
                  dataKey="v"
                  stroke={CHART_COLORS.isp}
                  strokeWidth={2.2}
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Motor Performance Chart ───────────────────────────────────────────────────────

const ROCKET_PLATFORMS = new Set(["rocket", "missile"]);
const IB_PLATFORMS = new Set(["small_arms", "artillery", "mortar"]);

// ── NFPA 1125 / NAR motor impulse classification (A–O) ───────────────────────
// Each letter class doubles the previous. A = 0–1.26 N·s through O = 10 240–20 480 N·s.
const NFPA_AO_CLASSES: { letter: string; maxNs: number }[] = [
  { letter: "A", maxNs: 1.26    },
  { letter: "B", maxNs: 2.5     },
  { letter: "C", maxNs: 5.0     },
  { letter: "D", maxNs: 10.0    },
  { letter: "E", maxNs: 20.0    },
  { letter: "F", maxNs: 40.0    },
  { letter: "G", maxNs: 80.0    },
  { letter: "H", maxNs: 160.0   },
  { letter: "I", maxNs: 320.0   },
  { letter: "J", maxNs: 640.0   },
  { letter: "K", maxNs: 1280.0  },
  { letter: "L", maxNs: 2560.0  },
  { letter: "M", maxNs: 5120.0  },
  { letter: "N", maxNs: 10240.0 },
  { letter: "O", maxNs: 20480.0 },
];

/** NFPA 1125 / NAR A–O motor class for a given total impulse (N·s). */
function impulsToNfpaClass(totalImpulseNs: number): { letter: string; minNs: number; maxNs: number } {
  for (let i = 0; i < NFPA_AO_CLASSES.length; i++) {
    if (totalImpulseNs <= NFPA_AO_CLASSES[i].maxNs) {
      const minNs = i === 0 ? 0 : NFPA_AO_CLASSES[i - 1].maxNs;
      return { letter: NFPA_AO_CLASSES[i].letter, minNs, maxNs: NFPA_AO_CLASSES[i].maxNs };
    }
  }
  const last = NFPA_AO_CLASSES[NFPA_AO_CLASSES.length - 1];
  const prev = NFPA_AO_CLASSES[NFPA_AO_CLASSES.length - 2];
  return { letter: last.letter, minNs: prev.maxNs, maxNs: last.maxNs };
}

/**
 * Representative commercial motors per NFPA 1125 / NAR class.
 * Sourced from publicly listed NAR-certified motor catalogs (Estes, Aerotech,
 * Cesaroni Technology Inc., Loki Research). Used by NfpaClassReferencePanel
 * to give users an intuitive sense of scale for each impulse class.
 */
const NFPA_EXAMPLE_MOTORS: Record<string, string> = {
  A: "Estes A8-3",
  B: "Estes B6-4",
  C: "Estes C6-5",
  D: "Estes D12-5 / Aerotech D9",
  E: "Aerotech E15-W",
  F: "Aerotech F23-FJ",
  G: "Aerotech G80-T",
  H: "Aerotech H128-W (HPR L1)",
  I: "Aerotech I284-W",
  J: "Aerotech J350-W (HPR L2)",
  K: "CTI K660-Skidmark",
  L: "Aerotech L850-W",
  M: "Aerotech M1315-W (HPR L3)",
  N: "CTI N3400-IM",
  O: "CTI O8000-VM",
};

/**
 * Collapsible quick-reference panel listing every NFPA 1125 / NAR motor class
 * with its impulse range and a representative commercial motor.  Highlights
 * the row matching `totalImpulseNs` so the user can see at a glance where
 * their motor sits in the class spectrum.
 *
 * Reuses NFPA_AO_CLASSES and impulsToNfpaClass — the badge in the metric
 * cell and this table are guaranteed to agree (single source of truth).
 */
function NfpaClassReferencePanel({ totalImpulseNs }: { totalImpulseNs?: number | null }) {
  const currentLetter = totalImpulseNs != null && totalImpulseNs > 0
    ? impulsToNfpaClass(totalImpulseNs).letter
    : null;

  return (
    <details className="group rounded-lg border border-border/40 bg-card/40 overflow-hidden">
      <summary className="flex items-center justify-between gap-2 px-3 py-2 cursor-pointer select-none hover:bg-muted/30 transition-colors list-none [&::-webkit-details-marker]:hidden">
        <div className="flex items-center gap-2">
          <ChevronDown className="w-3 h-3 text-muted-foreground/50 transition-transform group-open:rotate-180" />
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
            NFPA / NAR Motor Class Reference
          </span>
          {currentLetter && (
            <span className="inline-flex items-center px-1.5 py-0.5 bg-sky-500/10 border border-sky-500/30 rounded text-[13px] font-bold font-mono text-sky-700 dark:text-sky-400 leading-none">
              Class {currentLetter}
            </span>
          )}
        </div>
        <span className="text-xs text-muted-foreground/40 font-normal">
          {NFPA_AO_CLASSES.length} classes · A → O
        </span>
      </summary>

      <div className="border-t border-border/40 px-2 py-2">
        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono">
            <thead>
              <tr className="text-muted-foreground/50 text-xs uppercase tracking-wider">
                <th className="text-left px-2 py-1 font-semibold">Class</th>
                <th className="text-right px-2 py-1 font-semibold">Min (N·s)</th>
                <th className="text-right px-2 py-1 font-semibold">Max (N·s)</th>
                <th className="text-left  px-2 py-1 font-semibold">Example Motor</th>
              </tr>
            </thead>
            <tbody>
              {NFPA_AO_CLASSES.map((cls, i) => {
                const minNs = i === 0 ? 0 : NFPA_AO_CLASSES[i - 1].maxNs;
                const isCurrent = cls.letter === currentLetter;
                const example  = NFPA_EXAMPLE_MOTORS[cls.letter] ?? "—";
                return (
                  <tr
                    key={cls.letter}
                    className={cn(
                      "border-t border-border/20 transition-colors",
                      isCurrent
                        ? "bg-sky-500/10 hover:bg-sky-500/15"
                        : "hover:bg-muted/20",
                    )}
                  >
                    <td className="px-2 py-1">
                      <span
                        className={cn(
                          "inline-flex items-center justify-center w-5 h-5 rounded font-bold text-xs",
                          isCurrent
                            ? "bg-sky-500/20 border border-sky-500/40 text-sky-700 dark:text-sky-300"
                            : "bg-muted/30 border border-border/40 text-muted-foreground/80",
                        )}
                      >
                        {cls.letter}
                      </span>
                    </td>
                    <td className={cn("px-2 py-1 text-right tabular-nums", isCurrent ? "text-foreground font-semibold" : "text-muted-foreground/70")}>
                      {minNs < 1 ? minNs.toFixed(2) : minNs.toLocaleString()}
                    </td>
                    <td className={cn("px-2 py-1 text-right tabular-nums", isCurrent ? "text-foreground font-semibold" : "text-muted-foreground/70")}>
                      {cls.maxNs < 10 ? cls.maxNs.toFixed(2) : cls.maxNs.toLocaleString()}
                    </td>
                    <td className={cn("px-2 py-1", isCurrent ? "text-foreground" : "text-muted-foreground/60")}>
                      {example}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground/40 leading-snug px-2 pt-2">
          Each class doubles the previous (binary impulse scale).  Classes A–G are model
          rocket motors, H–O are high-power rocketry (HPR) — Level 1 begins at H, Level 2
          at J, Level 3 at M.  Reference: NFPA 1125 §A.4.1 / NAR Standards &amp; Testing.
        </p>
      </div>
    </details>
  );
}

const GRAIN_GEOM_LABELS: Record<string, string> = {
  bates: "BATES",
  cylindrical_core: "Cylindrical Core",
  finocyl: "Finocyl",
  star: "Star",
  end_burning: "End-Burning",
};

interface ChartGrainGeometry {
  geometry_type: string;
  outer_diameter_mm: number;
  port_diameter_mm: number;
  n_segments: number;
  n_fins: number;
  n_star_points: number;
  propellant_mass_kg: number;
}

function MotorPerformanceChart({
  ts,
  perf,
  grainGeometryType,
  grainProfile,
  grainGeometry,
}: {
  ts: NonNullable<NonNullable<PhysicsData["details"]>["rocket_time_series"]>;
  perf?: Formulation["predicted_performance"];
  grainGeometryType?: string;
  grainProfile?: GrainProfile | null;
  grainGeometry?: ChartGrainGeometry;
}) {
  const chartRef = useRef<HTMLDivElement>(null);

  const chartData = useMemo(() => {
    const t = ts.t_ms ?? [];
    const pc = ts.pc_mpa ?? [];
    const th = ts.thrust_n ?? [];
    const len = Math.min(t.length, pc.length, th.length);
    if (len === 0) return null;
    return Array.from({ length: len }, (_, i) => ({
      t: +t[i].toFixed(1),
      pc: +pc[i].toFixed(3),
      thrust: +th[i].toFixed(0),
    }));
  }, [ts]);

  const handleDownloadCSV = useCallback(() => {
    if (!chartData) return;
    const rows = ["time_ms,chamber_pressure_mpa,thrust_n", ...chartData.map(r => `${r.t},${r.pc},${r.thrust}`)];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "motor_performance.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, [chartData]);

  if (!chartData) return null;

  const peakThrust = ts.peak_thrust_n ?? perf?.peak_thrust_n;
  const totalImpulse = ts.total_impulse_ns ?? perf?.total_impulse_ns;
  const burnTime = ts.burn_time_s ?? perf?.burn_time_s;

  const axisProps = {
    tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };
  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };
  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  const thrustColor = CHART_COLORS.burnRate;
  const pcColor = CHART_COLORS.pc;

  const ibBadgeLabel = (() => {
    if (!grainProfile) return "BATES (auto)";
    const { geometry_type, auto_sized, outer_diameter_mm, port_diameter_mm, segment_length_mm, n_segments } = grainProfile;
    const typeLabel = GRAIN_GEOM_LABELS[geometry_type] ?? geometry_type;
    if (auto_sized || outer_diameter_mm == null) return `${typeLabel} (auto-sized)`;
    const parts: string[] = [`${outer_diameter_mm.toFixed(0)}`];
    if (port_diameter_mm != null && geometry_type !== "end_burning") parts.push(`${port_diameter_mm.toFixed(0)}`);
    if (segment_length_mm != null) parts.push(`${segment_length_mm.toFixed(0)}`);
    const dimStr = parts.join("×");
    const segStr = n_segments != null && n_segments > 1 ? ` ×${n_segments}` : "";
    return `${typeLabel} ${dimStr} mm${segStr}`;
  })();

  const geomLabel = grainProfile?.geometry_type
    ? (GRAIN_GEOM_LABELS[grainProfile.geometry_type] ?? grainProfile.geometry_type)
    : grainGeometryType
      ? (GRAIN_GEOM_LABELS[grainGeometryType] ?? grainGeometryType)
      : null;

  const grainDimLabel = (() => {
    if (!grainProfile) return null;
    const { outer_diameter_mm, port_diameter_mm, segment_length_mm, n_segments, geometry_type, auto_sized } = grainProfile;
    if (auto_sized || outer_diameter_mm == null) return "(auto-sized)";
    const parts: string[] = [`${outer_diameter_mm.toFixed(0)}`];
    if (port_diameter_mm != null && geometry_type !== "end_burning") parts.push(`${port_diameter_mm.toFixed(0)}`);
    if (segment_length_mm != null) parts.push(`${segment_length_mm.toFixed(0)} mm`);
    const dimStr = parts.join("×");
    return n_segments != null && n_segments > 1 ? `${dimStr} ×${n_segments}` : dimStr;
  })();

  const burnClassification = grainProfile?.burn_classification;
  const burnClassBadgeStyle = burnClassification
    ? burnClassification.toLowerCase() === "progressive"
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
      : burnClassification.toLowerCase() === "regressive"
        ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
        : "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400"
    : null;

  const subLine = (() => {
    if (!grainGeometry) return null;
    const { geometry_type, outer_diameter_mm, port_diameter_mm, n_segments, n_fins, n_star_points, propellant_mass_kg: mass } = grainGeometry;
    const typeLabel = GRAIN_GEOM_LABELS[geometry_type] ?? geometry_type;
    const parts: string[] = [typeLabel];
    if (geometry_type === "finocyl") {
      parts.push(`${n_fins} fins`);
    } else if (geometry_type === "star") {
      parts.push(`${n_star_points} pts`);
    } else if (geometry_type !== "end_burning" && n_segments > 1) {
      parts.push(`${n_segments} seg`);
    }
    const dimParts = [`${outer_diameter_mm.toFixed(0)}`];
    if (geometry_type !== "end_burning") {
      dimParts.push(`${port_diameter_mm.toFixed(0)}`);
    }
    parts.push(`${dimParts.join(" × ")} mm`);
    parts.push(`${mass.toFixed(1)} kg`);
    return parts.join(" · ");
  })();

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-1.5">
          <Zap className="w-3 h-3 text-primary/60 mt-0.5 shrink-0" />
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold capitalize tracking-wider text-foreground">
                Motor Performance — Thrust &amp; Pressure vs Time
              </span>
              {burnClassification && burnClassBadgeStyle && (
                <span className={cn("text-xs font-semibold px-1.5 py-0.5 rounded border", burnClassBadgeStyle)}>
                  {burnClassification.charAt(0).toUpperCase() + burnClassification.slice(1)}
                </span>
              )}
            </div>
            {subLine && (
              <span className="text-xs text-muted-foreground/60 font-mono tracking-tight">
                {subLine}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <ExportButton
            onClick={() => chartRef.current && downloadSvgAsPng(chartRef.current, "motor_performance.png")}
            label="PNG"
          />
          <ExportButton onClick={handleDownloadCSV} label="CSV" />
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground/60">
          <span className="inline-block w-4 h-0.5 rounded" style={{ backgroundColor: thrustColor }} />
          Thrust (N) — left axis
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground/60">
          <span className="inline-block w-4 h-0.5 rounded border-t-2 border-dashed" style={{ borderColor: pcColor }} />
          Pc (MPa) — right axis
        </span>
      </div>

      <div ref={chartRef} className="h-96 w-full px-16">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 6, right: 56, bottom: 28, left: 20 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="t"
              type="number"
              domain={["auto", "auto"]}
              label={{ value: "Time (ms)", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
              {...axisProps}
            />
            <YAxis
              yAxisId="thrust"
              orientation="left"
              type="number"
              domain={[0, "auto"]}
              tickCount={5}
              label={<GenericYAxisLabelLeft value="Thrust (N)" />}
              width={72}
              {...axisProps}
            />
            <YAxis
              yAxisId="pc"
              orientation="right"
              type="number"
              domain={[0, "auto"]}
              tickCount={5}
              label={<GenericYAxisLabelRight value="Pc (MPa)" />}
              width={60}
              {...axisProps}
            />
            <ReTooltip
              contentStyle={tooltipStyle}
              formatter={(v: number, name: string) =>
                name === "thrust" ? [`${Number(v).toFixed(0)} N`, "Thrust"] : [`${Number(v).toFixed(2)} MPa`, "Pc"]
              }
              labelFormatter={(l: number) => `t = ${Number(l).toFixed(1)} ms`}
            />
            <Line
              yAxisId="thrust"
              type="basis"
              dataKey="thrust"
              stroke={thrustColor}
              strokeWidth={2.2}
              dot={false}
              isAnimationActive={false}
              name="thrust"
            />
            <Line
              yAxisId="pc"
              type="basis"
              dataKey="pc"
              stroke={pcColor}
              strokeWidth={2.2}
              strokeDasharray="5 3"
              dot={false}
              isAnimationActive={false}
              name="pc"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Summary metrics row — uses MetricCell for UI consistency */}
      <div className="grid grid-cols-3 gap-2">
        {peakThrust != null && (
          <MetricCell
            label="Peak Thrust"
            value={`${peakThrust.toFixed(0)} N`}
            badgeLabel={ibBadgeLabel}
            badgeColor="amber"
            tooltip={`Peak vacuum thrust from quasi-steady ${geomLabel ?? "BATES"} motor model`}
          />
        )}
        {totalImpulse != null && (() => {
          const nfpa = impulsToNfpaClass(totalImpulse);
          const rangeLabel = `${nfpa.minNs}–${nfpa.maxNs} N·s`;
          return (
            <MetricCell
              label="Total Impulse"
              value={`${totalImpulse.toFixed(0)} N·s`}
              badgeLabel={ibBadgeLabel}
              badgeColor="amber"
              tooltip="∫F dt over the full burn — determines ΔV capability"
              valueExtra={(
                <span
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-sky-500/10 border border-sky-500/30 rounded text-[13px] font-bold font-mono text-sky-700 dark:text-sky-400 cursor-default leading-none"
                  title={`NFPA 1125 / NAR Class ${nfpa.letter}: ${rangeLabel}. Each class doubles the previous: A = 0–1.26 N·s, B = 1.26–2.5 N·s … O = 10 240–20 480 N·s.`}
                >
                  {nfpa.letter}
                </span>
              )}
            />
          );
        })()}
        {burnTime != null && (
          <MetricCell
            label="Burn Time"
            value={`${burnTime.toFixed(2)} s`}
            badgeLabel={ibBadgeLabel}
            badgeColor="amber"
            tooltip="Time from ignition to propellant exhaustion"
          />
        )}
      </div>

      <p className="text-xs text-muted-foreground/40 leading-snug">
        Quasi-steady 0-D {geomLabel ?? "solid"} grain model (Vieille law) — screening estimate only.
        Ref: Sutton &amp; Biblarz (2016) Rocket Propulsion Elements.
      </p>
    </div>
  );
}

// ── Geometry Comparison Chart ─────────────────────────────────────────────────

function CompareGeometriesChart({ curves }: { curves: GeomCompareCurve[] }) {
  const chartRef = useRef<HTMLDivElement>(null);

  const { chartData, geomKeys } = useMemo(() => {
    if (!curves.length) return { chartData: [] as Record<string, number | null>[], geomKeys: [] as string[] };
    const maxT = Math.max(...curves.map(c => c.t_ms[c.t_ms.length - 1] ?? 0));
    if (maxT <= 0) return { chartData: [], geomKeys: [] };
    const N = 250;
    const step = maxT / N;
    const grid = Array.from({ length: N + 1 }, (_, i) => +(i * step).toFixed(1));

    function interp(t_ms: number[], thrust_n: number[], t: number): number | null {
      if (t < t_ms[0] - 1e-6 || t > t_ms[t_ms.length - 1] + 1e-6) return null;
      let lo = 0, hi = t_ms.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (t_ms[mid] <= t) lo = mid; else hi = mid; }
      const denom = t_ms[hi] - t_ms[lo];
      if (denom === 0) return thrust_n[lo];
      const frac = (t - t_ms[lo]) / denom;
      return +(thrust_n[lo] + frac * (thrust_n[hi] - thrust_n[lo])).toFixed(1);
    }

    const data: Record<string, number | null>[] = grid.map(t => {
      const row: Record<string, number | null> = { t };
      for (const c of curves) row[c.geometry_type] = interp(c.t_ms, c.thrust_n, t);
      return row;
    });
    return { chartData: data, geomKeys: curves.map(c => c.geometry_type) };
  }, [curves]);

  const axisProps = {
    tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };
  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };
  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  const burnBadgeCls = (bc: string) =>
    bc === "progressive" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
    : bc === "regressive" ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
    : "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400";

  if (!chartData.length) return null;

  return (
    <div className="space-y-3">
      {/* Legend */}
      <div className="flex flex-wrap gap-3">
        {curves.map(c => (
          <div key={c.geometry_type} className="flex items-center gap-1.5">
            <span className="inline-block w-5 h-0.5 rounded" style={{ backgroundColor: GEOM_COMPARE_COLORS[c.geometry_type] ?? "#888" }} />
            <span className="text-xs font-semibold text-foreground/70">{c.label}</span>
            <span className={cn("text-[13px] px-1 py-0.5 rounded border font-medium", burnBadgeCls(c.burn_classification))}>
              {c.burn_classification.charAt(0).toUpperCase() + c.burn_classification.slice(1)}
            </span>
          </div>
        ))}
      </div>

      {/* Overlaid thrust chart */}
      <div ref={chartRef} className="h-96 w-full px-16">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 6, right: 24, bottom: 28, left: 20 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="t"
              type="number"
              domain={["auto", "auto"]}
              label={{ value: "Time (ms)", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
              {...axisProps}
            />
            <YAxis
              type="number"
              domain={[0, "auto"]}
              tickCount={5}
              label={<GenericYAxisLabelLeft value="Thrust (N)" />}
              width={72}
              {...axisProps}
            />
            <ReTooltip
              contentStyle={tooltipStyle}
              formatter={(v: number, name: string) => {
                const c = curves.find(x => x.geometry_type === name);
                return [`${Number(v).toFixed(0)} N`, c?.label ?? name];
              }}
              labelFormatter={(l: number) => `t = ${Number(l).toFixed(1)} ms`}
            />
            {geomKeys.map(key => (
              <Line
                key={key}
                type="basis"
                dataKey={key}
                stroke={GEOM_COMPARE_COLORS[key] ?? "#888"}
                strokeWidth={2.2}
                dot={false}
                isAnimationActive={false}
                connectNulls={false}
                name={key}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Per-geometry summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        {curves.map(c => (
          <div key={c.geometry_type} className="p-2 rounded border border-border/40 bg-muted/5 space-y-0.5">
            <div className="flex items-center gap-1 mb-1">
              <span className="inline-block w-3 h-0.5 rounded" style={{ backgroundColor: GEOM_COMPARE_COLORS[c.geometry_type] ?? "#888" }} />
              <span className="text-xs font-bold text-foreground/80">{c.label}</span>
            </div>
            {c.peak_thrust_n != null && (
              <p className="text-xs font-mono text-muted-foreground/60">Peak: <strong className="text-foreground/80">{c.peak_thrust_n.toFixed(0)} N</strong></p>
            )}
            {c.total_impulse_ns != null && (
              <p className="text-xs font-mono text-muted-foreground/60">Imp: <strong className="text-foreground/80">{c.total_impulse_ns.toFixed(0)} N·s</strong></p>
            )}
            {c.burn_time_s != null && (
              <p className="text-xs font-mono text-muted-foreground/60">t_b: <strong className="text-foreground/80">{c.burn_time_s.toFixed(2)} s</strong></p>
            )}
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground/40 leading-snug">
        Same propellant formulation, same grain dimensions (OD/port/length) — only geometry type varies.
        Quasi-steady 0-D IB solver (Vieille law). Screening estimates only.
      </p>

      <ExportButton
        onClick={() => chartRef.current && downloadSvgAsPng(chartRef.current, "geometry_compare.png")}
        label="PNG"
      />
    </div>
  );
}

// ── Gun / Mortar Pressure-Time Mini-Chart ─────────────────────────────────────────

function GunVelocityPositionChart({
  ts,
}: {
  ts: NonNullable<NonNullable<PhysicsData["details"]>["ib_time_series"]>;
}) {
  const chartRef = useRef<HTMLDivElement>(null);

  type VPRow = { x: number; v: number };

  const { chartData, muzzleVelocity, muzzlePosition } = useMemo(() => {
    const pos = ts.position_m ?? [];
    const vel = ts.velocity_m_s ?? [];
    const len = Math.min(pos.length, vel.length);
    if (len === 0) return { chartData: null as VPRow[] | null, muzzleVelocity: null, muzzlePosition: null };

    const data: VPRow[] = Array.from({ length: len }, (_, i) => ({
      x: +pos[i].toFixed(4),
      v: +vel[i].toFixed(1),
    }));

    const lastIdx = len - 1;
    return {
      chartData: data,
      muzzleVelocity: vel[lastIdx],
      muzzlePosition: pos[lastIdx],
    };
  }, [ts]);

  const handleDownloadCSV = useCallback(() => {
    if (!chartData) return;
    const rows = ["position_m,velocity_m_s", ...chartData.map(r => `${r.x},${r.v}`)];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "velocity_vs_position.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, [chartData]);

  if (!chartData) return null;

  const velColor = CHART_COLORS.isp;
  const axisProps = {
    tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };
  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };
  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  return (
    <div className="space-y-2 pt-3 border-t border-border/30 mt-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Zap className="w-3 h-3 text-blue-500/70" />
          <span className="text-xs font-semibold capitalize tracking-wider text-foreground">
            Projectile Velocity vs Position
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <ExportButton
            onClick={() => chartRef.current && downloadSvgAsPng(chartRef.current, "velocity_vs_position.png")}
            label="PNG"
          />
          <ExportButton onClick={handleDownloadCSV} label="CSV" />
        </div>
      </div>

      <div ref={chartRef} className="h-80 w-full px-16">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 6, right: 24, bottom: 28, left: 20 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="x"
              type="number"
              domain={["auto", "auto"]}
              label={{ value: "Position (m)", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
              {...axisProps}
            />
            <YAxis
              yAxisId="vel"
              type="number"
              domain={[0, "auto"]}
              tickCount={5}
              label={<GenericYAxisLabelLeft value="v (m/s)" />}
              width={70}
              {...axisProps}
            />
            <ReTooltip
              contentStyle={tooltipStyle}
              formatter={(value: number) => [`${Number(value).toFixed(0)} m/s`, "Velocity"]}
              labelFormatter={(l: number) => `pos = ${Number(l).toFixed(3)} m`}
            />
            {muzzlePosition != null && (
              <ReferenceLine
                yAxisId="vel"
                x={+muzzlePosition.toFixed(4)}
                stroke={velColor}
                strokeDasharray="4 3"
                strokeWidth={1}
                label={{ value: "Muzzle", position: "top", fontSize: 10, fill: velColor }}
              />
            )}
            <Line
              yAxisId="vel"
              type="monotone"
              dataKey="v"
              stroke={velColor}
              strokeWidth={2.2}
              dot={false}
              isAnimationActive={false}
              name="v"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {muzzleVelocity != null && (
          <MetricCell
            label="Muzzle Velocity"
            value={`${muzzleVelocity.toFixed(0)} m/s`}
            badgeLabel="IB ODE"
            badgeColor="blue"
            tooltip="Projectile velocity at muzzle exit (last IB ODE sample)"
          />
        )}
        {muzzlePosition != null && (
          <MetricCell
            label="Barrel Length"
            value={`${muzzlePosition.toFixed(3)} m`}
            badgeLabel="IB ODE"
            badgeColor="blue"
            tooltip="Projectile travel distance (barrel length) from IB ODE"
          />
        )}
      </div>

      <p className="text-xs text-muted-foreground/40 leading-snug">
        Velocity profile along barrel — interior-ballistics ODE integration.
      </p>
    </div>
  );
}

function GunPressureChart({
  ts,
}: {
  ts: NonNullable<NonNullable<PhysicsData["details"]>["ib_time_series"]>;
}) {
  const chartRef = useRef<HTMLDivElement>(null);

  type GunChartRow = { t: number; p: number; v?: number };

  const hasVelocity = (ts.velocity_m_s?.length ?? 0) > 0;

  const { chartData, peakPressure, peakPressureTime_ms, burnTime_ms, peakVelocity, boreExitTime_ms } = useMemo(() => {
    const time = ts.time_s ?? [];
    const pres = ts.pressure_mpa ?? [];
    const vel  = ts.velocity_m_s ?? [];
    const pos  = ts.position_m ?? [];
    const len  = Math.min(time.length, pres.length);
    if (len === 0) return { chartData: null as GunChartRow[] | null, peakPressure: null, peakPressureTime_ms: null, burnTime_ms: null, peakVelocity: null, boreExitTime_ms: null };

    let maxP = -Infinity, maxPIdx = 0;
    for (let i = 0; i < len; i++) {
      if (pres[i] > maxP) { maxP = pres[i]; maxPIdx = i; }
    }

    // burn time = last sample where pressure > 1% of peak
    const threshold = maxP * 0.01;
    let lastBurnIdx = 0;
    for (let i = len - 1; i >= 0; i--) {
      if (pres[i] > threshold) { lastBurnIdx = i; break; }
    }

    // bore-exit time: the ODE integrates until the projectile exits the barrel,
    // so the last sample with position data is the muzzle exit moment.
    let boreExitTime_ms: number | null = null;
    if (pos.length > 0) {
      const barrelLength_m = pos[pos.length - 1];
      for (let i = 0; i < len; i++) {
        if (i < pos.length && pos[i] >= barrelLength_m) {
          boreExitTime_ms = +(time[i] * 1000).toFixed(2);
          break;
        }
      }
      // fallback: use the last time sample if we never found it above
      if (boreExitTime_ms === null) {
        boreExitTime_ms = +(time[len - 1] * 1000).toFixed(2);
      }
    }

    const data: GunChartRow[] = Array.from({ length: len }, (_, i) => {
      const row: GunChartRow = {
        t: +(time[i] * 1000).toFixed(2),
        p: +pres[i].toFixed(3),
      };
      if (hasVelocity && i < vel.length) row.v = +vel[i].toFixed(1);
      return row;
    });

    return {
      chartData: data,
      peakPressure: maxP,
      peakPressureTime_ms: +(time[maxPIdx] * 1000).toFixed(2),
      burnTime_ms: +(time[lastBurnIdx] * 1000).toFixed(2),
      peakVelocity: hasVelocity && vel.length > 0 ? Math.max(...vel.slice(0, len)) : null,
      boreExitTime_ms,
    };
  }, [ts, hasVelocity]);

  const handleDownloadCSV = useCallback(() => {
    const time = ts.time_s ?? [];
    const pres = ts.pressure_mpa ?? [];
    const vel  = ts.velocity_m_s ?? [];
    const pos  = ts.position_m ?? [];
    const len  = Math.max(time.length, pres.length, vel.length, pos.length);
    if (len === 0) return;
    const rows: string[] = ["time_s,pressure_mpa,velocity_m_s,position_m"];
    for (let i = 0; i < len; i++) {
      const t = i < time.length ? time[i] : "";
      const p = i < pres.length ? pres[i] : "";
      const v = i < vel.length ? vel[i] : "";
      const x = i < pos.length ? pos[i] : "";
      rows.push(`${t},${p},${v},${x}`);
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ballistic_pulse.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, [ts]);

  if (!chartData) return null;

  const pcColor  = CHART_COLORS.pc;
  const velColor = CHART_COLORS.isp;
  const axisProps = {
    tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };
  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };
  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-amber-600" />
          <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Ballistic Pressure-Time
          </span>
          {hasVelocity && (
            <span className="text-[13px] text-muted-foreground/40">+ velocity</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <ExportButton
            onClick={() => chartRef.current && downloadSvgAsPng(chartRef.current, "ballistic_pulse.png")}
            label="PNG"
          />
          <ExportButton onClick={handleDownloadCSV} label="CSV" />
        </div>
      </div>

      <div ref={chartRef} className="h-80 w-full px-16">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 6, right: hasVelocity ? 58 : 24, bottom: 28, left: 20 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="t"
              type="number"
              domain={["auto", "auto"]}
              label={{ value: "Time (ms)", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
              {...axisProps}
            />
            <YAxis
              yAxisId="pc"
              type="number"
              domain={[0, "auto"]}
              tickCount={5}
              label={<GenericYAxisLabelLeft value="Pc (MPa)" />}
              width={70}
              {...axisProps}
            />
            {hasVelocity && (
              <YAxis
                yAxisId="vel"
                orientation="right"
                type="number"
                domain={[0, "auto"]}
                label={<GenericYAxisLabelRight value="v (m/s)" color={velColor + "99"} fontSize={17} />}
                width={60}
                tick={{ fontSize: 17, fontWeight: 700, fill: velColor + "99" }}
                tickLine={false}
                axisLine={{ stroke: velColor + "40" }}
              />
            )}
            <ReTooltip
              contentStyle={tooltipStyle}
              formatter={(value: number, name: string) => {
                if (name === "p") return [`${Number(value).toFixed(2)} MPa`, "Pc"];
                if (name === "v") return [`${Number(value).toFixed(0)} m/s`, "Velocity"];
                return [value, name];
              }}
              labelFormatter={(l: number) => `t = ${Number(l).toFixed(2)} ms`}
            />
            {/* Peak-pressure annotation */}
            {peakPressureTime_ms != null && (
              <ReferenceLine
                yAxisId="pc"
                x={peakPressureTime_ms}
                stroke={pcColor}
                strokeDasharray="4 3"
                strokeWidth={1}
                label={{ value: "Peak", position: "top", fontSize: 10, fill: pcColor }}
              />
            )}
            {/* Burn-end annotation */}
            {burnTime_ms != null && peakPressureTime_ms != null && burnTime_ms > peakPressureTime_ms && (
              <ReferenceLine
                yAxisId="pc"
                x={burnTime_ms}
                stroke="hsl(var(--muted-foreground) / 0.45)"
                strokeDasharray="3 3"
                strokeWidth={1}
                label={{ value: "Burn end", position: "top", fontSize: 10, fill: "hsl(var(--muted-foreground) / 0.5)" }}
              />
            )}
            {/* Bore-exit annotation */}
            {boreExitTime_ms != null && (
              <ReferenceLine
                yAxisId="pc"
                x={boreExitTime_ms}
                stroke={CHART_ANNOTATION_COLORS.optimalSubtle}
                strokeDasharray="4 3"
                strokeWidth={1}
                label={{ value: "Bore exit", position: "top", fontSize: 10, fill: CHART_ANNOTATION_COLORS.optimalMuted }}
              />
            )}
            <Line
              yAxisId="pc"
              type="monotone"
              dataKey="p"
              stroke={pcColor}
              strokeWidth={2.2}
              dot={false}
              isAnimationActive={false}
              name="p"
            />
            {hasVelocity && (
              <Line
                yAxisId="vel"
                type="monotone"
                dataKey="v"
                stroke={velColor}
                strokeWidth={2.2}
                strokeDasharray="5 3"
                dot={false}
                isAnimationActive={false}
                name="v"
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {peakPressure != null && (
          <MetricCell
            label={<><Pc /> peak pressure</>}
            value={`${peakPressure.toFixed(1)} MPa`}
            badgeLabel="IB ODE"
            badgeColor="amber"
            tooltip="Peak chamber pressure from interior-ballistics ODE integration"
          />
        )}
        {burnTime_ms != null && (
          <MetricCell
            label="Burn Time"
            value={`${burnTime_ms.toFixed(1)} ms`}
            badgeLabel="IB ODE"
            badgeColor="amber"
            tooltip="Propellant burn time (last sample with Pc > 1% of peak)"
          />
        )}
        {peakVelocity != null && (
          <MetricCell
            label="Peak Velocity"
            value={`${peakVelocity.toFixed(0)} m/s`}
            badgeLabel="IB ODE"
            badgeColor="blue"
            tooltip="Peak projectile velocity from interior-ballistics ODE integration"
          />
        )}
      </div>

      {hasVelocity && (
        <div className="flex items-center gap-3 text-[13px] text-muted-foreground/50">
          <span className="flex items-center gap-1">
            <span className="inline-block w-6 h-px bg-amber-400/70" />
            Pc (MPa)
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-4 border-t border-blue-500/60 border-dashed" />
            Velocity (m/s)
          </span>
        </div>
      )}

      <p className="text-xs text-muted-foreground/40 leading-snug">
        Interior-ballistics ODE — Lagrange pressure gradient model. Screening estimate only.
      </p>
    </div>
  );
}

// ── Details Drawer ───────────────────────────────────────────────────────────────

// ── Thermal Kinetics Panel ────────────────────────────────────────────────────────

const R_J_MOL_K = 8.314;

/** Pre-computed 1000/T values at standard temperature labels for the Arrhenius x-axis. */
const ARRHENIUS_TICKS = [0, 20, 40, 60, 80, 100, 120].map(
  tc => +(1000 / (tc + 273.15)).toFixed(4),
);

interface ArrheniusTickProps {
  x?: number;
  y?: number;
  payload?: { value: number };
}

/** Custom tick that renders °C as primary label and the raw 1000/T value below. */
function ArrheniusTick({ x = 0, y = 0, payload }: ArrheniusTickProps) {
  const invT = payload?.value ?? 0;
  const tc = invT > 0 ? Math.round(1000 / invT - 273.15) : 0;
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={0} dy={11} textAnchor="middle" fontSize={9} fill="hsl(var(--muted-foreground) / 0.6)">
        {tc}°
      </text>
      <text x={0} y={0} dy={21} textAnchor="middle" fontSize={8} fill="hsl(var(--muted-foreground) / 0.4)">
        {invT.toFixed(2)}
      </text>
    </g>
  );
}

const SECONDS_PER_YEAR = 365.25 * 24 * 3600;

const SAFE_LIFE_OPTIONS: { label: string; years: number }[] = [
  { label: "1 yr",  years: 1  },
  { label: "5 yr",  years: 5  },
  { label: "10 yr", years: 10 },
  { label: "25 yr", years: 25 },
];

function ArrheniusPlot({
  ea_kj_mol,
  ln_a_s,
  dsc_onset_c,
}: {
  ea_kj_mol: number;
  ln_a_s: number;
  dsc_onset_c: number | null;
}) {
  const [safeLifeYears, setSafeLifeYears] = useState<number>(1);
  /**
   * Data is keyed on 1000/T (K⁻¹) so the Arrhenius relationship
   * log₁₀(k) = const − Eₐ/(R·ln10) · (1/T) is a STRAIGHT LINE.
   * Points are sorted ascending by invT: lowest invT (2.54 K⁻¹ = 120 °C)
   * appears on the left of the x-axis, highest invT (3.66 K⁻¹ = 0 °C) on
   * the right — placing high temperature on the left, the conventional
   * Arrhenius orientation.
   */
  const chartData = useMemo(() => {
    const ea_j = ea_kj_mol * 1000;
    const points: { invT: number; logk: number }[] = [];
    for (let tc = 0; tc <= 120; tc += 2) {
      const T = tc + 273.15;
      const invT = +(1000 / T).toFixed(5);
      const lnk = ln_a_s - ea_j / (R_J_MOL_K * T);
      const logk = +(lnk / Math.LN10).toFixed(4);
      points.push({ invT, logk });
    }
    return points.sort((a, b) => a.invT - b.invT);
  }, [ea_kj_mol, ln_a_s]);

  const chartRef = useRef<HTMLDivElement>(null);

  const handleDownloadCSV = useCallback(() => {
    const rows: string[] = [
      `# Arrhenius Plot — log10(k) vs 1000/T`,
      `# Ea: ${ea_kj_mol.toFixed(2)} kJ/mol`,
      `# ln(A): ${ln_a_s.toFixed(4)} s⁻¹`,
      `# log10(A): ${(ln_a_s / Math.LN10).toFixed(4)} s⁻¹`,
      ...(dsc_onset_c != null ? [`# DSC onset: ${dsc_onset_c.toFixed(1)} °C`] : []),
      "temperature_celsius,log10_rate_constant_per_s,inverse_temperature_1000_per_K",
    ];
    for (const pt of chartData) {
      const temp_c = +(1000 / pt.invT - 273.15).toFixed(2);
      rows.push(`${temp_c},${pt.logk},${pt.invT}`);
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(blob);
    anchor.download = "arrhenius_plot.csv";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 5000);
  }, [chartData, ea_kj_mol, ln_a_s, dsc_onset_c]);

  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  const axisProps = {
    tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };

  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };

  const dscInvT =
    dsc_onset_c != null && dsc_onset_c >= 0 && dsc_onset_c <= 120
      ? 1000 / (dsc_onset_c + 273.15)
      : null;

  const safeRateLogk = useMemo(
    () => Math.log10(1 / (safeLifeYears * SECONDS_PER_YEAR)),
    [safeLifeYears],
  );

  const yDomain = useMemo<[number, number]>(() => {
    if (chartData.length === 0) return [safeRateLogk - 1, safeRateLogk + 1];
    const dataMin = Math.min(...chartData.map(p => p.logk));
    const dataMax = Math.max(...chartData.map(p => p.logk));
    const pad = (dataMax - dataMin) * 0.08 || 0.5;
    return [
      Math.min(dataMin, safeRateLogk) - pad,
      Math.max(dataMax, safeRateLogk) + pad,
    ];
  }, [chartData, safeRateLogk]);

  const safeLifeLabel = SAFE_LIFE_OPTIONS.find(o => o.years === safeLifeYears)?.label ?? `${safeLifeYears} yr`;

  return (
    <div className="mb-3">
      <div className="flex items-center justify-between mb-1">
        <div className="text-xs font-bold uppercase tracking-wider text-foreground">
          Arrhenius Plot — log₁₀(k) Vs 1000/T
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <span className="text-[13px] text-foreground whitespace-nowrap">τ limit:</span>
            <div className="flex rounded overflow-hidden border border-border/40">
              {SAFE_LIFE_OPTIONS.map(opt => (
                <button
                  key={opt.years}
                  onClick={() => setSafeLifeYears(opt.years)}
                  className={cn(
                    "px-1.5 py-0.5 text-[13px] leading-none transition-colors",
                    safeLifeYears === opt.years
                      ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-semibold"
                      : "text-foreground hover:bg-muted/30",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <ExportButton onClick={handleDownloadCSV} label="Download CSV" />
          <ExportButton
            onClick={() => chartRef.current && downloadSvgAsPng(chartRef.current, "arrhenius_plot.png")}
            label="Download PNG"
          />
        </div>
      </div>
      <div ref={chartRef} className="h-96 w-full px-16">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 4, right: 24, bottom: 32, left: 16 }}>
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="invT"
              type="number"
              domain={["dataMin", "dataMax"]}
              ticks={ARRHENIUS_TICKS}
              tick={<ArrheniusTick />}
              label={{
                value: "Temperature (°C)  /  1000·T⁻¹ (K⁻¹)",
                position: "insideBottom",
                offset: -26,
                fontSize: 17,
                fontWeight: 700,
                fill: "hsl(var(--foreground))",
              }}
              {...axisProps}
            />
            <YAxis
              dataKey="logk"
              type="number"
              domain={yDomain}
              tickCount={5}
              tickFormatter={(v: number) => Number(v).toFixed(1)}
              label={<GenericYAxisLabelLeft value="log₁₀(k / s⁻¹)" fontSize={17} />}
              width={76}
              {...axisProps}
            />
            <ReTooltip
              contentStyle={tooltipStyle}
              formatter={(v: number) => [`${Number(v).toFixed(3)}`, "log₁₀(k)"]}
              labelFormatter={(invTVal: number) => {
                const tc = (1000 / invTVal - 273.15).toFixed(1);
                return `T = ${tc} °C  (1000/T = ${Number(invTVal).toFixed(3)} K⁻¹)`;
              }}
            />
            <Line
              type="linear"
              dataKey="logk"
              stroke="hsl(var(--primary))"
              strokeWidth={2.2}
              dot={false}
              isAnimationActive={false}
              name="log₁₀(k)"
            />
            {dscInvT != null && (
              <ReferenceLine
                x={dscInvT}
                stroke={CHART_ANNOTATION_COLORS.danger}
                strokeDasharray="4 3"
                strokeWidth={2.0}
                label={{
                  value: `DSC ${dsc_onset_c!.toFixed(0)}°C`,
                  position: "top",
                  fontSize: 10,
                  fill: CHART_ANNOTATION_COLORS.danger,
                }}
              />
            )}
            <ReferenceLine
              y={safeRateLogk}
              stroke={CHART_ANNOTATION_COLORS.optimal}
              strokeDasharray="6 3"
              strokeWidth={2.0}
              label={{
                value: `τ = ${safeLifeLabel}`,
                position: "insideTopRight",
                fontSize: 10,
                fill: CHART_ANNOTATION_COLORS.optimal,
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="text-[13px] text-muted-foreground/40 mt-0.5 leading-snug">
        log₁₀(k) = log₁₀(A) − Eₐ/(R·T·ln 10). Straight line confirms Arrhenius behaviour; slope = −Eₐ/(R·ln 10). Dashed red line: DSC onset. Dashed green line: safe-rate threshold (k = 1/τ); temperatures above the intersection mark where storage life falls below τ.
      </p>
    </div>
  );
}


const STORAGE_THRESHOLD_OPTIONS = [7, 14, 30, 60, 90, 180] as const;
type StorageDays = typeof STORAGE_THRESHOLD_OPTIONS[number];

/** Client-side port of critical_temp_c() from kinetics.py.
 *  T_c = Ea_J / (R · (ln_A + ln(threshold_s))) − 273.15  */
function computeCriticalTempC(ea_kj_mol: number, ln_a_s: number, days: number): number | null {
  const threshold_s = days * 86400;
  const denom = ln_a_s + Math.log(threshold_s);
  if (denom <= 0) return null;
  const T_K = (ea_kj_mol * 1000) / (R_J_MOL_K * denom);
  if (!isFinite(T_K) || T_K <= 0) return null;
  return T_K - 273.15;
}

// ── Client-side mirror of services/ballistics-engine/app/services/kinetics.py ──
// Kept in sync with COMPONENT_KINETICS / KINETICS_NAME_MAP. Used only for the
// T_crit sensitivity mini-chart (no backend round-trip needed).
type ClientKineticsEntry = {
  ea: number;        // Ea_kJ_mol
  lnA: number;       // ln(A_s)
  dscOnset: number;  // °C, used to pick the controlling component
  short: string;     // short label for chart axes / titles
};

const CLIENT_COMPONENT_KINETICS: Record<string, ClientKineticsEntry> = {
  rdx:   { ea: 197.0, lnA: 42.6, dscOnset: 204.0, short: "RDX"   },
  hmx:   { ea: 220.0, lnA: 47.2, dscOnset: 280.0, short: "HMX"   },
  nc:    { ea: 183.0, lnA: 38.0, dscOnset: 185.0, short: "NC"    },
  ng:    { ea: 146.0, lnA: 28.8, dscOnset: 160.0, short: "NG"    },
  ap:    { ea: 120.0, lnA: 21.9, dscOnset: 240.0, short: "AP"    },
  htpb:  { ea: 130.0, lnA: 25.3, dscOnset: 350.0, short: "HTPB"  },
  tnt:   { ea: 152.0, lnA: 32.2, dscOnset: 295.0, short: "TNT"   },
  petn:  { ea: 196.0, lnA: 41.4, dscOnset: 165.0, short: "PETN"  },
  adn:   { ea: 133.0, lnA: 27.6, dscOnset: 130.0, short: "ADN"   },
  dpa:   { ea: 180.0, lnA: 34.5, dscOnset: 300.0, short: "DPA"   },
  ec:    { ea: 170.0, lnA: 32.2, dscOnset: 290.0, short: "EC"    },
  tatb:  { ea: 236.0, lnA: 46.1, dscOnset: 360.0, short: "TATB"  },
  cl20:  { ea: 220.0, lnA: 43.7, dscOnset: 217.0, short: "CL-20" },
  dina:  { ea: 143.0, lnA: 27.6, dscOnset: 140.0, short: "DINA"  },
  al:    { ea: 460.0, lnA: 69.1, dscOnset: 660.0, short: "Al"    },
  kno3:  { ea: 150.0, lnA: 27.6, dscOnset: 400.0, short: "KNO₃"  },
  gap:   { ea: 160.0, lnA: 32.0, dscOnset: 220.0, short: "GAP"   },
  tmetn: { ea: 152.0, lnA: 30.1, dscOnset: 175.0, short: "TMETN" },
  bttn:  { ea: 148.0, lnA: 29.0, dscOnset: 165.0, short: "BTTN"  },
  tegdn: { ea: 140.0, lnA: 26.5, dscOnset: 185.0, short: "TEGDN" },
  nq:    { ea: 218.0, lnA: 45.4, dscOnset: 232.0, short: "NQ"      },
  mc:    { ea: 175.0, lnA: 33.4, dscOnset: 290.0, short: "MC"      },
  degdn: { ea: 138.0, lnA: 26.3, dscOnset: 178.0, short: "DEGDN"   },
  bu_nena: { ea: 134.0, lnA: 25.8, dscOnset: 190.0, short: "Bu-NENA" },
};

const CLIENT_KINETICS_NAME_MAP: Record<string, string> = {
  "rdx": "rdx", "cyclonite": "rdx", "hexogen": "rdx",
  "cyclotrimethylenetrinitramine": "rdx",
  "hmx": "hmx", "octogen": "hmx", "cyclotetramethylenetetranitramine": "hmx",
  "nc": "nc", "nitrocellulose": "nc", "guncotton": "nc", "cellulose nitrate": "nc",
  "ng": "ng", "nitroglycerin": "ng", "nitroglycerine": "ng",
  "glyceryl trinitrate": "ng",
  "ap": "ap", "ammonium perchlorate": "ap",
  "htpb": "htpb", "hydroxyl-terminated polybutadiene": "htpb",
  "hydroxyl terminated polybutadiene": "htpb", "binder": "htpb",
  "tnt": "tnt", "trinitrotoluene": "tnt", "2,4,6-trinitrotoluene": "tnt",
  "petn": "petn", "pentaerythritol tetranitrate": "petn",
  "adn": "adn", "adndn": "adn", "ammonium dinitramide": "adn",
  "dpa": "dpa", "diphenylamine": "dpa",
  "ec": "ec", "ethyl centralite": "ec", "centralite i": "ec",
  "tatb": "tatb", "triaminotrinitrobenzene": "tatb",
  "cl-20": "cl20", "cl20": "cl20", "hniw": "cl20",
  "hexanitrohexaazaisowurtzitane": "cl20",
  "dina": "dina", "dnda": "dina", "diethylnitramine dinitrate": "dina",
  "al": "al", "aluminum": "al", "aluminium": "al",
  "kno3": "kno3", "potassium nitrate": "kno3",
  "gap": "gap", "glycidyl azide polymer": "gap",
  "poly(glycidyl azide)": "gap", "poly glycidyl azide": "gap",
  "tmetn": "tmetn", "trimethylolethane trinitrate": "tmetn",
  "trimethylol ethane trinitrate": "tmetn",
  "bttn": "bttn", "1,2,4-butanetriol trinitrate": "bttn",
  "butanetriol trinitrate": "bttn",
  "tegdn": "tegdn", "triethyleneglycol dinitrate": "tegdn",
  "triethylene glycol dinitrate": "tegdn", "glycol dinitrate": "tegdn",
  "nq": "nq", "nitroguanidine": "nq", "picrite": "nq",
  "mc": "mc", "methyl centralite": "mc", "centralite ii": "mc",
  "1,3-dimethyl-1,3-diphenylurea": "mc", "dimethyldiphenylurea": "mc",
  "degdn": "degdn", "diethyleneglycol dinitrate": "degdn",
  "diethylene glycol dinitrate": "degdn", "diethyleneglycol-dinitrate": "degdn",
  "bu_nena": "bu_nena", "bu-nena": "bu_nena", "bunena": "bu_nena",
  "butyl-nena": "bu_nena", "butyl nena": "bu_nena",
  "butyl nitratoethylnitramine": "bu_nena",
  "n-butyl-n-(2-nitroxyethyl)nitramine": "bu_nena",
};

/** Mirror of _resolve_key() from kinetics.py. Returns CLIENT_COMPONENT_KINETICS key. */
function resolveKineticsKey(name: string): string | null {
  if (!name) return null;
  const k = name.toLowerCase().trim();
  if (k in CLIENT_KINETICS_NAME_MAP) return CLIENT_KINETICS_NAME_MAP[k];
  const k2 = k.replace(/[-_]/g, " ");
  if (k2 in CLIENT_KINETICS_NAME_MAP) return CLIENT_KINETICS_NAME_MAP[k2];
  let best: string | null = null;
  let bestLen = 0;
  for (const [alias, mapped] of Object.entries(CLIENT_KINETICS_NAME_MAP)) {
    if (k.includes(alias) && alias.length > bestLen) {
      best = mapped;
      bestLen = alias.length;
    }
  }
  return best;
}

interface CompFrac { component: string; mass_fraction: number }

interface SensitivityCtx {
  matched: Array<{ key: string; frac: number }>; // mass_fraction as provided
  totalAll: number;                                // sum of all input fractions
  controllingKey: string;
  controllingFrac: number;                         // current mass fraction (input units)
}

/** Identify the controlling (weakest) component using the same criteria as the
 *  backend: among matched components with normalized fraction ≥ 5 %, pick the
 *  lowest DSC onset. Returns null if no components are matched. */
function buildSensitivityContext(composition: CompFrac[]): SensitivityCtx | null {
  if (!composition || composition.length === 0) return null;
  const totalAll = composition.reduce((s, c) => s + (c.mass_fraction || 0), 0);
  if (totalAll <= 0) return null;
  const matched: Array<{ key: string; frac: number }> = [];
  for (const c of composition) {
    if (!c.component || c.mass_fraction == null || c.mass_fraction <= 0) continue;
    const key = resolveKineticsKey(c.component);
    if (key && key in CLIENT_COMPONENT_KINETICS) {
      matched.push({ key, frac: c.mass_fraction });
    }
  }
  if (matched.length === 0) return null;
  const significant = matched.filter(m => (m.frac / totalAll) >= 0.05);
  const pool = significant.length > 0 ? significant : matched;
  const sorted = [...pool].sort(
    (a, b) => CLIENT_COMPONENT_KINETICS[a.key].dscOnset - CLIENT_COMPONENT_KINETICS[b.key].dscOnset,
  );
  const ctrl = sorted[0];
  return {
    matched,
    totalAll,
    controllingKey: ctrl.key,
    controllingFrac: ctrl.frac,
  };
}

/** Sweep the controlling component's mass fraction over ±20 % (relative) and
 *  recompute T_crit at the selected storage threshold. Other components are
 *  rescaled proportionally so the original total mass is preserved. */
function computeTcSensitivity(
  ctx: SensitivityCtx,
  storageDays: number,
): Array<{ fracPct: number; tc: number | null }> {
  const { matched, totalAll, controllingKey, controllingFrac } = ctx;
  const restAll = totalAll - controllingFrac;
  const points: Array<{ fracPct: number; tc: number | null }> = [];
  // 21 sample points: -20%, -18%, …, +18%, +20% (relative)
  for (let pct = -20; pct <= 20; pct += 2) {
    const newCtrl = controllingFrac * (1 + pct / 100);
    if (newCtrl <= 0 || newCtrl >= totalAll) {
      points.push({ fracPct: (newCtrl / totalAll) * 100, tc: null });
      continue;
    }
    const restScale = restAll > 0 ? (totalAll - newCtrl) / restAll : 0;
    let eaBlend = 0;
    let lnABlend = 0;
    for (const m of matched) {
      const massFrac = m.key === controllingKey ? newCtrl : m.frac * restScale;
      const data = CLIENT_COMPONENT_KINETICS[m.key];
      // Match backend rule-of-mixtures: weight by fraction / total_input_frac
      const w = massFrac / totalAll;
      eaBlend += data.ea * w;
      lnABlend += data.lnA * w;
    }
    const tc = computeCriticalTempC(eaBlend, lnABlend, storageDays);
    points.push({ fracPct: (newCtrl / totalAll) * 100, tc });
  }
  return points;
}

function ThermalKineticsPanel({
  kin,
  composition,
}: {
  kin: KineticsResult;
  composition?: Array<{ component: string; mass_fraction: number }>;
}) {
  const hasData = kin.ea_kj_mol != null || kin.dsc_onset_c != null;
  const ttoRows = kin.time_to_onset ?? [];
  const matched = kin.n_components_matched ?? 0;
  const total   = kin.n_components_total   ?? 0;

  const [storageDays, setStorageDays] = useState<StorageDays>(30);

  const criticalTempC = useMemo(() => {
    if (kin.ea_kj_mol != null && kin.ln_a_s != null) {
      return computeCriticalTempC(kin.ea_kj_mol, kin.ln_a_s, storageDays);
    }
    // Fall back to backend-computed value only when the 30-day preset is selected
    if (storageDays === 30) return kin.critical_storage_temp_c ?? null;
    return null;
  }, [kin.ea_kj_mol, kin.ln_a_s, kin.critical_storage_temp_c, storageDays]);

  const sensitivityCtx = useMemo(
    () => buildSensitivityContext(composition ?? []),
    [composition],
  );

  const sensitivityChart = useMemo(() => {
    if (!sensitivityCtx) return null;
    const points = computeTcSensitivity(sensitivityCtx, storageDays);
    const valid = points.filter(p => p.tc != null && isFinite(p.tc));
    if (valid.length < 2) return null;
    const currentFracPct = (sensitivityCtx.controllingFrac / sensitivityCtx.totalAll) * 100;
    // Recompute T_crit exactly at the current composition (no nearest-sample
    // approximation) so the marker sits precisely on the curve.
    let eaCur = 0, lnACur = 0;
    for (const m of sensitivityCtx.matched) {
      const w = m.frac / sensitivityCtx.totalAll;
      eaCur += CLIENT_COMPONENT_KINETICS[m.key].ea * w;
      lnACur += CLIENT_COMPONENT_KINETICS[m.key].lnA * w;
    }
    const currentTc = computeCriticalTempC(eaCur, lnACur, storageDays);
    return {
      data: points.map(p => ({ fracPct: +p.fracPct.toFixed(3), tc: p.tc })),
      currentFracPct: +currentFracPct.toFixed(3),
      currentTc: currentTc != null && isFinite(currentTc) ? +currentTc.toFixed(2) : null,
      shortName: CLIENT_COMPONENT_KINETICS[sensitivityCtx.controllingKey].short,
    };
  }, [sensitivityCtx, storageDays]);

  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wider text-foreground mb-2 flex items-center gap-1.5">
        <Flame className="w-3 h-3" />
        Thermal Kinetics — Arrhenius Decomposition
        <ProvenanceBadge label="Arrhenius lit." color="amber" />
      </div>

      {/* Zero-match notice */}
      {!hasData && (
        <div className="flex items-start gap-1.5 px-2.5 py-2 bg-muted/10 border border-border/30 rounded text-xs text-muted-foreground/50 leading-snug mb-2">
          <Info className="w-3 h-3 flex-shrink-0 mt-0.5 opacity-60" />
          <span>
            No components matched the Arrhenius kinetics database ({total} component{total !== 1 ? "s" : ""} evaluated).
            Kinetics estimates require at least one energetic component with published Arrhenius parameters
            (NC, NG, RDX, HMX, AP, HTPB, TNT, PETN, ADN, TATB, CL-20, DPA, Al, KNO₃, GAP, DINA/DNDA).
          </span>
        </div>
      )}

      {/* Key metric chips */}
      <div className="flex flex-wrap gap-2 mb-3">
        {kin.ea_kj_mol != null && (
          <div className="px-2 py-1 bg-orange-500/8 border border-orange-500/20 rounded text-xs font-mono">
            Eₐ = <strong>{kin.ea_kj_mol.toFixed(0)} kJ/mol</strong>
          </div>
        )}
        {kin.dsc_onset_c != null && (
          <div className="px-2 py-1 bg-red-500/8 border border-red-500/20 rounded text-xs font-mono">
            DSC onset = <strong>{kin.dsc_onset_c.toFixed(0)} °C</strong>
            <span className="text-xs text-muted-foreground/50 ml-1">(weakest component)</span>
          </div>
        )}
        {kin.dsc_onset_weighted_c != null && kin.dsc_onset_weighted_c !== kin.dsc_onset_c && (
          <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-xs font-mono text-foreground">
            DSC weighted = <strong>{kin.dsc_onset_weighted_c.toFixed(0)} °C</strong>
          </div>
        )}
        {kin.dH_decomp_J_g != null && (
          <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-xs font-mono text-foreground">
            ΔH_decomp = <strong>{kin.dH_decomp_J_g.toFixed(0)} J/g</strong>
          </div>
        )}
      </div>

      {/* Storage threshold selector + critical temperature badge */}
      {(kin.ea_kj_mol != null && kin.ln_a_s != null) || kin.critical_storage_temp_c != null ? (
        <div className="mb-3">
          {/* Threshold selector — only shown when we have Arrhenius params for client-side recompute */}
          {kin.ea_kj_mol != null && kin.ln_a_s != null && (
            <div className="flex items-center gap-1.5 mb-1.5">
              <span className="text-xs text-foreground font-medium">Storage threshold:</span>
              <div className="flex items-center gap-1">
                {STORAGE_THRESHOLD_OPTIONS.map((d) => (
                  <button
                    key={d}
                    onClick={() => setStorageDays(d)}
                    className={cn(
                      "px-1.5 py-0.5 rounded text-xs font-medium border transition-colors",
                      storageDays === d
                        ? "bg-primary/15 border-primary/40 text-primary"
                        : "bg-transparent border-border/30 text-foreground hover:border-border/60",
                    )}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>
          )}
          {/* Reactive critical temperature badge */}
          {criticalTempC != null && (() => {
            const T = criticalTempC;
            const isHighRisk = T <= 70;
            return (
              <div
                className={cn(
                  "flex items-start gap-1.5 px-2.5 py-2 rounded border",
                  isHighRisk
                    ? "bg-red-500/10 border-red-500/40"
                    : "bg-amber-500/10 border-amber-500/30",
                )}
              >
                <AlertTriangle
                  className={cn(
                    "w-3.5 h-3.5 flex-shrink-0 mt-0.5",
                    isHighRisk ? "text-red-500" : "text-amber-500",
                  )}
                />
                <div>
                  <p
                    className={cn(
                      "text-xs font-semibold leading-snug",
                      isHighRisk ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-400",
                    )}
                  >
                    Critical above {T.toFixed(1)} °C — τ &lt; {storageDays} days
                  </p>
                  <p className="text-xs text-muted-foreground/75 mt-0.5 leading-snug">
                    Storage above this temperature reduces the estimated time constant below{" "}
                    {storageDays} days and is considered unsafe for long-term storage.
                    This threshold is a <em>screening guide</em> — mandatory DSC testing is required.
                  </p>
                </div>
              </div>
            );
          })()}
        </div>
      ) : null}

      {/* Controlling component */}
      {kin.controlling_component && (
        <p className="text-xs text-muted-foreground/50 mb-2 leading-snug">
          <span className="font-semibold text-foreground/60">Weakest component:</span>{" "}
          {kin.controlling_component}
        </p>
      )}

      {/* T_crit sensitivity mini-chart vs controlling component mass fraction */}
      {sensitivityChart && (
        <div className="mb-3">
          <div className="flex items-center gap-1.5 mb-1">
            <Sliders className="w-3 h-3 text-muted-foreground/50" />
            <div className="text-xs font-semibold uppercase tracking-wider text-foreground">
              T_crit Sensitivity — {sensitivityChart.shortName} mass fraction (±20 %)
            </div>
          </div>
          <div className="h-80 w-full px-16">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={sensitivityChart.data}
                margin={{ top: 4, right: 24, bottom: 28, left: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border) / 0.35)" />
                <XAxis
                  dataKey="fracPct"
                  type="number"
                  domain={["dataMin", "dataMax"]}
                  tickFormatter={(v: number) => `${Number(v).toFixed(0)}%`}
                  tickLine={false}
                  axisLine={{ stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 }}
                  tick={{ fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 }}
                  label={{
                    value: `${sensitivityChart.shortName} mass fraction`,
                    position: "insideBottom",
                    offset: -10,
                    fontSize: 17,
                    fontWeight: 700,
                    fill: "hsl(var(--foreground))",
                  }}
                />
                <YAxis
                  dataKey="tc"
                  type="number"
                  domain={["auto", "auto"]}
                  tickFormatter={(v: number) => `${Number(v).toFixed(0)}`}
                  tickLine={false}
                  axisLine={{ stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 }}
                  tick={{ fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 }}
                  width={65}
                  label={<GenericYAxisLabelLeft value="T_crit (°C)" fontSize={17} />}
                />
                <ReTooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border) / 0.6)",
                    borderRadius: 6,
                    fontSize: 14,
                    color: "hsl(var(--foreground))",
                    padding: "4px 8px",
                  }}
                  formatter={(v: number) => [`${Number(v).toFixed(1)} °C`, "T_crit"]}
                  labelFormatter={(p: number) =>
                    `${sensitivityChart.shortName} = ${Number(p).toFixed(1)}%`
                  }
                />
                <Line
                  type="monotone"
                  dataKey="tc"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2.2}
                  dot={false}
                  isAnimationActive={false}
                  connectNulls
                />
                {sensitivityChart.currentTc != null && (
                  <ReferenceDot
                    x={sensitivityChart.currentFracPct}
                    y={sensitivityChart.currentTc}
                    r={3.5}
                    fill="hsl(var(--primary))"
                    stroke="hsl(var(--background))"
                    strokeWidth={2.2}
                    ifOverflow="extendDomain"
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[13px] text-muted-foreground/40 mt-0.5 leading-snug">
            Marker = current composition. Other components are rescaled
            proportionally so total mass is preserved. Threshold τ = {storageDays} d.
          </p>
        </div>
      )}

      {/* Isothermal time-to-onset table */}
      {ttoRows.length > 0 && (
        <div className="mb-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/50 mb-1">
            Isothermal Time-to-Onset (First order estimate)
          </div>
          <div className="rounded border border-border/30 overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-muted/20 border-b border-border/30">
                  <th className="px-2 py-1 text-left font-semibold text-muted-foreground/60">Storage Temp</th>
                  <th className="px-2 py-1 text-right font-semibold text-muted-foreground/60">Est. Time Constant</th>
                </tr>
              </thead>
              <tbody>
                {ttoRows.map((row, i) => (
                  <tr key={i} className={cn("border-b border-border/20", i % 2 === 0 ? "bg-transparent" : "bg-muted/5")}>
                    <td className="px-2 py-1 font-mono text-foreground/70">{row.temp_c.toFixed(0)} °C</td>
                    <td className="px-2 py-1 text-right font-mono text-foreground/70">{row.duration_human}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[13px] text-muted-foreground/40 mt-0.5 leading-snug">
            τ = 1/k(T), k(T) = A·exp(−Eₐ/RT). Time constant for 63% decomposition.
          </p>
        </div>
      )}

      {/* Arrhenius Plot: log₁₀(k) vs T */}
      {kin.ea_kj_mol != null && kin.ln_a_s != null && (
        <ArrheniusPlot
          ea_kj_mol={kin.ea_kj_mol}
          ln_a_s={kin.ln_a_s}
          dsc_onset_c={kin.dsc_onset_c ?? null}
        />
      )}

      {/* Coverage note */}
      {total > 0 && (
        <p className="text-xs text-muted-foreground/40 mb-1.5 leading-snug">
          {matched}/{total} component{total !== 1 ? "s" : ""} matched to Arrhenius database.
        </p>
      )}

      {/* Disclaimer */}
      <div className="px-2.5 py-1.5 bg-amber-500/8 border border-amber-500/20 rounded text-xs text-amber-700/80 dark:text-amber-400/70 leading-snug flex items-start gap-1.5">
        <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
        <span>
          <strong>Screening estimates only.</strong> Single global reaction model per component;
          real decomposition is multi-step. Mandatory DSC testing required before any storage
          or experimental decision. Provenance: Arrhenius open literature (Brill 1997, Robertson 1948,
          Oxley 2002 et al.)
        </span>
      </div>

      {/* References */}
      {(kin.references ?? []).length > 0 && (
        <ul className="mt-1.5 space-y-0.5">
          {(kin.references ?? []).map((r, i) => (
            <li key={i} className="text-[13px] text-muted-foreground/40 leading-snug">• {r}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Shelf Life & Ageing Panel ──────────────────────────────────────────────────

const AGEING_AXIS_PROPS = {
  tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
  tickLine: false as const,
  tickMargin: 8,
  axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
};

// Client-side Arrhenius constants mirrored from ageing.py STABILISER_KINETICS
const _R_GAS = 8.314;
const _TIME_GRID_YEARS = 30;
const _N_POINTS = 61;

const COMPARE_STABILISERS = [
  { key: "dpa",          label: "DPA",          color: "hsl(var(--primary))",  ea: 95_000,  lnA: Math.log(2.5e8) },
  { key: "ec",           label: "EC",           color: "hsl(142 65% 45%)",     ea: 102_000, lnA: Math.log(8.0e8) },
  { key: "akardite",     label: "Akardite II",  color: "hsl(38 90% 52%)",      ea: 108_000, lnA: Math.log(5.0e9) },
  { key: "mc",           label: "MC",           color: "hsl(262 65% 58%)",     ea: 100_000, lnA: Math.log(6.5e8) },
  { key: "resorcinol",   label: "Resorcinol",   color: "hsl(196 75% 48%)",     ea: 88_000,  lnA: Math.log(5.0e7) },
  { key: "ndpa",         label: "2-NDPA",       color: "hsl(348 75% 55%)",     ea: 98_000,  lnA: Math.log(4.0e8) },
  { key: "4ndpa",        label: "4-NDPA",       color: "hsl(24 85% 52%)",      ea: 96_000,  lnA: Math.log(4.5e8) },
  { key: "mna",          label: "MNA",          color: "hsl(168 60% 42%)",     ea: 88_000,  lnA: Math.log(8.0e7) },
  { key: "pbn",          label: "PBN",          color: "hsl(290 55% 55%)",     ea: 82_000,  lnA: Math.log(2.0e7) },
  { key: "dpg",          label: "DPG",          color: "hsl(52 80% 45%)",      ea: 85_000,  lnA: Math.log(3.5e7) },
  { key: "phenothiazine",label: "Phenothiazine",color: "hsl(210 60% 50%)",     ea: 80_000,  lnA: Math.log(1.5e7) },
];


function _clientKAtTemp(ea: number, lnA: number, temp_c: number): number {
  const T = temp_c + 273.15;
  return Math.exp(lnA - ea / (_R_GAS * T));
}

function _clientCurve(ea: number, lnA: number, temp_c: number): { year: number; stabiliser_pct: number }[] {
  const k = _clientKAtTemp(ea, lnA, temp_c);
  const dt_yr = _TIME_GRID_YEARS / (_N_POINTS - 1);
  const dt_s = dt_yr * 365.25 * 24 * 3600;
  const curve: { year: number; stabiliser_pct: number }[] = [];
  for (let i = 0; i < _N_POINTS; i++) {
    const t_s = i * dt_s;
    curve.push({ year: i * dt_yr, stabiliser_pct: Math.max(100 * Math.exp(-k * t_s), 0) });
  }
  return curve;
}

function _clientServiceLife(ea: number, lnA: number, temp_c: number): number {
  const k = _clientKAtTemp(ea, lnA, temp_c);
  if (k <= 0) return 999;
  return Math.min(-Math.log(0.10) / k / (365.25 * 24 * 3600), 999);
}

function _fmtYears(y: number | null | undefined): string {
  if (y == null) return "—";
  if (y >= 999) return "> 500 yr";
  if (y >= 100) return `${Math.round(y)} yr`;
  if (y >= 10) return `${y.toFixed(1)} yr`;
  if (y >= 1) return `${y.toFixed(2)} yr`;
  const months = y * 12;
  if (months >= 1) return `${months.toFixed(1)} mo`;
  const days = y * 365.25;
  return `${Math.round(days)} d`;
}

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const MISSION_REGION_PRESETS: Record<string, number[]> = {
  Arctic:        [-30, -28, -20, -10, 0, 8, 12, 10, 2, -8, -20, -28],
  Temperate:     [2, 3, 7, 12, 17, 21, 23, 22, 18, 12, 6, 3],
  Mediterranean: [10, 11, 14, 17, 21, 26, 29, 29, 25, 20, 15, 11],
  Tropical:      [27, 28, 29, 30, 30, 29, 28, 28, 28, 28, 28, 27],
};

/** Compute mission-profile service life (years) from 12 monthly temps using client-side Arrhenius. */
function _clientMissionProfileServiceLife(
  ea: number,
  lnA: number,
  monthlyTemps: number[],
): { serviceLife: number; effectiveTempC: number | null } {
  const dtMonthS = (365.25 * 24 * 3600) / 12;
  const tYearS = 365.25 * 24 * 3600;
  const totalRate = monthlyTemps.reduce((sum, t) => sum + _clientKAtTemp(ea, lnA, t) * dtMonthS, 0);
  const kEff = totalRate / tYearS;
  if (kEff <= 0) return { serviceLife: 999, effectiveTempC: null };
  const sl = Math.min(-Math.log(0.10) / kEff / tYearS, 999);
  let effectiveTempC: number | null = null;
  try {
    const denom = lnA - Math.log(kEff);
    if (denom > 0) effectiveTempC = Math.round((ea / (_R_GAS * denom) - 273.15) * 10) / 10;
  } catch { /* ignore */ }
  return { serviceLife: sl, effectiveTempC };
}

/** Compute service life at constant temp using client-side Arrhenius. */
function _clientConstServiceLife(ea: number, lnA: number, tempC: number): number {
  return _clientServiceLife(ea, lnA, tempC);
}

/** Linear interpolation between the two bracketing precomputed curves for an arbitrary temperature. */
function _interpolateCurve(
  curves: AgeingCurveAtTemp[],
  targetTemp: number,
): { curve: AgeingCurvePoint[]; service_life_years: number } {
  if (curves.length === 0) return { curve: [], service_life_years: 0 };
  const sorted = [...curves].sort((a, b) => a.temp_c - b.temp_c);
  const exact = sorted.find(c => c.temp_c === targetTemp);
  if (exact) return { curve: exact.curve, service_life_years: exact.service_life_years };
  const loIdx = sorted.reduce((best, c, i) => (c.temp_c <= targetTemp ? i : best), -1);
  if (loIdx < 0) return { curve: sorted[0].curve, service_life_years: sorted[0].service_life_years };
  if (loIdx >= sorted.length - 1) {
    const last = sorted[sorted.length - 1];
    return { curve: last.curve, service_life_years: last.service_life_years };
  }
  const lo = sorted[loIdx];
  const hi = sorted[loIdx + 1];
  const t = (targetTemp - lo.temp_c) / (hi.temp_c - lo.temp_c);
  const interp = lo.curve.map((pt, i) => ({
    year: pt.year,
    stabiliser_pct: Math.max(0, pt.stabiliser_pct + t * (hi.curve[i].stabiliser_pct - pt.stabiliser_pct)),
  }));
  const crossIdx = interp.findIndex(pt => pt.stabiliser_pct <= 10);
  let sl = 999;
  if (crossIdx === 0) {
    sl = 0.001;
  } else if (crossIdx > 0) {
    const prev = interp[crossIdx - 1];
    const curr = interp[crossIdx];
    const frac = (10 - prev.stabiliser_pct) / (curr.stabiliser_pct - prev.stabiliser_pct);
    sl = Math.max(0, prev.year + frac * (curr.year - prev.year));
  }
  return { curve: interp, service_life_years: sl };
}

// ---------------------------------------------------------------------------
// Composite Propellant Ageing Card
// ---------------------------------------------------------------------------
function _svgSparkline(
  pts: { x: number; y: number }[],
  w: number,
  h: number,
  color: string,
): string {
  if (pts.length < 2) return "";
  const xs = pts.map(p => p.x);
  const ys = pts.map(p => p.y);
  const minX = Math.min(...xs); const maxX = Math.max(...xs);
  const minY = Math.min(...ys); const maxY = Math.max(...ys);
  const px = (x: number) => ((x - minX) / (maxX - minX || 1)) * w;
  const py = (y: number) => h - ((y - minY) / (maxY - minY || 1)) * h;
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join(" ");
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function CompositeAgeingCard({ ageing }: { ageing: AgeingResult }) {
  const tgCurve = ageing.tg_shift_curve ?? [];
  const modCurve = ageing.modulus_degradation_curve ?? [];
  const slRange = ageing.composite_shelf_life_range_years;
  const risk = ageing.debonding_risk ?? "moderate";
  const riskColor =
    risk === "high"
      ? "text-red-600 dark:text-red-400 bg-red-500/8 border-red-400/30"
      : risk === "moderate"
        ? "text-amber-700 dark:text-amber-400 bg-amber-500/8 border-amber-400/30"
        : "text-emerald-700 dark:text-emerald-400 bg-emerald-500/8 border-emerald-400/30";

  const tgSvg = _svgSparkline(
    tgCurve.map(p => ({ x: p.year, y: p.tg_c })),
    160, 36, "#60a5fa",
  );
  const modSvg = _svgSparkline(
    modCurve.map(p => ({ x: p.year, y: p.modulus_pct })),
    160, 36, "#a78bfa",
  );

  const refTg = tgCurve[0]?.tg_c;
  const endTg = tgCurve[tgCurve.length - 1]?.tg_c;
  const refMod = modCurve[0]?.modulus_pct;
  const endMod = modCurve[modCurve.length - 1]?.modulus_pct;

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/50 flex items-center gap-1.5">
        <Clock className="w-3 h-3" />
        Shelf Life &amp; Ageing — Composite Propellant (HTPB Binder)
        <ProvenanceBadge label="Arrhenius lit." color="amber" />
      </div>

      {/* Mechanism info banner */}
      <div className="flex items-start gap-2 px-3 py-2.5 bg-blue-500/6 border border-blue-400/25 rounded-lg">
        <Info className="w-3.5 h-3.5 text-blue-500 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-blue-800/70 dark:text-blue-300/70 leading-relaxed">
          HTPB-based composite propellants do <strong>not</strong> require a nitrate-ester stabiliser.
          Ageing is governed by <strong>binder oxidation</strong> (crosslink density / chain scission) and
          <strong> AP–binder interface degradation</strong>, not stabiliser depletion.
        </p>
      </div>

      {/* Key metrics grid */}
      <div className="grid grid-cols-2 gap-2">
        {/* Shelf life range */}
        <div className="px-3 py-2.5 bg-muted/10 border border-border/40 rounded-lg">
          <div className="text-xs text-muted-foreground/50 uppercase tracking-wider mb-1">Estimated shelf life</div>
          <div className="text-[15px] font-semibold text-foreground/90">
            {slRange ? `${slRange[0]}–${slRange[1]} yr` : "15–20 yr"}
          </div>
          <div className="text-xs text-muted-foreground/40 mt-0.5">NATO AOP-48 / Sutton RPE §16</div>
        </div>
        {/* Tg initial */}
        <div className="px-3 py-2.5 bg-muted/10 border border-border/40 rounded-lg">
          <div className="text-xs text-muted-foreground/50 uppercase tracking-wider mb-1">Binder Tg (initial)</div>
          <div className="text-[15px] font-semibold text-foreground/90">
            {ageing.tg_initial_c != null ? `${ageing.tg_initial_c.toFixed(0)} °C` : "−73 °C"}
          </div>
          <div className="text-xs text-muted-foreground/40 mt-0.5">HTPB R-45 as-cast (Muthiah 1992)</div>
        </div>
        {/* AP–binder debonding risk */}
        <div className="px-3 py-2.5 bg-muted/10 border border-border/40 rounded-lg">
          <div className="text-xs text-muted-foreground/50 uppercase tracking-wider mb-1">AP–binder debonding</div>
          <div className={cn("inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-xs font-semibold mt-0.5", riskColor)}>
            {risk === "high" ? "HIGH risk" : risk === "moderate" ? "MODERATE risk" : "LOW risk"}
          </div>
          <div className="text-xs text-muted-foreground/40 mt-1">Based on AP loading & storage temp</div>
        </div>
        {/* Storage limits */}
        <div className="px-3 py-2.5 bg-muted/10 border border-border/40 rounded-lg">
          <div className="text-xs text-muted-foreground/50 uppercase tracking-wider mb-1">Storage limits</div>
          <div className="text-xs text-foreground/80 font-medium">
            T &lt; {ageing.max_service_temp_c ?? 60} °C
          </div>
          <div className="text-xs text-foreground/80 font-medium">
            RH &lt; {ageing.max_storage_rh_pct ?? 65} %
          </div>
          <div className="text-xs text-muted-foreground/40 mt-0.5">AP hygroscopicity limit</div>
        </div>
      </div>

      {/* Sparkline charts */}
      <div className="grid grid-cols-2 gap-2">
        {/* Tg shift sparkline */}
        {tgCurve.length >= 2 && (
          <div className="px-3 py-2.5 bg-muted/10 border border-border/40 rounded-lg">
            <div className="text-xs text-muted-foreground/50 uppercase tracking-wider mb-1.5">
              Tg shift vs age (25 °C)
            </div>
            <svg width="100%" viewBox={`0 0 160 36`} className="overflow-visible" dangerouslySetInnerHTML={{ __html: tgSvg }} />
            <div className="flex justify-between text-[13px] text-muted-foreground/40 mt-1">
              <span>{refTg != null ? `${refTg.toFixed(0)} °C` : "—"} at t=0</span>
              <span>{endTg != null ? `${endTg.toFixed(0)} °C` : "—"} at 20 yr</span>
            </div>
            <div className="text-[13px] text-muted-foreground/35 mt-0.5">Eₐ ≈ 80 kJ mol⁻¹ (Celina 2005)</div>
          </div>
        )}
        {/* Modulus degradation sparkline */}
        {modCurve.length >= 2 && (
          <div className="px-3 py-2.5 bg-muted/10 border border-border/40 rounded-lg">
            <div className="text-xs text-muted-foreground/50 uppercase tracking-wider mb-1.5">
              Modulus vs age (% of initial)
            </div>
            <svg width="100%" viewBox={`0 0 160 36`} className="overflow-visible" dangerouslySetInnerHTML={{ __html: modSvg }} />
            <div className="flex justify-between text-[13px] text-muted-foreground/40 mt-1">
              <span>{refMod != null ? `${refMod.toFixed(0)} %` : "—"} at t=0</span>
              <span>{endMod != null ? `${endMod.toFixed(0)} %` : "—"} at 20 yr</span>
            </div>
            <div className="text-[13px] text-muted-foreground/35 mt-0.5">Eₐ ≈ 75 kJ mol⁻¹ (Dunn & Wilson 1994)</div>
          </div>
        )}
      </div>

      {/* Coming-soon: full binder oxidation model */}
      <div className="flex items-start gap-2 px-3 py-2 bg-muted/6 border border-border/25 rounded-lg">
        <Info className="w-3 h-3 text-muted-foreground/40 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-muted-foreground/50 leading-relaxed">
          <span className="font-semibold text-muted-foreground/60">Ageing model:</span>{" "}
          Binder oxidation (Arrhenius, open literature).{" "}
          Full material-specific model requires DSC, DMA, and mandrel peel test.
          Validate against isothermal storage trials per NATO STANAG 4527 / AOP-48.
        </div>
      </div>

      {/* Accelerated Ageing Test Planner — composite branch */}
      <AgeingTestPlannerUI
        ea={COMP_EA}
        lnA={COMP_LN_A}
        stabLabel="HTPB binder oxidation (Dunn & Wilson 1994)"
        storageKey="planner_composite"
        showDepletion={false}
        warningNote={
          "Acceleration factors based on binder oxidation Eₐ ≈ 75 kJ mol⁻¹ (crosslinking phase). " +
          "Long-term chain scission uses a separate temperature-independent rate — " +
          "test results should be paired with mechanical property measurement (DMA / mandrel peel)."
        }
      />

      {/* Technical note */}
      {ageing.composite_note && (
        <div className="text-[10.5px] text-muted-foreground/40 leading-relaxed px-1">
          {ageing.composite_note}
        </div>
      )}

      {/* References */}
      {(ageing.composite_references ?? []).length > 0 && (
        <div className="border-t border-border/20 pt-2 space-y-0.5">
          <div className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground/30 mb-1">References</div>
          {(ageing.composite_references ?? []).map((r, i) => (
            <div key={i} className="text-[13px] text-muted-foreground/40 leading-snug">[{i + 1}] {r}</div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── JWL Low-Coverage Warning Banner ──────────────────────────────────────────

const JWL_LOW_COV_DISMISSED_KEY = "jwl_lowCoverageDismissed";

function JWLLowCoverageWarning({ coveragePct, formulationKey, threshold }: { coveragePct: string; formulationKey: string; threshold: number }) {
  const storageKey = `${JWL_LOW_COV_DISMISSED_KEY}_${formulationKey}`;
  const [dismissed, setDismissed] = useState(
    () => sessionStorage.getItem(storageKey) === "1"
  );

  useEffect(() => {
    setDismissed(sessionStorage.getItem(storageKey) === "1");
  }, [storageKey]);

  const dismiss = useCallback(() => {
    sessionStorage.setItem(storageKey, "1");
    setDismissed(true);
  }, [storageKey]);

  if (dismissed) return null;

  return (
    <div className="flex items-start gap-2.5 px-3 py-2.5 bg-red-500/10 border border-red-500/30 rounded-lg">
      <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold text-red-700 dark:text-red-400 leading-snug">
          Low JWL coverage ({coveragePct}%) — hydrocode results may be unreliable
        </p>
        <p className="text-[12px] text-red-600/80 dark:text-red-400/70 leading-snug mt-0.5">
          Less than {threshold}% of the blend's HE mass has published JWL data. The fitted EOS is poorly
          constrained. Do not use these parameters in production hydrocodes without experimental
          Hugoniot validation.
        </p>
      </div>
      <button
        onClick={dismiss}
        title="Dismiss warning for this session"
        className="flex-shrink-0 text-red-600/60 dark:text-red-400/50 hover:text-red-700 dark:hover:text-red-300 transition-colors"
        aria-label="Dismiss low-coverage warning"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

// ── AP Deflagration Advisory ──────────────────────────────────────────────────

const JWL_AP_DEFLAGRATION_DISMISSED_KEY = "jwl_apDeflagrationDismissed";

function JWLAPDeflagrationWarning({ formulationKey }: { formulationKey: string }) {
  const storageKey = `${JWL_AP_DEFLAGRATION_DISMISSED_KEY}_${formulationKey}`;
  const [dismissed, setDismissed] = useState(
    () => sessionStorage.getItem(storageKey) === "1"
  );

  useEffect(() => {
    setDismissed(sessionStorage.getItem(storageKey) === "1");
  }, [storageKey]);

  const dismiss = useCallback(() => {
    sessionStorage.setItem(storageKey, "1");
    setDismissed(true);
  }, [storageKey]);

  if (dismissed) return null;

  return (
    <div id="jwl-ap-advisory" className="flex items-start gap-2.5 px-3 py-2.5 bg-amber-500/10 border border-amber-500/30 rounded-lg">
      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold text-amber-700 dark:text-amber-400 leading-snug">
          AP modelled as detonating charge — worst-case hydrocode analysis only
        </p>
        <p className="text-[12px] text-amber-600/80 dark:text-amber-400/70 leading-snug mt-0.5">
          Ammonium perchlorate normally deflagrates in composite propellants under motor
          operating conditions. This JWL EOS is valid only for shock-initiation / detonation
          scenarios. Do not use these parameters to model normal rocket motor combustion.
        </p>
      </div>
      <button
        onClick={dismiss}
        title="Dismiss advisory for this session"
        className="flex-shrink-0 text-amber-600/60 dark:text-amber-400/50 hover:text-amber-700 dark:hover:text-amber-300 transition-colors"
        aria-label="Dismiss AP deflagration advisory"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

// ── JWL card preview themes ───────────────────────────────────────────────────

type PreviewTheme = "default" | "monochrome" | "high-contrast";

const JWL_PREVIEW_THEME_LS_KEY = "jwl_preview_theme";

const PREVIEW_THEME_LABELS: Record<PreviewTheme, string> = {
  "default":       "Default",
  "monochrome":    "Mono",
  "high-contrast": "HiCon",
};

interface ThemeTokenClasses {
  comment:       string;
  keyword:       string;
  structural:    string;
  string:        string;
  number:        string;
  ident:         string;
  /** Background + text classes for a field-overflow chunk in the LS-DYNA validator. */
  overflow:      string;
  /** Text classes for the "field overflow" inline label. */
  overflowLabel: string;
}

const PREVIEW_THEMES: Record<PreviewTheme, ThemeTokenClasses> = {
  "default": {
    comment:       "text-muted-foreground/35 italic",
    keyword:       "text-sky-400/85 font-semibold",
    structural:    "text-sky-400/75",
    string:        "text-emerald-400/75",
    number:        "text-amber-400/85",
    ident:         "text-foreground/85",
    overflow:      "bg-rose-500/25 text-rose-400 rounded-sm",
    overflowLabel: "text-rose-500",
  },
  "monochrome": {
    comment:       "text-foreground/25 italic",
    keyword:       "text-foreground/95 font-semibold",
    structural:    "text-foreground/80",
    string:        "text-foreground/70",
    number:        "text-foreground/90",
    ident:         "text-foreground/85",
    overflow:      "underline decoration-wavy decoration-foreground/70 text-foreground/90",
    overflowLabel: "text-foreground/60",
  },
  "high-contrast": {
    comment:       "text-slate-500 dark:text-slate-400 italic",
    keyword:       "text-cyan-700 dark:text-cyan-300 font-bold",
    structural:    "text-cyan-800 dark:text-cyan-400 font-semibold",
    string:        "text-green-700 dark:text-lime-300",
    number:        "text-orange-700 dark:text-yellow-300 font-semibold",
    ident:         "text-slate-900 dark:text-white",
    overflow:      "bg-red-700/30 text-red-700 dark:text-red-300 font-bold rounded-sm",
    overflowLabel: "text-red-700 dark:text-red-300 font-bold",
  },
};

const THEME_CYCLE: PreviewTheme[] = ["default", "monochrome", "high-contrast"];

// ── JWL card preview background ───────────────────────────────────────────────

type PreviewBg = "dark" | "light";

const JWL_PREVIEW_BG_LS_KEY   = "jwl_preview_bg";
const JWL_PREVIEW_SHOW_LS_KEY  = "jwl_showPreview";
const JWL_PREVIEW_MODE_LS_KEY  = "jwl_previewMode";

const PREFS_DEBOUNCE_MS = 800;

/** Container class applied to the <pre> block for each background mode. */
const PREVIEW_BG_CONTAINER: Record<PreviewBg, string> = {
  dark:  "bg-muted/5",
  light: "bg-white text-gray-900",
};

/**
 * Token-colour overrides used when the preview background is light (white).
 * The dark-bg token colours rely on muted/translucent shades that are invisible
 * on white, so we swap in solid, WCAG-AA-compliant equivalents here.
 */
const LIGHT_BG_TOKENS: Record<PreviewTheme, ThemeTokenClasses> = {
  "default": {
    comment:       "text-gray-400 italic",
    keyword:       "text-sky-700 font-semibold",
    structural:    "text-sky-800",
    string:        "text-emerald-700",
    number:        "text-amber-700 font-semibold",
    ident:         "text-gray-900",
    overflow:      "bg-rose-100 text-rose-700 rounded-sm",
    overflowLabel: "text-rose-600",
  },
  "monochrome": {
    comment:       "text-gray-400 italic",
    keyword:       "text-gray-900 font-semibold",
    structural:    "text-gray-700",
    string:        "text-gray-600",
    number:        "text-gray-800",
    ident:         "text-gray-900",
    overflow:      "underline decoration-wavy decoration-gray-600 text-gray-800",
    overflowLabel: "text-gray-500",
  },
  "high-contrast": {
    comment:       "text-slate-500 italic",
    keyword:       "text-cyan-700 font-bold",
    structural:    "text-cyan-800 font-semibold",
    string:        "text-green-700",
    number:        "text-orange-700 font-semibold",
    ident:         "text-slate-900",
    overflow:      "bg-red-100 text-red-700 font-bold rounded-sm",
    overflowLabel: "text-red-700 font-bold",
  },
};

// ── JWL Hydrocode Export Buttons ─────────────────────────────────────────────

function JWLExportButtons({
  jwl,
  detVelKmS,
  detPressureGPa,
  lowCoverage,
  formulationName,
  containsAP,
}: {
  jwl: JWLResult;
  detVelKmS: number;
  detPressureGPa: number;
  lowCoverage?: boolean;
  formulationName?: string;
  containsAP?: boolean;
}) {
  const nameSlug = formulationName
    ? formulationName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30)
    : "blend";
  const apSuffix = containsAP ? "_ap-det" : "";
  const [copiedAutodyn, setCopiedAutodyn] = useState(false);
  const [copiedLsDyna, setCopiedLsDyna] = useState(false);
  const [zipOpen, setZipOpen] = useState(false);
  const zipCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);
  const previewRef = useRef<HTMLPreElement>(null);
  const doCopyAsImage = useCallback(async () => {
    if (!previewRef.current) return;
    try {
      const canvas = await html2canvas(previewRef.current, { scale: 2, useCORS: true, logging: false });
      canvas.toBlob(blob => {
        if (!blob) { toast.error("Could not render image"); return; }
        navigator.clipboard.write([new ClipboardItem({ "image/png": blob })])
          .then(() => {
            setCopiedImg(true);
            toast.success("Preview image copied to clipboard");
            setTimeout(() => setCopiedImg(false), 1600);
          })
          .catch(() => toast.error("Clipboard write failed — browser may require a secure context"));
      }, "image/png");
    } catch {
      toast.error("Image capture failed");
    }
  }, []);
  const openZip  = () => { if (zipCloseTimer.current) { clearTimeout(zipCloseTimer.current); zipCloseTimer.current = null; } setZipOpen(true); };
  const closeZip = () => { zipCloseTimer.current = setTimeout(() => setZipOpen(false), 120); };
  const [showPreview, setShowPreview] = useState(() => localStorage.getItem(JWL_PREVIEW_SHOW_LS_KEY) === "true");
  useEffect(() => { localStorage.setItem(JWL_PREVIEW_SHOW_LS_KEY, String(showPreview)); }, [showPreview]);
  const [previewMode, setPreviewMode] = useState<"autodyn" | "lsdyna">(
    () => (localStorage.getItem(JWL_PREVIEW_MODE_LS_KEY) as "autodyn" | "lsdyna") ?? "autodyn"
  );
  useEffect(() => { localStorage.setItem(JWL_PREVIEW_MODE_LS_KEY, previewMode); }, [previewMode]);
  const [previewTheme, setPreviewTheme] = useState<PreviewTheme>(() => {
    const stored = localStorage.getItem(JWL_PREVIEW_THEME_LS_KEY);
    return (THEME_CYCLE as readonly string[]).includes(stored ?? "") ? (stored as PreviewTheme) : "default";
  });
  useEffect(() => { localStorage.setItem(JWL_PREVIEW_THEME_LS_KEY, previewTheme); }, [previewTheme]);
  const cycleTheme = useCallback(() => {
    setPreviewTheme(t => THEME_CYCLE[(THEME_CYCLE.indexOf(t) + 1) % THEME_CYCLE.length]);
  }, []);
  const [previewBg, setPreviewBg] = useState<PreviewBg>(() => {
    const stored = localStorage.getItem(JWL_PREVIEW_BG_LS_KEY);
    return stored === "light" ? "light" : "dark";
  });
  useEffect(() => { localStorage.setItem(JWL_PREVIEW_BG_LS_KEY, previewBg); }, [previewBg]);
  const toggleBg = useCallback(() => {
    setPreviewBg(b => b === "dark" ? "light" : "dark");
  }, []);

  // ── LS-DYNA overflow fixes ────────────────────────────────────────────────
  // Maps "lineIdx:fieldIdx" → sci-notation replacement string chosen by user.
  const [lsDynaOverrides, setLsDynaOverrides] = useState<Record<string, string>>({});

  // Clear all overrides whenever the underlying JWL source values change so
  // stale sci-notation strings cannot survive to corrupt a freshly-computed card.
  useEffect(() => {
    setLsDynaOverrides({});
  }, [jwl, detVelKmS, detPressureGPa, formulationName]);

  const fixField = useCallback((lineIdx: number, fieldIdx: number, sciNotation: string) => {
    setLsDynaOverrides(prev => ({ ...prev, [`${lineIdx}:${fieldIdx}`]: sciNotation }));
  }, []);
  const resetOverrides = useCallback(() => setLsDynaOverrides({}), []);

  // ── Server-side preference sync ──────────────────────────────────────────────
  // prefsFetchDone gates the write effect so localStorage-initialised defaults
  // cannot race against an in-flight GET and overwrite existing server prefs.
  const prefsFetchDone = useRef(false);

  // On mount: fetch saved preferences from the server and apply them.
  // Server wins over localStorage — covers the case where the user cleared
  // browser storage.  The server identifies the session via an httpOnly cookie
  // it issues on first contact; no user-supplied identity appears in the URL.
  useEffect(() => {
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    fetch(`${base}/api/prefs`, { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then((prefs: { previewTheme?: string; previewMode?: string; previewBg?: string } | null) => {
        if (prefs) {
          if ((THEME_CYCLE as readonly string[]).includes(prefs.previewTheme ?? "")) {
            setPreviewTheme(prefs.previewTheme as PreviewTheme);
          }
          if (prefs.previewMode === "autodyn" || prefs.previewMode === "lsdyna") {
            setPreviewMode(prefs.previewMode);
          }
          if (prefs.previewBg === "dark" || prefs.previewBg === "light") {
            setPreviewBg(prefs.previewBg);
          }
        }
      })
      .catch(() => {})
      .finally(() => { prefsFetchDone.current = true; });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // On change: debounce-write the three preference values to the server.
  // The gate ensures we never issue a PUT before the initial GET has settled,
  // so we can never accidentally overwrite server preferences with stale
  // localStorage defaults.
  useEffect(() => {
    if (!prefsFetchDone.current) return;
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    const timer = setTimeout(() => {
      fetch(`${base}/api/prefs`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ previewTheme, previewMode, previewBg }),
      }).catch(() => {});
    }, PREFS_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [previewTheme, previewMode, previewBg]);

  const autodynCard = useMemo(() => {
    const pad = (label: string, val: string, comment?: string) => {
      const line = `    ${label.padEnd(20)}${val}`;
      return comment ? `${line.padEnd(42)}! ${comment}` : line;
    };
    const jwlSourceLabel = (src?: string) => {
      if (src === "database") return "[DB]";
      if (src === "user") return "[User — not validated]";
      if (src === "no_data") return "[no JWL data]";
      if (src === "not_applicable") return "[not applicable]";
      return "";
    };
    const ingredientLines: string[] =
      jwl.ingredient_coverage && jwl.ingredient_coverage.length > 0
        ? jwl.ingredient_coverage.map(
            (ing) =>
              `! Component: ${ing.name}  ${(ing.mass_fraction * 100).toFixed(1)} wt%  ${jwlSourceLabel(ing.source)}`.trimEnd(),
          )
        : [];
    return [
      "! JWL EOS — Detonex",
      formulationName
        ? `! Blend: ${formulationName}`
        : `! Units: GPa / g·cm⁻³   Blend: mass-fraction weighted`,
      "! Ref: Lee, Hornig & Kury (1968) LLNL UCRL-50422",
      "! WARNING: Validate against experimental Hugoniot data before production use.",
      "!",
      ...ingredientLines,
      ...(ingredientLines.length > 0 ? ["!"] : []),
      `MATERIAL "${formulationName ? formulationName : "BLEND"}"`,
      "  EOS JWL",
      pad("PARAMETER_A",     jwl.A.toFixed(4),     "GPa"),
      pad("PARAMETER_B",     jwl.B.toFixed(4),     "GPa"),
      pad("PARAMETER_R1",    jwl.R1.toFixed(4)),
      pad("PARAMETER_R2",    jwl.R2.toFixed(4)),
      pad("PARAMETER_OMEGA", jwl.omega.toFixed(4)),
      pad("E0",              jwl.E0.toFixed(4),     "GJ/m3 (= GPa in this unit system)"),
      pad("REFERENCE_DENSITY", jwl.rho0.toFixed(4), "g/cm3"),
      "  END EOS",
      "END MATERIAL",
    ].join("\n");
  }, [jwl, formulationName]);

  // Per-field metadata for LS-DYNA overflow tooltips.
  // Maps lineIndex (within the card) → array of field info indexed by field position.
  type LsDynaFieldMeta = {
    label: string;
    raw: string;
    len: number;
    overflows: boolean;
    sciNotation?: string;
  };

  const { lsDynaCard, lsDynaFieldMeta } = useMemo(() => {
    const FIELD_W = 10;
    const meta: Map<number, LsDynaFieldMeta[]> = new Map();

    // Like the old f() but also records metadata at (lineIdx, fieldIdx).
    // If the user has applied a sci-notation fix for this field, the override
    // value is used instead of the default toFixed(6) rendering.
    const f = (
      v: number | string,
      lineIdx: number,
      fieldIdx: number,
      label: string,
      w = FIELD_W,
    ): string => {
      const overrideKey = `${lineIdx}:${fieldIdx}`;
      const overrideVal = lsDynaOverrides[overrideKey];
      const raw = overrideVal ?? String(typeof v === "number" ? v.toFixed(6) : v);
      const len = raw.length;
      const overflows = len > w;
      // Only offer a sci-notation fix when the field is not already overridden
      // and the original numeric value actually overflows the column.
      const sciNotation =
        !overrideVal && typeof v === "number" && overflows ? v.toExponential(3) : undefined;
      if (!meta.has(lineIdx)) meta.set(lineIdx, []);
      meta.get(lineIdx)![fieldIdx] = { label, raw, len, overflows, sciNotation };
      return raw.padStart(w);
    };

    // D in mm/µs = km/s
    const D_mm_us = detVelKmS;

    const jwlSourceLabel = (src?: string) => {
      if (src === "database") return "[DB]";
      if (src === "user") return "[User — not validated]";
      if (src === "no_data") return "[no JWL data]";
      if (src === "not_applicable") return "[not applicable]";
      return "";
    };

    const lines: string[] = [];
    lines.push("$ JWL EOS — Detonex");
    lines.push(
      formulationName
        ? `$ Blend: ${formulationName}`
        : `$ Units: GPa / g·cm-3 / mm·us   Blend: mass-fraction weighted`,
    );
    lines.push("$ Ref: Lee, Hornig & Kury (1968) LLNL UCRL-50422");
    lines.push(
      "$ WARNING: Validate against experimental Hugoniot data before production use.",
    );
    lines.push("$");
    if (jwl.ingredient_coverage && jwl.ingredient_coverage.length > 0) {
      for (const ing of jwl.ingredient_coverage) {
        lines.push(
          `$ Component: ${ing.name}  ${(ing.mass_fraction * 100).toFixed(1)} wt%  ${jwlSourceLabel(ing.source)}`.trimEnd(),
        );
      }
      lines.push("$");
    }
    lines.push("*MAT_HIGH_EXPLOSIVE_BURN");
    lines.push(
      "$#   mid       rho         d       pcj      beta         k         g      sigy",
    );

    const matIdx = lines.length;
    const matLabels = ["mid", "rho", "d", "pcj", "beta", "k", "g", "sigy"];
    lines.push(
      `${f(1, matIdx, 0, matLabels[0])}${f(jwl.rho0, matIdx, 1, matLabels[1])}${f(D_mm_us, matIdx, 2, matLabels[2])}${f(detPressureGPa, matIdx, 3, matLabels[3])}${f(0, matIdx, 4, matLabels[4])}${f(0, matIdx, 5, matLabels[5])}${f(0, matIdx, 6, matLabels[6])}${f(0, matIdx, 7, matLabels[7])}`,
    );

    lines.push("$");
    lines.push("*EOS_JWL");
    lines.push(
      "$#  eosid         a         b        r1        r2      omeg        e0        v0",
    );

    const eosIdx = lines.length;
    const eosLabels = ["eosid", "a", "b", "r1", "r2", "omeg", "e0", "v0"];
    lines.push(
      `${f(1, eosIdx, 0, eosLabels[0])}${f(jwl.A, eosIdx, 1, eosLabels[1])}${f(jwl.B, eosIdx, 2, eosLabels[2])}${f(jwl.R1, eosIdx, 3, eosLabels[3])}${f(jwl.R2, eosIdx, 4, eosLabels[4])}${f(jwl.omega, eosIdx, 5, eosLabels[5])}${f(jwl.E0, eosIdx, 6, eosLabels[6])}${f(1.0, eosIdx, 7, eosLabels[7])}`,
    );

    lines.push("$");

    return { lsDynaCard: lines.join("\n"), lsDynaFieldMeta: meta };
  }, [jwl, detVelKmS, detPressureGPa, formulationName, lsDynaOverrides]);

  // Fix all currently-overflowing fields in one click by applying their sci-notation values.
  const fixAllFields = useCallback(() => {
    setLsDynaOverrides(prev => {
      const next = { ...prev };
      lsDynaFieldMeta.forEach((fields, lineIdx) => {
        fields.forEach((fieldInfo, fieldIdx) => {
          if (fieldInfo.overflows && fieldInfo.sciNotation) {
            next[`${lineIdx}:${fieldIdx}`] = fieldInfo.sciNotation;
          }
        });
      });
      return next;
    });
  }, [lsDynaFieldMeta]);

  const doCopy = useCallback((text: string, label: string, setDone: (v: boolean) => void) => {
    if (!navigator.clipboard) { toast.error("Clipboard not available"); return; }
    navigator.clipboard.writeText(text)
      .then(() => {
        setDone(true);
        toast.success(`${label} card copied to clipboard`);
        setTimeout(() => setDone(false), 1600);
      })
      .catch(() => toast.error("Failed to copy to clipboard"));
  }, []);

  const doDownload = useCallback((text: string, filename: string) => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Saved ${filename}`);
  }, []);

  const zipAutodynName = `jwl_${nameSlug}${apSuffix}_autodyn.txt`;
  const zipLsDynaName  = `jwl_${nameSlug}${apSuffix}_lsdyna.txt`;

  const doDownloadZip = useCallback(async () => {
    const blendLine = formulationName ? `Blend:   ${formulationName}` : "Blend:   (mass-fraction weighted)";
    const apLine = apSuffix
      ? "WARNING: This blend contains ammonium perchlorate (AP) modelled as a\n" +
        "         detonating charge. CJ figures are Kamlet-Jacobs upper-bound\n" +
        "         estimates for accidental initiation / sympathetic detonation\n" +
        "         hazard assessment. AP normally deflagrates in composite\n" +
        "         propellants under motor operating conditions.\n"
      : "";
    const compositionLines: string[] = [];
    if (jwl.ingredient_coverage && jwl.ingredient_coverage.length > 0) {
      compositionLines.push("Composition");
      compositionLines.push("─".repeat(32));
      compositionLines.push("  Ingredient                    Role                      Mass Fraction");
      for (const ing of jwl.ingredient_coverage) {
        const namePad  = ing.name.padEnd(30, " ");
        const rolePad  = (ing.role ?? "—").padEnd(26, " ");
        const fracStr  = ing.mass_fraction.toFixed(4);
        compositionLines.push(`  ${namePad}${rolePad}${fracStr}`);
      }
      compositionLines.push("");
    }

    const readmeTxt = [
      "JWL EOS Cards — Detonex",
      "=".repeat(48),
      "",
      "Files in this archive",
      "─".repeat(32),
      "  jwl_autodyn.txt  — AUTODYN MATERIAL / EOS JWL block",
      "  jwl_lsdyna.txt   — LS-DYNA *MAT_HIGH_EXPLOSIVE_BURN +",
      "                     *EOS_JWL fixed-format card (10 chars/field)",
      "",
      "Units",
      "─".repeat(32),
      "  Pressure  : GPa",
      "  Density   : g·cm⁻³",
      "  Velocity  : km/s  (LS-DYNA: mm/µs, numerically equal)",
      "  Energy    : GJ/m³ (= GPa in this unit system)",
      "",
      "Parameters",
      "─".repeat(32),
      "  A, B      — pressure coefficients (GPa)",
      "  R1, R2, ω — dimensionless Grüneisen parameters",
      "  E0        — specific internal energy at detonation (GJ/m³)",
      "  ρ₀        — reference/TMD density (g·cm⁻³)",
      "  D         — Chapman-Jouguet detonation velocity (km/s)",
      "  P_CJ      — Chapman-Jouguet pressure (GPa)",
      "",
      blendLine,
      "",
      ...compositionLines,
      "Reference",
      "─".repeat(32),
      "  Lee E.L., Hornig H.C. & Kury J.W. (1968). Adiabatic Expansion of",
      "  High Explosive Detonation Products. UCRL-50422. LLNL.",
      "  Dobratz B.M. & Crawford P.C. (1985). LLNL Explosives Handbook.",
      "  UCRL-52997. Lawrence Livermore National Laboratory.",
      "",
      "Validation Warning",
      "─".repeat(32),
      "  Parameters are mass-fraction-weighted blend estimates. Always",
      "  validate against experimental Hugoniot / cylinder-test data",
      "  before using in production hydrocode simulations.",
      "",
      ...(apLine ? [apLine] : []),
      `Generated by Detonex — ${new Date().toISOString().slice(0, 10)}`,
    ].join("\n");

    const zip = new JSZip();
    zip.file(zipAutodynName, autodynCard);
    zip.file(zipLsDynaName,  lsDynaCard);
    zip.file("README.txt", readmeTxt);
    const blob = await zip.generateAsync({ type: "blob" });
    const zipName = formulationName ? `jwl_${nameSlug}${apSuffix}_cards.zip` : `jwl_cards${apSuffix}.zip`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = zipName;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Saved ${zipName}`);
  }, [autodynCard, lsDynaCard, nameSlug, formulationName, apSuffix, zipAutodynName, zipLsDynaName]);

  const activeCard = previewMode === "autodyn" ? autodynCard : lsDynaCard;

  // Syntax-highlighted version of the active card for the preview pane.
  // Copy / download still use `activeCard` (plain text) — highlighting is display-only.
  const highlightedCard = useMemo(() => {
    const tc = previewBg === "light" ? LIGHT_BG_TOKENS[previewTheme] : PREVIEW_THEMES[previewTheme];
    const isLsDyna = previewMode === "lsdyna";

    const tokenizeLine = (line: string, lineIdx: number): React.ReactNode => {
      const trimmed = line.trimStart();

      // Full-line comment (! for AUTODYN, $ for LS-DYNA)
      if (trimmed.startsWith("!") || trimmed.startsWith("$")) {
        return <span className={tc.comment}>{line}</span>;
      }

      // LS-DYNA keyword directives (*EOS_JWL, *MAT_HIGH_EXPLOSIVE_BURN, …)
      if (trimmed.startsWith("*")) {
        return <span className={tc.keyword}>{line}</span>;
      }

      // LS-DYNA fixed-width data rows: validate each 10-char field for overflow.
      // LS-DYNA uses right-justified 10-char fields; a properly formatted field always
      // starts with at least one leading space.  If a field has no leading space, the
      // preceding field overflowed its column and displaced the boundary.
      if (isLsDyna && line.length > 0) {
        const FIELD_W = 10;
        const parts: React.ReactNode[] = [];
        let hasOverflow = false;
        // True when at least one overflowing field on this row cannot be
        // auto-fixed via scientific notation (sci-notation string also > 10 chars).
        let hasUnfixableOverflow = false;

        // Pre-computed metadata for this line (populated during card generation).
        const lineMeta = lsDynaFieldMeta.get(lineIdx);

        for (let i = 0; i * FIELD_W < line.length; i++) {
          const start = i * FIELD_W;
          const chunk = line.substring(start, start + FIELD_W);
          const fieldInfo = lineMeta?.[i];

          // Flag if the pre-computed metadata says this field's value is too long,
          // OR if the rendered chunk has no leading space (displaced by an earlier overflow).
          const overflowsFromMeta = fieldInfo?.overflows ?? false;
          const overflowsFromChunk = chunk.length === FIELD_W && !chunk.startsWith(" ");
          const overflows = overflowsFromMeta || overflowsFromChunk;

          if (overflows) {
            hasOverflow = true;

            // Determine whether this field's sci-notation alternative also
            // exceeds the 10-char limit (truly unfixable without unit change).
            const sciAlsoOverflows =
              overflowsFromMeta &&
              fieldInfo?.sciNotation !== undefined &&
              fieldInfo.sciNotation.length > FIELD_W;
            if (sciAlsoOverflows) hasUnfixableOverflow = true;

            // Build a specific tooltip: explain the exact value that doesn't fit.
            let tooltipText: string;
            if (overflowsFromMeta && fieldInfo) {
              const sciHint = sciAlsoOverflows
                ? ` — scientific notation (${fieldInfo.sciNotation}) also exceeds 10 chars; change units before export`
                : fieldInfo.sciNotation
                ? ` — try scientific notation: ${fieldInfo.sciNotation}`
                : "";
              tooltipText =
                `"${fieldInfo.label}" = ${fieldInfo.raw} (${fieldInfo.len} chars); ` +
                `LS-DYNA allows 10 chars per field${sciHint}`;
            } else {
              // Chunk is displaced by an overflow from an earlier field on this line.
              tooltipText =
                "field boundary displaced — an earlier field on this row exceeds 10 chars";
            }

            const hasFix = overflowsFromMeta && !!fieldInfo?.sciNotation;
            const capturedLineIdx = lineIdx;
            const capturedFieldIdx = i;
            const capturedSci = fieldInfo?.sciNotation ?? "";

            parts.push(
              <span key={i} className="inline-flex items-baseline gap-0.5">
                <span className={tc.overflow} title={tooltipText}>{chunk}</span>
                {hasFix && (
                  <button
                    onClick={() => fixField(capturedLineIdx, capturedFieldIdx, capturedSci)}
                    title={`Rewrite as ${capturedSci} (scientific notation — fits in 10 chars)`}
                    className="inline-flex items-center gap-px px-1 py-px text-[9.5px] font-bold rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/30 transition-colors leading-none select-none cursor-pointer border border-rose-400/30 hover:border-rose-400/60"
                  >
                    Fix&nbsp;→
                  </button>
                )}
              </span>
            );
          } else {
            parts.push(
              <span key={i} className={tc.number}>{chunk}</span>
            );
          }
        }

        return (
          <>
            {parts}
            {hasOverflow && (
              <span
                className={
                  hasUnfixableOverflow
                    ? "ml-1.5 text-[11px] font-semibold uppercase tracking-wide select-none text-amber-500 dark:text-amber-400"
                    : `ml-1.5 text-[11px] font-semibold uppercase tracking-wide select-none ${tc.overflowLabel}`
                }
                title={
                  hasUnfixableOverflow
                    ? "scientific notation still exceeds 10 chars — change units before export"
                    : undefined
                }
              >
                {hasUnfixableOverflow ? "cannot auto-fix" : "field overflow"}
              </span>
            )}
          </>
        );
      }

      // AUTODYN structural keywords (MATERIAL / EOS / END EOS / END MATERIAL)
      if (/^\s*(MATERIAL\b|EOS\b|END\b)/.test(line)) {
        return <span className={tc.structural}>{line}</span>;
      }

      // Generic lines: tokenise into identifiers / numbers / quoted strings / inline comments
      const parts: React.ReactNode[] = [];
      // Token types in priority order:
      //   inline comment  → !.*
      //   quoted string   → "…"
      //   number          → optional-sign digits with optional decimal/exponent
      //   ALLCAPS ident   → [A-Z_][A-Z_0-9]+ (PARAMETER_A, JWL, …)
      const RE = /(!.*)|(\"(?:[^\"\\]|\\.)*\")|(-?\d+\.?\d*(?:[eE][+-]?\d+)?)|([A-Z_][A-Z_0-9]+)/g;
      // AUTODYN keyword=value lines: numeric values longer than this are likely
      // to be truncated or misread by the solver.  The pad() builder in
      // autodynCard allocates 18 chars for the value column; 20 is the
      // practical AUTODYN parser limit for a single value token.
      const AUTODYN_MAX_VALUE_LEN = 20;
      let last = 0;
      let m: RegExpExecArray | null;
      let k = 0;
      while ((m = RE.exec(line)) !== null) {
        if (m.index > last) {
          parts.push(<span key={k++}>{line.slice(last, m.index)}</span>);
        }
        if (m[1] !== undefined) {
          // inline comment (! …)
          parts.push(<span key={k++} className={tc.comment}>{m[1]}</span>);
        } else if (m[2] !== undefined) {
          // quoted string
          parts.push(<span key={k++} className={tc.string}>{m[2]}</span>);
        } else if (m[3] !== undefined) {
          // number — flag if it exceeds AUTODYN's practical value-field width
          const numTok = m[3];
          if (!isLsDyna && numTok.length > AUTODYN_MAX_VALUE_LEN) {
            parts.push(
              <span
                key={k++}
                className={tc.overflow}
                title={`Value is ${numTok.length} chars — exceeds the AUTODYN ${AUTODYN_MAX_VALUE_LEN}-char value limit`}
              >
                {numTok}
              </span>
            );
            parts.push(
              <span key={k++ + "_lbl"} className={`ml-1 text-[11px] font-semibold uppercase tracking-wide select-none ${tc.overflowLabel}`}>
                value too long
              </span>
            );
          } else {
            parts.push(<span key={k++} className={tc.number}>{numTok}</span>);
          }
        } else if (m[4] !== undefined) {
          // ALLCAPS identifier / keyword
          parts.push(<span key={k++} className={tc.ident}>{m[4]}</span>);
        }
        last = m.index + m[0].length;
      }
      if (last < line.length) {
        parts.push(<span key={k++}>{line.slice(last)}</span>);
      }
      return <>{parts}</>;
    };

    return activeCard.split("\n").map((line, i) => (
      <span key={i} className="block leading-[1.6]">
        {tokenizeLine(line, i)}
        {/* keep a zero-width space on empty lines so block height is preserved */}
        {line === "" && <span>&#8203;</span>}
      </span>
    ));
  }, [activeCard, previewTheme, previewMode, previewBg, lsDynaFieldMeta, fixField]);

  // Count overflowing 10-char fields in the LS-DYNA card so the banner can
  // report the exact number. Reuses the same column-boundary logic as the
  // inline per-field highlighting above, but runs on lsDynaCard directly so
  // the count stays accurate regardless of which card is previewed.
  const lsDynaOverflowCount = useMemo(() => {
    if (!lsDynaCard) return 0;
    const FIELD_W = 10;
    let count = 0;
    for (const line of lsDynaCard.split("\n")) {
      const trimmed = line.trimStart();
      // Skip comment lines and keyword directives — they are not data rows
      if (trimmed.startsWith("$") || trimmed.startsWith("*") || trimmed.length === 0) continue;
      for (let i = 0; i * FIELD_W < line.length; i++) {
        const chunk = line.substring(i * FIELD_W, i * FIELD_W + FIELD_W);
        if (chunk.length === FIELD_W && !chunk.startsWith(" ")) count++;
      }
    }
    return count;
  }, [lsDynaCard]);

  // Count AUTODYN value tokens exceeding the 20-char field limit so the banner
  // can report the exact number. Uses the same numeric-token regex as the
  // inline per-token highlighting above (task-210) but runs on autodynCard
  // directly so the count stays accurate regardless of which card is previewed.
  const autodynOverflowCount = useMemo(() => {
    if (!autodynCard) return 0;
    const AUTODYN_MAX_VALUE_LEN = 20;
    const NUM_RE = /-?\d+\.?\d*(?:[eE][+-]?\d+)?/g;
    let count = 0;
    for (const line of autodynCard.split("\n")) {
      // Skip comment lines (! …) and blank lines
      const trimmed = line.trimStart();
      if (trimmed.startsWith("!") || trimmed.length === 0) continue;
      // Strip trailing inline comment before tokenising
      const codePart = trimmed.includes("!") ? trimmed.slice(0, trimmed.indexOf("!")) : trimmed;
      let m: RegExpExecArray | null;
      NUM_RE.lastIndex = 0;
      while ((m = NUM_RE.exec(codePart)) !== null) {
        if (m[0].length > AUTODYN_MAX_VALUE_LEN) count++;
      }
    }
    return count;
  }, [autodynCard]);

  const lsOverflow = lsDynaOverflowCount > 0;

  return (
    <div>
      {/* Button row: AUTODYN copy+download | LS-DYNA copy+download | Show/Hide card */}
      <div className={cn("flex items-center gap-1 flex-wrap", lowCoverage && "opacity-60")}>
        <button
          onClick={() => doCopy(autodynCard, "AUTODYN", setCopiedAutodyn)}
          title={lowCoverage ? "Copy AUTODYN JWL material card (low coverage — verify before use)" : "Copy AUTODYN JWL material card"}
          className={cn(
            "flex items-center gap-1 px-2 py-0.5 rounded border text-[12px] font-medium transition-colors",
            copiedAutodyn
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : lowCoverage
              ? "bg-muted/5 border-border/25 text-muted-foreground/40 hover:border-red-400/30 hover:text-red-600/60"
              : "bg-muted/10 border-border/40 text-muted-foreground/60 hover:border-sky-400/40 hover:text-sky-600/80",
          )}
        >
          {copiedAutodyn ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
          {copiedAutodyn ? "Copied!" : "AUTODYN"}
        </button>
        <button
          onClick={() => doDownload(autodynCard, `jwl_${nameSlug}${apSuffix}_autodyn.txt`)}
          title={lowCoverage ? `Download AUTODYN card as jwl_${nameSlug}${apSuffix}_autodyn.txt (low coverage — verify before use)` : `Download AUTODYN card as jwl_${nameSlug}${apSuffix}_autodyn.txt`}
          className={cn(
            "flex items-center gap-1 px-1.5 py-0.5 rounded border text-[12px] font-medium transition-colors",
            lowCoverage
              ? "bg-muted/5 border-border/25 text-muted-foreground/40 hover:border-red-400/30 hover:text-red-600/60"
              : "bg-muted/10 border-border/40 text-muted-foreground/60 hover:border-sky-400/40 hover:text-sky-600/80",
          )}
        >
          <Download className="w-2.5 h-2.5" />
        </button>
        <span title={lsOverflow ? "Fix field overflow before exporting" : undefined} className={lsOverflow ? "cursor-not-allowed" : undefined}>
          <button
            onClick={() => { if (!lsOverflow) doCopy(lsDynaCard, "LS-DYNA", setCopiedLsDyna); }}
            title={lsOverflow ? undefined : lowCoverage ? "Copy LS-DYNA *EOS_JWL block (low coverage — verify before use)" : "Copy LS-DYNA *EOS_JWL block"}
            className={cn(
              "flex items-center gap-1 px-2 py-0.5 rounded border text-[12px] font-medium transition-colors",
              lsOverflow
                ? "opacity-40 pointer-events-none bg-muted/5 border-border/25 text-muted-foreground/40"
                : copiedLsDyna
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                : lowCoverage
                ? "bg-muted/5 border-border/25 text-muted-foreground/40 hover:border-red-400/30 hover:text-red-600/60"
                : "bg-muted/10 border-border/40 text-muted-foreground/60 hover:border-sky-400/40 hover:text-sky-600/80",
            )}
          >
            {copiedLsDyna ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
            {copiedLsDyna ? "Copied!" : "LS-DYNA"}
          </button>
        </span>
        <span title={lsOverflow ? "Fix field overflow before exporting" : undefined} className={lsOverflow ? "cursor-not-allowed" : undefined}>
          <button
            onClick={() => { if (!lsOverflow) doDownload(lsDynaCard, `jwl_${nameSlug}${apSuffix}_lsdyna.txt`); }}
            title={lsOverflow ? undefined : lowCoverage ? `Download LS-DYNA card as jwl_${nameSlug}${apSuffix}_lsdyna.txt (low coverage — verify before use)` : `Download LS-DYNA card as jwl_${nameSlug}${apSuffix}_lsdyna.txt`}
            className={cn(
              "flex items-center gap-1 px-1.5 py-0.5 rounded border text-[12px] font-medium transition-colors",
              lsOverflow
                ? "opacity-40 pointer-events-none bg-muted/5 border-border/25 text-muted-foreground/40"
                : lowCoverage
                ? "bg-muted/5 border-border/25 text-muted-foreground/40 hover:border-red-400/30 hover:text-red-600/60"
                : "bg-muted/10 border-border/40 text-muted-foreground/60 hover:border-sky-400/40 hover:text-sky-600/80",
            )}
          >
            <Download className="w-2.5 h-2.5" />
          </button>
        </span>
        <div className="relative" onMouseEnter={lsOverflow ? undefined : openZip} onMouseLeave={lsOverflow ? undefined : closeZip}>
          <span title={lsOverflow ? "Fix field overflow before exporting — ZIP includes the LS-DYNA card" : undefined} className={lsOverflow ? "cursor-not-allowed" : undefined}>
          <button
            onClick={() => { if (!lsOverflow) doDownloadZip(); }}
            title={lsOverflow ? undefined : lowCoverage ? `Download both cards as jwl_${nameSlug}${apSuffix}_cards.zip (low coverage — verify before use)` : `Download both cards as jwl_${nameSlug}${apSuffix}_cards.zip`}
            className={cn(
              "flex items-center gap-1 px-2 py-0.5 rounded border text-[12px] font-medium transition-colors",
              lsOverflow
                ? "opacity-40 pointer-events-none bg-muted/5 border-border/25 text-muted-foreground/40"
                : lowCoverage
                ? "bg-muted/5 border-border/25 text-muted-foreground/40 hover:border-red-400/30 hover:text-red-600/60"
                : "bg-muted/10 border-border/40 text-muted-foreground/60 hover:border-violet-400/40 hover:text-violet-600/80",
            )}
          >
            <Download className="w-2.5 h-2.5" />
            .zip
          </button>
          </span>
          {/* State-managed popover — stays open while cursor is over button OR popover */}
          <div
            onMouseEnter={openZip}
            onMouseLeave={closeZip}
            className={cn(
              "absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 transition-opacity duration-150",
              zipOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
            )}
          >
            <div className="bg-popover border border-border/50 rounded-md shadow-lg px-2.5 py-2 text-[12px] whitespace-nowrap">
              <p className="font-semibold text-foreground/70 mb-1 leading-none">Contains 2 files:</p>
              <ul className="space-y-0.5">
                <li className="flex items-center gap-1.5 text-foreground/60">
                  <span className="inline-block w-1.5 h-1.5 rounded-sm bg-sky-400/70 flex-shrink-0" />
                  {zipAutodynName}
                </li>
                <li className="flex items-center gap-1.5 text-foreground/60">
                  <span className="inline-block w-1.5 h-1.5 rounded-sm bg-violet-400/70 flex-shrink-0" />
                  {zipLsDynaName}
                </li>
              </ul>
            </div>
            {/* Caret */}
            <div className="flex justify-center">
              <div className="w-2 h-1 overflow-hidden">
                <div className="w-2 h-2 bg-popover border-r border-b border-border/50 rotate-45 -translate-y-1/2 mx-auto" />
              </div>
            </div>
          </div>
        </div>
        <button
          onClick={() => setShowPreview(v => !v)}
          title={showPreview ? "Hide card preview" : "Show formatted card text"}
          className={cn(
            "flex items-center gap-1 px-2 py-0.5 rounded border text-[12px] font-medium transition-colors",
            showPreview
              ? "bg-muted/20 border-border/60 text-foreground/70"
              : "bg-muted/10 border-border/40 text-muted-foreground/50 hover:border-border/60 hover:text-foreground/60",
          )}
        >
          <BookOpen className="w-2.5 h-2.5" />
          {showPreview ? "Hide card" : "Show card"}
        </button>
      </div>

      {/* Collapsible card preview */}
      {showPreview && (
        <div className="mt-2 border border-border/30 rounded-lg overflow-hidden">
          {/* Format tab strip */}
          <div className="flex items-center border-b border-border/30 bg-muted/10">
            {(["autodyn", "lsdyna"] as const).map(mode => (
              <button
                key={mode}
                onClick={() => setPreviewMode(mode)}
                className={cn(
                  "px-3 py-1 text-[12px] font-semibold uppercase tracking-wide transition-colors border-r border-border/20 last:border-r-0",
                  previewMode === mode
                    ? "bg-muted/25 text-foreground/80"
                    : "text-muted-foreground/50 hover:text-foreground/60 hover:bg-muted/15",
                )}
              >
                {mode === "autodyn" ? "AUTODYN" : (
                  <span className="flex items-center gap-1">
                    LS-DYNA
                    {lsDynaOverflowCount > 0 && (
                      <span className={cn(
                        "inline-flex items-center justify-center min-w-[14px] px-0.5 py-px text-[10px] font-bold leading-none rounded",
                        PREVIEW_THEMES[previewTheme].overflowLabel,
                      )}>
                        {lsDynaOverflowCount}
                      </span>
                    )}
                  </span>
                )}
              </button>
            ))}
            <div className="ml-auto flex items-center gap-1.5 px-2">
              <button
                onClick={toggleBg}
                title={previewBg === "dark" ? "Background: Dark — click for Light" : "Background: Light — click for Dark"}
                className={cn(
                  "flex items-center gap-0.5 text-[11px] font-medium transition-colors px-1.5 py-0.5 rounded border",
                  previewBg === "dark"
                    ? "border-border/30 text-muted-foreground/50 hover:text-foreground/60"
                    : "border-amber-400/50 text-amber-600/80 hover:text-amber-500",
                )}
              >
                {previewBg === "dark"
                  ? <Moon className="w-2.5 h-2.5" />
                  : <Sun className="w-2.5 h-2.5" />}
              </button>
              <button
                onClick={cycleTheme}
                title={`Colour theme: ${PREVIEW_THEME_LABELS[previewTheme]} — click to cycle (Default → Mono → HiCon)`}
                className={cn(
                  "flex items-center gap-0.5 text-[11px] font-medium transition-colors px-1.5 py-0.5 rounded border",
                  previewTheme === "default"
                    ? "border-sky-500/30 text-sky-500/70 hover:text-sky-400"
                    : previewTheme === "monochrome"
                    ? "border-border/30 text-muted-foreground/50 hover:text-foreground/60"
                    : "border-cyan-400/40 text-cyan-400/80 hover:text-cyan-300",
                )}
              >
                {PREVIEW_THEME_LABELS[previewTheme]}
              </button>
              <span title={previewMode === "lsdyna" && lsOverflow ? "Fix field overflow before exporting" : undefined} className={previewMode === "lsdyna" && lsOverflow ? "cursor-not-allowed" : undefined}>
                <button
                  onClick={() => { if (!(previewMode === "lsdyna" && lsOverflow)) doDownload(activeCard, previewMode === "autodyn" ? `jwl_${nameSlug}${apSuffix}_autodyn.txt` : `jwl_${nameSlug}${apSuffix}_lsdyna.txt`); }}
                  title={previewMode === "lsdyna" && lsOverflow ? undefined : `Download card as jwl_${nameSlug}${apSuffix}_${previewMode === "autodyn" ? "autodyn" : "lsdyna"}.txt`}
                  className={cn(
                    "flex items-center gap-0.5 text-[11px] transition-colors",
                    previewMode === "lsdyna" && lsOverflow
                      ? "opacity-40 pointer-events-none text-muted-foreground/30"
                      : "text-muted-foreground/50 hover:text-foreground/60",
                  )}
                >
                  <Download className="w-2 h-2" />
                  save
                </button>
              </span>
              <span title={previewMode === "lsdyna" && lsOverflow ? "Fix field overflow before exporting" : undefined} className={previewMode === "lsdyna" && lsOverflow ? "cursor-not-allowed" : undefined}>
                <button
                  onClick={() => { if (!(previewMode === "lsdyna" && lsOverflow)) doCopy(activeCard, previewMode === "autodyn" ? "AUTODYN" : "LS-DYNA", previewMode === "autodyn" ? setCopiedAutodyn : setCopiedLsDyna); }}
                  className={cn(
                    "flex items-center gap-0.5 text-[11px] transition-colors",
                    previewMode === "lsdyna" && lsOverflow
                      ? "opacity-40 pointer-events-none text-muted-foreground/30"
                      : "text-muted-foreground/50 hover:text-foreground/60",
                  )}
                >
                  <Copy className="w-2 h-2" />
                  copy
                </button>
              </span>
              <button
                onClick={doCopyAsImage}
                title="Copy preview as PNG image — paste into Word, Google Docs, or any report"
                className={cn(
                  "flex items-center gap-0.5 text-[11px] transition-colors",
                  copiedImg
                    ? "text-emerald-500"
                    : "text-muted-foreground/50 hover:text-foreground/60",
                )}
              >
                {copiedImg ? <Check className="w-2 h-2" /> : <ImageIcon className="w-2 h-2" />}
                img
              </button>
            </div>
          </div>
          {/* LS-DYNA overflow banner — shown when ≥1 data field exceeds 10 chars */}
          {previewMode === "lsdyna" && lsDynaOverflowCount > 0 && (
            <div className="flex items-start gap-2 px-3 py-2 bg-rose-500/10 border-t border-rose-500/20">
              <span className="text-rose-500 text-[13px] leading-none mt-px flex-shrink-0">⚠</span>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] text-rose-600 dark:text-rose-400 leading-snug">
                  <span className="font-semibold">Field overflow:</span>{" "}
                  {lsDynaOverflowCount} field{lsDynaOverflowCount > 1 ? "s exceed" : " exceeds"} the 10-char
                  column width — the card will not parse correctly in LS-DYNA. Click{" "}
                  <span className="font-semibold">Fix →</span> on each highlighted field, or use{" "}
                  <span className="font-semibold">Fix all</span> below.
                </p>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <button
                    onClick={fixAllFields}
                    title="Rewrite all overflowing fields using scientific notation"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold bg-rose-500/15 border-rose-400/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25 hover:border-rose-400/60 transition-colors leading-none"
                  >
                    Fix all fields →
                  </button>
                  {Object.keys(lsDynaOverrides).length > 0 && (
                    <button
                      onClick={resetOverrides}
                      title="Undo all scientific-notation rewrites and restore original values"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium bg-muted/10 border-border/40 text-muted-foreground/60 hover:border-border/60 hover:text-foreground/70 transition-colors leading-none"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
          {/* Reset button shown even after all overflows are fixed (so user can undo) */}
          {previewMode === "lsdyna" && lsDynaOverflowCount === 0 && Object.keys(lsDynaOverrides).length > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/8 border-t border-emerald-500/20">
              <span className="text-emerald-500 text-[12px] leading-none flex-shrink-0">✓</span>
              <p className="text-[12px] text-emerald-600 dark:text-emerald-400 leading-snug flex-1">
                All fields fit — card is ready to copy or download.
              </p>
              <button
                onClick={resetOverrides}
                title="Undo all scientific-notation rewrites and restore original values"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium bg-muted/10 border-border/40 text-muted-foreground/60 hover:border-border/60 hover:text-foreground/70 transition-colors leading-none flex-shrink-0"
              >
                Reset
              </button>
            </div>
          )}
          {/* AUTODYN value-too-long banner — shown when ≥1 numeric token exceeds 20 chars */}
          {previewMode === "autodyn" && autodynOverflowCount > 0 && (
            <div className="flex items-start gap-2 px-3 py-2 bg-rose-500/10 border-t border-rose-500/20">
              <span className="text-rose-500 text-[13px] leading-none mt-px flex-shrink-0">⚠</span>
              <p className="text-[12px] text-rose-600 dark:text-rose-400 leading-snug">
                <span className="font-semibold">Value too long:</span>{" "}
                {autodynOverflowCount} value{autodynOverflowCount > 1 ? "s exceed" : " exceeds"} the 20-char
                AUTODYN field limit — the card may not parse correctly.
              </p>
            </div>
          )}
          {/* Code block — highlighted spans for display; copy/download use raw activeCard */}
          <pre ref={previewRef} className={cn("px-3 py-2.5 text-[12px] font-mono overflow-x-auto overflow-y-auto max-h-56 whitespace-pre select-all", PREVIEW_BG_CONTAINER[previewBg])}>
            {highlightedCard}
          </pre>
        </div>
      )}
    </div>
  );
}

const SHELF_LIFE_REGION_LS_KEY = "shelfLife_selectedRegion";
const SHELF_LIFE_TEMPS_LS_KEY = "shelfLife_customMonthlyTemps";
const PLANNER_TARGET_YEARS_LS_KEY = "shelfLife_plannerTargetYears";
const PLANNER_MAX_DAYS_LS_KEY = "shelfLife_plannerMaxDays";
const PLANNER_SELECTED_TEMPS_LS_KEY = "shelfLife_plannerSelectedTemps";
const PLANNER_DOC_REF_LS_KEY = "shelfLife_plannerDocRef";

const STANAG_TEST_TEMPS: { temp: number; protocols: string[] }[] = [
  { temp: 40,   protocols: ["STANAG 4110"] },
  { temp: 55,   protocols: ["STANAG 4110"] },
  { temp: 65.5, protocols: ["STANAG 4110", "MIL-PRF-10547"] },
  { temp: 70,   protocols: ["STANAG 4110"] },
  { temp: 80,   protocols: ["STANAG 4110"] },
  { temp: 90,   protocols: ["STANAG 4110"] },
];

const COMP_EA    = 75_000;              // J/mol — HTPB binder oxidation (Dunn & Wilson 1994)
const COMP_LN_A  = Math.log(0.14);     // pre-exponential for modulus evolution
const FALLBACK_EA = 120_000;           // J/mol — generic polymer degradation (screening)

// NATO STANAG 2895 / MIL-STD-810 storage climate zones
// Upper bound is inclusive; Zone 5 covers everything above Zone 4.
const _NATO_ZONES = [
  { maxC: 21, abbr: "Z1", short: "Temperate",    full: "Zone 1 — Temperate (STANAG 2895 / MIL-STD-810 A1)",      cls: "bg-sky-500/10 border-sky-500/25 text-sky-700 dark:text-sky-400"       },
  { maxC: 29, abbr: "Z2", short: "Mild Hot",      full: "Zone 2 — Basic Hot (STANAG 2895 / MIL-STD-810 A2)",       cls: "bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-400" },
  { maxC: 38, abbr: "Z3", short: "Hot",           full: "Zone 3 — Hot (STANAG 2895 / MIL-STD-810 B1)",             cls: "bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-400" },
  { maxC: 49, abbr: "Z4", short: "Hot & Dry",     full: "Zone 4 — Hot & Dry (STANAG 2895 / MIL-STD-810 B2)",       cls: "bg-orange-500/10 border-orange-500/25 text-orange-700 dark:text-orange-400" },
  { maxC: Infinity, abbr: "Z5", short: "Extreme", full: "Zone 5 — Extreme Hot (STANAG 2895 / MIL-STD-810 C)",      cls: "bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-400"   },
] as const;

function _climateZone(temp_c: number) {
  return _NATO_ZONES.find(z => temp_c <= z.maxC) ?? _NATO_ZONES[_NATO_ZONES.length - 1];
}

/**
 * Reusable Accelerated Ageing Test Planner block.
 * Self-contained state; can be dropped into composite, fallback, or stabiliser branches.
 */
function AgeingTestPlannerUI({
  ea,
  lnA,
  stabLabel,
  showDepletion = true,
  warningNote,
  storageKey,
}: {
  ea: number;
  lnA: number;
  stabLabel: string;
  showDepletion?: boolean;
  warningNote?: string;
  storageKey?: string;
}) {
  const [showPlanner, setShowPlanner] = useState(false);
  const [targetYears, setTargetYears] = useState<string>(() => {
    if (storageKey) {
      const v = localStorage.getItem(`${storageKey}_targetYears`);
      if (v && parseFloat(v) > 0) return v;
    }
    return "10";
  });
  const [maxDays, setMaxDays] = useState<string>(() => {
    if (storageKey) {
      const v = localStorage.getItem(`${storageKey}_maxDays`);
      if (v && parseFloat(v) > 0) return v;
    }
    return "56";
  });
  const [storageTempInput, setStorageTempInput] = useState<string>(() => {
    if (storageKey) {
      const v = localStorage.getItem(`${storageKey}_storageTempInput`);
      if (v && isFinite(parseFloat(v))) return v;
    }
    return "25";
  });
  const [selectedTemps, setSelectedTemps] = useState<Set<number>>(() => {
    if (storageKey) {
      try {
        const v = localStorage.getItem(`${storageKey}_selectedTemps`);
        if (v) return new Set<number>(JSON.parse(v));
      } catch {}
    }
    return new Set([65.5, 70, 80]);
  });

  useEffect(() => {
    if (storageKey) localStorage.setItem(`${storageKey}_targetYears`, targetYears);
  }, [storageKey, targetYears]);
  useEffect(() => {
    if (storageKey) localStorage.setItem(`${storageKey}_maxDays`, maxDays);
  }, [storageKey, maxDays]);
  useEffect(() => {
    if (storageKey) localStorage.setItem(`${storageKey}_storageTempInput`, storageTempInput);
  }, [storageKey, storageTempInput]);
  useEffect(() => {
    if (storageKey)
      localStorage.setItem(`${storageKey}_selectedTemps`, JSON.stringify(Array.from(selectedTemps)));
  }, [storageKey, selectedTemps]);

  const resetPlanner = useCallback(() => {
    setTargetYears("10");
    setMaxDays("56");
    setStorageTempInput("25");
    setSelectedTemps(new Set([65.5, 70, 80]));
    if (storageKey) {
      localStorage.removeItem(`${storageKey}_targetYears`);
      localStorage.removeItem(`${storageKey}_maxDays`);
      localStorage.removeItem(`${storageKey}_storageTempInput`);
      localStorage.removeItem(`${storageKey}_selectedTemps`);
    }
  }, [storageKey]);

  const isCustomised = useMemo(() => {
    if (parseFloat(targetYears) !== 10) return true;
    if (parseFloat(maxDays) !== 56) return true;
    if (parseFloat(storageTempInput) !== 25) return true;
    const def = [65.5, 70, 80];
    if (selectedTemps.size !== def.length) return true;
    for (const t of def) if (!selectedTemps.has(t)) return true;
    return false;
  }, [targetYears, maxDays, storageTempInput, selectedTemps]);

  const storageTemp = useMemo(() => {
    const n = parseFloat(storageTempInput);
    if (isNaN(n)) return 25;
    return Math.max(5, Math.min(60, n));
  }, [storageTempInput]);

  const plannerMatrix = useMemo(() => {
    if (!showPlanner) return null;
    const targetYrs = parseFloat(targetYears);
    const maxD = parseFloat(maxDays);
    if (!isFinite(targetYrs) || targetYrs <= 0 || !isFinite(maxD) || maxD <= 0) return null;
    const kStorage = _clientKAtTemp(ea, lnA, storageTemp);
    if (kStorage <= 0) return null;
    const depletionAtTarget = showDepletion
      ? Math.min((1 - Math.exp(-kStorage * targetYrs * 365.25 * 86400)) * 100, 99.99)
      : null;
    const rows = Array.from(selectedTemps)
      .filter(t => t > storageTemp + 0.5)
      .sort((a, b) => a - b)
      .map(T_test => {
        const kTest = _clientKAtTemp(ea, lnA, T_test);
        if (kTest <= 0) return null;
        const accelFactor = kTest / kStorage;
        const t_full_days = (targetYrs * 365.25) / accelFactor;
        const feasible = t_full_days <= maxD + 0.05;
        const t_actual_days = feasible ? t_full_days : maxD;
        const depletionActual = showDepletion
          ? Math.min((1 - Math.exp(-kTest * t_actual_days * 86400)) * 100, 99.99)
          : null;
        const equivYrs = feasible
          ? targetYrs
          : (kTest * t_actual_days * 86400) / (kStorage * 365.25 * 86400);
        return {
          temp: T_test,
          accelFactor,
          t_full_days,
          t_actual_days,
          feasible,
          depletionAtEnd: feasible ? depletionAtTarget : depletionActual,
          equivYrs,
          protocols: STANAG_TEST_TEMPS.find(s => Math.abs(s.temp - T_test) < 0.1)?.protocols ?? [],
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
    return { rows, depletionAtTarget };
  }, [showPlanner, ea, lnA, storageTemp, targetYears, maxDays, selectedTemps, showDepletion]);

  return (
    <div className="mt-3 border border-border/30 rounded-lg overflow-hidden">
      <div className="flex items-center bg-muted/10 hover:bg-muted/20 transition-colors">
        <button
          onClick={() => setShowPlanner(v => !v)}
          className="flex-1 flex items-center gap-2 px-3 py-2 text-left"
        >
          {showPlanner
            ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />
            : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />}
          <span className="text-[13px] font-bold uppercase tracking-wider text-foreground">
            Accelerated Ageing Test Planner
          </span>
          <span className="text-[12px] font-mono text-muted-foreground/40 ml-1">
            STANAG 4110 / MIL-PRF-10547
          </span>
        </button>
        {storageKey && (
          <button
            onClick={resetPlanner}
            title={isCustomised ? "Values customised — click to reset to defaults" : "Reset to defaults"}
            className={cn(
              "relative flex-shrink-0 p-1.5 mr-1 rounded transition-colors",
              isCustomised
                ? "text-amber-500/80 hover:text-amber-600 hover:bg-amber-500/10"
                : "text-muted-foreground/40 hover:text-muted-foreground/70 hover:bg-muted/30",
            )}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {isCustomised && (
              <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-500" />
            )}
          </button>
        )}
      </div>

      {showPlanner && (
        <div className="px-3 py-3 space-y-3">
          {warningNote && (
            <div className="flex items-start gap-1.5 px-2.5 py-2 bg-amber-500/8 border border-amber-500/20 rounded text-xs text-amber-700/80 dark:text-amber-400/70 leading-snug">
              <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
              <span>{warningNote}</span>
            </div>
          )}

          {/* Storage temperature input */}
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-muted-foreground/60 uppercase tracking-wide whitespace-nowrap">
              Storage temp
            </span>
            <input
              type="number"
              min={5}
              max={60}
              step={1}
              value={storageTempInput}
              onChange={e => setStorageTempInput(e.target.value)}
              className="w-16 px-2 py-0.5 rounded border border-border/40 bg-muted/10 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
            />
            <span className="text-xs text-muted-foreground/50">°C (5–60)</span>
            {(() => {
              const zone = _climateZone(storageTemp);
              return (
                <span
                  title={zone.full}
                  className={cn(
                    "inline-flex items-center px-1.5 py-0.5 rounded border text-[12px] font-semibold cursor-default select-none",
                    zone.cls,
                  )}
                >
                  {zone.abbr}
                  <span className="ml-1 font-normal opacity-70">{zone.short}</span>
                </span>
              );
            })()}
          </div>

          {/* Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="text-[13px] font-semibold text-foreground uppercase tracking-wide block">
                Target service life
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number" min={1} max={50} step={1}
                  value={targetYears}
                  onChange={e => setTargetYears(e.target.value)}
                  className="w-16 px-2 py-0.5 rounded border border-border/40 bg-muted/10 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
                />
                <span className="text-xs text-muted-foreground/50">yr</span>
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-[13px] font-semibold text-foreground uppercase tracking-wide block">
                Max test duration
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number" min={1} max={365} step={1}
                  value={maxDays}
                  onChange={e => setMaxDays(e.target.value)}
                  className="w-16 px-2 py-0.5 rounded border border-border/40 bg-muted/10 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
                />
                <span className="text-xs text-muted-foreground/50">days</span>
              </div>
            </div>
          </div>

          {/* Oven temp selector */}
          <div>
            <span className="text-[13px] font-semibold text-foreground uppercase tracking-wide block mb-1.5">
              Oven temperatures
            </span>
            <div className="flex flex-wrap gap-1.5">
              {STANAG_TEST_TEMPS.map(({ temp, protocols }) => {
                const active = selectedTemps.has(temp);
                const isMil = protocols.includes("MIL-PRF-10547");
                const isNato = protocols.includes("STANAG 4110");
                return (
                  <button
                    key={temp}
                    onClick={() => setSelectedTemps(prev => {
                      const next = new Set(prev);
                      if (next.has(temp)) next.delete(temp);
                      else next.add(temp);
                      return next;
                    })}
                    className={cn(
                      "flex items-center gap-1 px-2 py-0.5 rounded border text-xs transition-colors",
                      active
                        ? "bg-primary/10 border-primary/40 text-primary font-semibold"
                        : "bg-muted/10 border-border/30 text-muted-foreground/60 hover:border-primary/20 hover:text-foreground/70",
                    )}
                  >
                    {temp}°C
                    {isNato && <span className="text-[11px] font-bold text-sky-500/80 uppercase tracking-tight">NATO</span>}
                    {isMil && <span className="text-[11px] font-bold text-orange-500/80 uppercase tracking-tight">MIL</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Results */}
          {plannerMatrix && plannerMatrix.rows.length === 0 && (
            <p className="text-xs text-muted-foreground/50 italic">
              Select at least one oven temperature higher than the storage temperature ({storageTemp} °C).
            </p>
          )}
          {plannerMatrix && plannerMatrix.rows.length > 0 && (
            <>
              <p className="text-[13px] text-foreground leading-snug">
                Simulating{" "}
                <strong className="text-foreground/70">{targetYears} yr</strong> at{" "}
                {storageTemp} °C.{" "}
                {plannerMatrix.depletionAtTarget != null && (
                  <>
                    Target property change{" "}
                    <strong className="text-foreground/70">
                      {plannerMatrix.depletionAtTarget.toFixed(1)} %
                    </strong>.{" "}
                  </>
                )}
                <span className="text-emerald-600/70 dark:text-emerald-400/70 font-medium">✓</span>
                {" "}= feasible within {maxDays} days.
                Infeasible rows show partial equivalence in max duration.
              </p>

              <div className="overflow-x-auto rounded border border-border/30">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-muted/15 border-b border-border/30">
                      <th className="text-left px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">Temp</th>
                      <th className="text-left px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">Protocol</th>
                      <th className="text-right px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">Accel.</th>
                      <th className="text-right px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">Duration</th>
                      <th className="text-right px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">Equiv. storage</th>
                      {showDepletion && (
                        <th className="text-right px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">Change</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/20">
                    {plannerMatrix.rows.map(row => (
                      <tr key={row.temp} className={cn("transition-colors hover:bg-muted/5", !row.feasible && "opacity-60")}>
                        <td className="px-2.5 py-1.5 font-mono font-semibold text-foreground/80 whitespace-nowrap">
                          {row.temp} °C
                          {row.feasible && <span className="ml-1 text-emerald-500 dark:text-emerald-400 font-bold">✓</span>}
                        </td>
                        <td className="px-2.5 py-1.5">
                          {row.protocols.length === 0 ? (
                            <span className="text-muted-foreground/30">—</span>
                          ) : (
                            <div className="flex gap-1 flex-wrap">
                              {row.protocols.includes("STANAG 4110") && (
                                <span className="px-1 py-0 rounded text-[11px] font-bold bg-sky-500/10 border border-sky-500/25 text-sky-600 dark:text-sky-400 uppercase">STANAG</span>
                              )}
                              {row.protocols.includes("MIL-PRF-10547") && (
                                <span className="px-1 py-0 rounded text-[11px] font-bold bg-orange-500/10 border border-orange-500/25 text-orange-600 dark:text-orange-400 uppercase">MIL</span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono text-foreground/70 whitespace-nowrap">{row.accelFactor.toFixed(1)}×</td>
                        <td className={cn("px-2.5 py-1.5 text-right font-mono font-semibold whitespace-nowrap", row.feasible ? "text-foreground/80" : "text-rose-500/70 dark:text-rose-400/70")}>
                          {row.t_actual_days < 1
                            ? `${(row.t_actual_days * 24).toFixed(1)} h`
                            : `${row.t_actual_days.toFixed(1)} d`}
                          {!row.feasible && (
                            <span className="text-[12px] text-muted-foreground/40 ml-1">/ {row.t_full_days.toFixed(0)} d needed</span>
                          )}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono text-foreground/60 whitespace-nowrap">{_fmtYears(row.equivYrs)}</td>
                        {showDepletion && row.depletionAtEnd != null && (
                          <td className={cn("px-2.5 py-1.5 text-right font-mono font-semibold whitespace-nowrap", row.depletionAtEnd >= 80 ? "text-amber-600 dark:text-amber-400" : "text-foreground/70")}>
                            {row.depletionAtEnd.toFixed(1)} %
                          </td>
                        )}
                        {showDepletion && row.depletionAtEnd == null && (
                          <td className="px-2.5 py-1.5 text-right font-mono text-muted-foreground/30">—</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-[12px] text-muted-foreground/40 leading-snug">
                Equivalence: k(T<sub>acc</sub>)·t<sub>acc</sub> = k(T<sub>storage</sub>)·t<sub>service</sub> (Arrhenius, first-order).{" "}
                Storage: {storageTemp} °C. {stabLabel}.{" "}
                Eₐ = {(ea / 1000).toFixed(0)} kJ mol⁻¹.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Test Matrix Preview Modal ─────────────────────────────────────────────────

function _fmtYrsPreview(y: number): string {
  if (y < 1 / 12) return `${(y * 365.25).toFixed(0)} d`;
  if (y < 1)      return `${(y * 12).toFixed(1)} mo`;
  return `${y.toFixed(1)} yr`;
}

const _ROLE_LABELS: Record<string, string> = {
  binder:              "Binder",
  energetic_binder:    "Energetic binder",
  oxidiser:            "Oxidiser",
  oxidizer:            "Oxidiser",
  fuel:                "Fuel",
  plasticiser:         "Plasticiser",
  plasticiser_inert:   "Plasticiser",
  plasticizer_inert:   "Plasticiser",
  burn_rate_modifier:  "Burn-rate modifier",
  stabiliser:          "Stabiliser",
  stabilizer:          "Stabiliser",
  curing_agent:        "Curing agent",
  bonding_agent:       "Bonding agent",
  catalyst:            "Catalyst",
  filler:              "Filler",
  coolant:             "Coolant",
  explosive:           "Explosive",
};
function _humaniseRole(role: string): string {
  return _ROLE_LABELS[role.toLowerCase()] ?? role.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

function TestMatrixPreviewModal({ opts, onClose }: { opts: TestMatrixPDFOpts; onClose: () => void }) {
  const timestamp = new Date().toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });

  const paramRows: [string, string][] = [
    ...(opts.docReference ? [["Reference / Doc No.", opts.docReference] as [string, string]] : []),
    ...(opts.formulationName ? [["Formulation", opts.formulationName] as [string, string]] : []),
    ["Stabiliser", opts.stabiliserName],
    ["Activation energy (Eₐ)", `${opts.ea_kJ_mol.toFixed(0)} kJ mol⁻¹`],
    ["Pre-exponential factor (ln A)", opts.lnA.toFixed(2)],
    ["Storage temperature", `${opts.storageTempC} °C`],
    ["Target service life", `${opts.targetYears} yr`],
    ["Maximum test duration", `${opts.maxDays} d`],
    ["Target stabiliser depletion", `${opts.depletionAtTarget.toFixed(1)} %`],
  ];

  // Prevent background scroll while modal is open
  React.useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Close on Escape
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <>

      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center overflow-y-auto py-8 px-4"
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        {/* Sheet */}
        <div
          id="vcl-matrix-preview"
          className="relative bg-white text-slate-800 w-full max-w-3xl rounded shadow-2xl"
          style={{ fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif" }}
        >
          {/* Action bar */}
          <div className="vcl-preview-no-print flex items-center justify-between gap-2 px-5 py-3 border-b border-slate-200 bg-slate-50 rounded-t sticky top-0 z-10">
            <span className="text-sm font-semibold text-slate-700">Preview — Accelerated Ageing Test Matrix</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 transition-colors"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                  <rect x="6" y="14" width="12" height="8"/>
                </svg>
                Print
              </button>
              <button
                onClick={() => downloadTestMatrixPDF(opts)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-blue-400 bg-blue-600 hover:bg-blue-700 text-white transition-colors"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                Download PDF
              </button>
              <button
                onClick={onClose}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 transition-colors"
              >
                <X className="w-3 h-3" />
                Close
              </button>
            </div>
          </div>

          {/* PDF-equivalent content */}
          <div className="p-8" style={{ color: "#1e293b" }}>

            {/* Header banner */}
            <div style={{ background: "#2563eb", borderRadius: 6, padding: "12px 16px", marginBottom: 20 }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#fff", marginBottom: 2 }}>Detonex</div>
              <div style={{ fontSize: 13, color: "#bae0ff", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Accelerated Ageing Test Request — STANAG 4110 Ed. 3 / MIL-PRF-10547E</span>
                <span style={{ flexShrink: 0, marginLeft: 16 }}>{timestamp}</span>
              </div>
            </div>

            {/* Title */}
            <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 6px", color: "#1e293b" }}>
              Accelerated Ageing Test Matrix
            </h2>
            <p style={{ fontSize: 14, color: "#475569", margin: "0 0 20px" }}>
              {opts.formulationName && <><strong>Formulation:</strong> {opts.formulationName} &nbsp;·&nbsp; </>}
              <strong>Stabiliser:</strong> {opts.stabiliserName}
            </p>

            {/* Test Parameters */}
            <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em" }}>Test Parameters</span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 16, fontSize: 14 }}>
              <tbody>
                {paramRows.map(([label, value], i) => (
                  <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                    <td style={{ padding: "5px 8px", fontWeight: 600, color: "#334155", width: 220 }}>{label}</td>
                    <td style={{ padding: "5px 8px", color: "#1e293b" }}>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Equivalence note */}
            <p style={{ fontSize: 12, color: "#64748b", fontStyle: "italic", marginBottom: 16, lineHeight: 1.5 }}>
              Equivalence criterion: k(T<sub>acc</sub>) · t<sub>acc</sub> = k(T<sub>storage</sub>) · t<sub>service</sub> (Arrhenius first-order kinetics).
              Depletion computed from C(t) = C<sub>0</sub> · exp(−k·t).
              ✓ = feasible within max duration; rows without ✓ show partial equivalence achieved in max duration.
            </p>

            {/* Test Matrix table */}
            <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em" }}>Test Matrix</span>
            </div>
            <div style={{ overflowX: "auto", marginBottom: 16 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                <thead>
                  <tr style={{ background: "#e2e8f0" }}>
                    {["Temp", "Protocol", "Accel. Factor", "Duration", "Equiv. Storage", "Depletion"].map(h => (
                      <th key={h} style={{ padding: "6px 8px", fontWeight: 700, color: "#334155", fontSize: 13, textAlign: h === "Temp" || h === "Protocol" ? "left" : "right", borderBottom: "2px solid #cbd5e1" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {opts.rows.map((row: TestMatrixRow, i: number) => {
                    let durationStr: string;
                    if (row.t_actual_days < 1) {
                      durationStr = `${(row.t_actual_days * 24).toFixed(1)} h`;
                    } else {
                      durationStr = `${row.t_actual_days.toFixed(1)} d`;
                    }
                    if (!row.feasible) {
                      durationStr += ` (${row.t_full_days.toFixed(0)} d needed)`;
                    }
                    const tempColor = row.feasible ? "#059669" : "#e11d48";
                    const deplColor = row.depletionAtEnd >= 80 ? "#b45309" : "#1e293b";
                    return (
                      <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                        <td style={{ padding: "5px 8px", fontWeight: 700, color: tempColor, whiteSpace: "nowrap" }}>
                          {row.temp} °C &nbsp;{row.feasible ? "✓" : "✗"}
                        </td>
                        <td style={{ padding: "5px 8px", color: "#1e293b" }}>
                          {row.protocols.length > 0 ? row.protocols.join(", ") : "—"}
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "right", color: "#1e293b" }}>{row.accelFactor.toFixed(1)}×</td>
                        <td style={{ padding: "5px 8px", textAlign: "right", color: "#1e293b", whiteSpace: "nowrap" }}>{durationStr}</td>
                        <td style={{ padding: "5px 8px", textAlign: "right", color: "#1e293b" }}>{_fmtYrsPreview(row.equivYrs)}</td>
                        <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 700, color: deplColor }}>{row.depletionAtEnd.toFixed(1)} %</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Disclaimer */}
            <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em" }}>Disclaimer</span>
            </div>
            <div style={{ background: "#fffbeb", border: "1px solid #b45309", borderRadius: 4, padding: "10px 14px", marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#b45309", marginBottom: 4 }}>⚠  IMPORTANT</div>
              <p style={{ fontSize: 13, color: "#5c4008", margin: 0, lineHeight: 1.6 }}>
                SCREENING ESTIMATES ONLY — NOT VALIDATED TEST DATA. Results are derived from a first-order single-component
                Arrhenius depletion model. Real propellant formulations may exhibit multi-step degradation pathways not
                captured by this model. Results do not account for moisture ingress, UV exposure, mechanical stress, or
                acid-catalysed side reactions. This document must not be used as the sole basis for storage decisions or
                service-life certification. Mandatory laboratory testing per STANAG 4110 Edition 3 and/or MIL-PRF-10547E
                is required to confirm accelerated ageing equivalence before operational deployment. The model uncertainty
                is typically ±30 % for extrapolation beyond calibration data range.
              </p>
            </div>

            {/* Standards Referenced */}
            <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em" }}>Standards Referenced</span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <tbody>
                {[
                  ["STANAG 4110 Ed. 3", "Explosives — Thermal Stability Requirements and Tests for Munitions"],
                  ["MIL-PRF-10547E", "Propellants, Solid: General Specification for"],
                  ["NATO AOP-48 Ed. 2", "Explosives Safety Principles for the Evaluation of Munitions"],
                ].map(([std, desc], i) => (
                  <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                    <td style={{ padding: "5px 8px", fontWeight: 700, color: "#2563eb", width: 160 }}>{std}</td>
                    <td style={{ padding: "5px 8px", color: "#1e293b" }}>{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Footer */}
            <div style={{ borderTop: "1px solid #cbd5e1", marginTop: 24, paddingTop: 8, fontSize: 11, color: "#94a3b8" }}>
              Generated by Valyris Systems — for research purposes only. STANAG 4110 Ed. 3 / MIL-PRF-10547E.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ── Formulation Report Preview Modal ─────────────────────────────────────────

function FormulationReportPreviewModal({
  formulation: f,
  idx,
  platform,
  physics,
  docReference,
  autoDownload,
  onClose,
}: {
  formulation: Formulation;
  idx: number;
  platform?: string;
  physics?: PhysicsData;
  docReference?: string;
  autoDownload?: boolean;
  onClose: () => void;
}) {
  const label = f.label ?? `Candidate ${String.fromCharCode(65 + idx)}`;
  const perf = f.predicted_performance;
  const isPhysics = physics != null;
  const [linkCopied, setLinkCopied] = useState(false);
  const [pdfDownloading, setPdfDownloading] = useState(false);

  const triggerPdfDownload = useCallback(async () => {
    const el = document.getElementById("vcl-formulation-preview");
    if (!el) return;
    setPdfDownloading(true);
    const noPrint = el.querySelectorAll<HTMLElement>(".vcl-preview-no-print");
    noPrint.forEach(e => { e.style.visibility = "hidden"; });
    try {
      const canvas = await html2canvas(el, {
        scale: 2, useCORS: true, logging: false, backgroundColor: "#ffffff",
      });
      const { default: JsPDF } = await import("jspdf");
      const imgData = canvas.toDataURL("image/jpeg", 0.97);
      const doc = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const imgH = (canvas.height / canvas.width) * pageW;
      let offset = 0;
      let first = true;
      while (offset < imgH) {
        if (!first) doc.addPage();
        first = false;
        doc.addImage(imgData, "JPEG", 0, -offset, pageW, imgH);
        offset += pageH;
      }
      doc.save(buildFormulationReportFilename({
        label,
        docReference: docReference || undefined,
        composition: f.composition as never,
        physics: physics as never ?? null,
      }));
    } finally {
      noPrint.forEach(e => { e.style.visibility = ""; });
      setPdfDownloading(false);
    }
  }, [label, docReference, f.composition, physics]);

  useEffect(() => {
    if (!autoDownload) return;
    const t = setTimeout(() => {
      triggerPdfDownload().then(() => onClose()).catch(() => onClose());
    }, 150);
    return () => clearTimeout(t);
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const timestamp = new Date().toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });

  const meta: string[] = [];
  if (platform) meta.push(`Platform: ${platform}`);
  if (perf?.confidence) meta.push(`Confidence: ${perf.confidence.replace(/_/g, " ")}`);
  if (physics?.propellant_class) meta.push(`Class: ${physics.propellant_class}`);

  const totalFraction = (f.composition ?? []).reduce((s: number, c: FormulationCompositionEntry) => s + (c.mass_fraction ?? 0), 0);
  const fractionOk = Math.abs(totalFraction - 1.0) < 0.015;

  const tm = physics?.top_metrics ?? {};

  const perfRows: [string, string, string][] = [];
  if (perf?.specific_impulse_s != null)
    perfRows.push(["Isp (vacuum, theoretical)", `${perf.specific_impulse_s.toFixed(0)} s`, isPhysics ? "CEA equilibrium flow" : "LLM estimate"]);
  const ispDel = tm.isp_delivered_s as number | null | undefined;
  if (ispDel != null)
    perfRows.push(["Isp (delivered)", `${ispDel.toFixed(0)} s`, "Sutton corrections applied"]);
  if (perf?.c_star_m_s != null)
    perfRows.push(["c* (characteristic velocity)", `${perf.c_star_m_s.toFixed(0)} m/s`, isPhysics ? "CEA-based" : "estimate"]);
  if (perf?.flame_temperature_k != null)
    perfRows.push(["Flame temperature", `${perf.flame_temperature_k.toFixed(0)} K`, isPhysics ? "CEA-based" : "estimate"]);
  if (perf?.burning_rate_mm_s != null)
    perfRows.push(["Burn rate", `${perf.burning_rate_mm_s.toFixed(1)} mm/s`, isPhysics ? "Vieille's law" : "estimate"]);
  if (perf?.reference_pressure_mpa != null)
    perfRows.push(["Reference pressure", `${perf.reference_pressure_mpa.toFixed(1)} MPa`, ""]);
  if (perf?.pressure_exponent_n != null)
    perfRows.push(["Pressure exponent n", perf.pressure_exponent_n.toFixed(3), isPhysics ? "Vieille's law" : "estimate"]);
  if (perf?.density_g_cm3 != null)
    perfRows.push(["Density", `${perf.density_g_cm3.toFixed(3)} g/cm³`, isPhysics ? "CEA-based" : "estimate"]);
  if (perf?.peak_chamber_pressure_mpa != null)
    perfRows.push(["Peak chamber pressure", `${perf.peak_chamber_pressure_mpa.toFixed(1)} MPa`, isPhysics ? "0-D interior ballistics" : "estimate"]);
  if (perf?.muzzle_velocity_m_s != null)
    perfRows.push(["Muzzle velocity", `${perf.muzzle_velocity_m_s.toFixed(0)} m/s`, isPhysics ? "0-D interior ballistics" : "estimate"]);
  if (perf?.burn_time_s != null)
    perfRows.push(["Burn time", `${perf.burn_time_s.toFixed(3)} s`, isPhysics ? "0-D interior ballistics" : "estimate"]);
  if (perf?.peak_thrust_n != null)
    perfRows.push(["Peak thrust", `${perf.peak_thrust_n.toFixed(0)} N`, isPhysics ? "0-D quasi-steady" : "estimate"]);
  if (perf?.total_impulse_ns != null)
    perfRows.push(["Total impulse", `${perf.total_impulse_ns.toFixed(0)} N·s`, isPhysics ? "0-D quasi-steady" : "estimate"]);

  const sensImpact = physics?.sensitivity?.impact_j  ?? f.sensitivity?.impact_j;
  const sensFrict  = physics?.sensitivity?.friction_n ?? f.sensitivity?.friction_n;
  const sensEsd    = physics?.sensitivity?.esd_mj     ?? f.sensitivity?.esd_mj;
  const sensDsc    = physics?.sensitivity?.dsc_onset_c;
  const sensShelf  = physics?.sensitivity?.shelf_life_years;

  const sensRows: [string, string, string][] = [];
  if (sensImpact != null) sensRows.push(["Impact sensitivity", `${sensImpact} J`, sensImpact < 2 ? "HIGH SENSITIVITY" : sensImpact < 10 ? "Moderate" : "Low"]);
  if (sensFrict  != null) sensRows.push(["Friction sensitivity", `${sensFrict} N`, sensFrict < 10 ? "HIGH SENSITIVITY" : sensFrict < 80 ? "Moderate" : "Low"]);
  if (sensEsd    != null) sensRows.push(["ESD sensitivity", `${sensEsd} mJ`, sensEsd < 0.1 ? "HIGH SENSITIVITY" : sensEsd < 4 ? "Moderate" : "Low"]);
  if (sensDsc    != null) sensRows.push(["DSC onset temperature", `${sensDsc} °C`, ""]);
  if (sensShelf  != null) sensRows.push(["Estimated shelf life", `${sensShelf} yr`, ""]);

  const stab = f.stability;
  const stabRows: [string, string][] = [];
  if (stab?.thermal_onset_c != null) stabRows.push(["DSC onset temperature", `${stab.thermal_onset_c} °C`]);
  if (stab?.shelf_life_years != null) stabRows.push(["Estimated shelf life", `~${stab.shelf_life_years} yr`]);
  if (stab?.storage_conditions) stabRows.push(["Storage conditions", stab.storage_conditions]);

  const sensNote = physics?.sensitivity?.note ?? f.sensitivity?.notes;
  const refs = f.literature_basis?.key_references ?? [];
  const physicsDetails = isPhysics ? physics.details : null;
  const hasProvenance = physicsDetails && (physicsDetails.thermochem_provenance || physicsDetails.thermochem_note || (physicsDetails.citations ?? []).length > 0);

  const physicsPct = (isPhysics && physics.physics_confidence != null) ? Math.round(physics.physics_confidence * 100) : null;

  React.useEffect(() => {
    if (autoDownload) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [autoDownload]);

  React.useEffect(() => {
    if (autoDownload) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [autoDownload, onClose]);

  const cellStyle = (i: number): React.CSSProperties => ({ background: i % 2 === 0 ? "#fff" : "#f8fafc" });

  return (
    <>
      <div
        className={autoDownload ? "" : "fixed inset-0 z-50 bg-black/50 flex items-start justify-center overflow-y-auto py-8 px-4"}
        style={autoDownload ? { position: "fixed", top: 0, left: "-10000px", zIndex: -1 } : {}}
        onClick={autoDownload ? undefined : (e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <div
          id="vcl-formulation-preview"
          className="relative bg-white text-slate-800 rounded shadow-2xl"
          style={{ fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif", ...(autoDownload ? { width: 900 } : { width: "100%", maxWidth: "48rem" }) }}
        >
          {/* Action bar */}
          <div className="vcl-preview-no-print flex items-center justify-between gap-2 px-5 py-3 border-b border-slate-200 bg-slate-50 rounded-t sticky top-0 z-10">
            <span className="text-sm font-semibold text-slate-700">Preview — Simulation Report</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 transition-colors"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                  <rect x="6" y="14" width="12" height="8"/>
                </svg>
                Print
              </button>
              <button
                onClick={() => {
                  try {
                    const slim = (ph: PhysicsData | undefined) => {
                      if (!ph) return undefined;
                      const { isp_of_curve, isp_eps_sweep, grain_profile, solverBlocks, ...rest } = ph;
                      return {
                        ...rest,
                        details: rest.details
                          ? { ...rest.details, ib_time_series: undefined, rocket_time_series: undefined }
                          : rest.details,
                      };
                    };
                    const payload = JSON.stringify({ formulation: f, idx, platform, physics: slim(physics), docReference: docReference || undefined });
                    const encoded = btoa(unescape(encodeURIComponent(payload)));
                    const url = new URL(window.location.href);
                    url.search = `?report=${encoded}`;
                    navigator.clipboard.writeText(url.toString());
                    setLinkCopied(true);
                    setTimeout(() => setLinkCopied(false), 2000);
                  } catch { /* ignore */ }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 transition-colors"
                title="Copy a shareable link that re-opens this report preview"
              >
                {linkCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                {linkCopied ? "Copied!" : "Copy link"}
              </button>
              <button
                disabled={pdfDownloading}
                onClick={triggerPdfDownload}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-blue-400 bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-60 disabled:cursor-wait"
              >
                {pdfDownloading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="7 10 12 15 17 10"/>
                    <line x1="12" y1="15" x2="12" y2="3"/>
                  </svg>
                )}
                {pdfDownloading ? "Generating…" : "Download PDF"}
              </button>
              <button
                onClick={onClose}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 transition-colors"
              >
                <X className="w-3 h-3" />
                Close
              </button>
            </div>
          </div>

          {/* Report content */}
          <div className="p-8" style={{ color: "#1e293b" }}>

            {/* Header banner */}
            <div style={{ background: "#2563eb", borderRadius: 6, padding: "12px 16px", marginBottom: 20 }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#fff", marginBottom: 2 }}>Valyris Systems</div>
              <div style={{ fontSize: 13, color: "#bae0ff", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Simulation Report</span>
                <span
                  style={{ flexShrink: 0, marginLeft: 16 }}
                  className="text-[15px] font-bold">{timestamp}</span>
              </div>
            </div>

            {/* Formulation title */}
            <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px", color: "#1e293b" }}>{label}</h2>
            {meta.length > 0 && (
              <p style={{ fontSize: 14, color: "#475569", margin: "0 0 12px" }}>
                {meta.join("   ·   ")}
              </p>
            )}

            {/* Physics confidence bar */}
            {physicsPct !== null && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ flex: 1, height: 6, background: "#e2e8f0", borderRadius: 3, overflow: "hidden" }}>
                    <div style={{
                      height: "100%",
                      width: `${physicsPct}%`,
                      borderRadius: 3,
                      background: physicsPct >= 70 ? "#22c55e" : physicsPct >= 40 ? "#eab308" : "#ef4444",
                    }} />
                  </div>
                  <span style={{ fontSize: 13, color: "#64748b", whiteSpace: "nowrap" }}>Physics confidence: {physicsPct}%</span>
                </div>
              </div>
            )}

            {/* Composition */}
            {(f.composition ?? []).length > 0 && (
              <>
                <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8, marginTop: 12 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#000000", textTransform: "uppercase", letterSpacing: "0.06em" }}>Composition</span>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 8, fontSize: 14 }}>
                  <thead>
                    <tr style={{ background: "#e2e8f0" }}>
                      {["Component", "CAS", "Role", "Mass %"].map(h => (
                        <th key={h} style={{ padding: "6px 8px", fontWeight: 700, color: "#000000", fontSize: 13, textAlign: h === "Mass %" ? "right" : "left", borderBottom: "2px solid #cbd5e1" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(f.composition ?? []).map((c: FormulationCompositionEntry, i: number) => (
                      <tr key={i} style={cellStyle(i)}>
                        <td style={{ padding: "5px 8px", color: "#1e293b" }}>
                          {c.component}
                          {c.notes && <div
                            style={{ fontSize: 12, color: "#64748b", fontStyle: "italic" }}
                            className="text-right">{c.notes}</div>}
                        </td>
                        <td style={{ padding: "5px 8px", color: "#64748b", fontStyle: "italic" }}>{c.cas ?? "—"}</td>
                        <td style={{ padding: "5px 8px", color: "#1e293b" }}>{c.role}</td>
                        <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 600, color: "#1e293b" }}>{((c.mass_fraction ?? 0) * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                    <tr style={{ background: "#f1f5f9" }}>
                      <td colSpan={3} style={{ padding: "5px 8px", fontWeight: 700, color: "#334155" }}>Total</td>
                      <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 700, color: fractionOk ? "#334155" : "#b91c1c" }}>
                        {(totalFraction * 100).toFixed(1)}%{fractionOk ? "" : " ⚠"}
                      </td>
                    </tr>
                  </tbody>
                </table>
                {f.grain_geometry && (
                  <p style={{ fontSize: 13, color: "#64748b", fontStyle: "italic", margin: "0 0 8px" }}>Grain geometry: {f.grain_geometry}</p>
                )}
              </>
            )}

            {/* Predicted Performance */}
            {perfRows.length > 0 && (
              <>
                <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8, marginTop: 12 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#000000", textTransform: "uppercase", letterSpacing: "0.06em" }}>Predicted Performance</span>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 8, fontSize: 14 }}>
                  <thead>
                    <tr style={{ background: "#e2e8f0" }}>
                      {["Metric", "Value", "Method / Source"].map(h => (
                        <th key={h} style={{ padding: "6px 8px", fontWeight: 700, color: "#334155", fontSize: 13, textAlign: h === "Value" ? "right" : "left", borderBottom: "2px solid #cbd5e1" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {perfRows.map(([metric, value, source], i) => (
                      <tr key={i} style={cellStyle(i)}>
                        <td style={{ padding: "5px 8px", color: "#1e293b" }}>{metric}</td>
                        <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 700, color: "#1e293b" }}>{value}</td>
                        <td style={{ padding: "5px 8px", color: "#64748b", fontStyle: "italic", fontSize: 13 }}>{source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}

            {/* Sensitivity Screening */}
            {sensRows.length > 0 && (
              <>
                <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8, marginTop: 12 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em" }}>Sensitivity Screening</span>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 8, fontSize: 14 }}>
                  <thead>
                    <tr style={{ background: "#e2e8f0" }}>
                      {["Parameter", "Value", "Risk Level"].map(h => (
                        <th key={h} style={{ padding: "6px 8px", fontWeight: 700, color: "#334155", fontSize: 13, textAlign: h === "Value" ? "right" : "left", borderBottom: "2px solid #cbd5e1" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sensRows.map(([param, value, risk], i) => (
                      <tr key={i} style={cellStyle(i)}>
                        <td style={{ padding: "5px 8px", color: "#1e293b" }}>{param}</td>
                        <td style={{ padding: "5px 8px", textAlign: "right", fontWeight: 700, color: "#1e293b" }}>{value}</td>
                        <td style={{ padding: "5px 8px", fontWeight: risk.includes("HIGH") ? 700 : 400, color: risk.includes("HIGH") ? "#b91c1c" : risk === "Moderate" ? "#b45309" : "#1e293b" }}>{risk}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {sensNote && (
                  <p style={{ fontSize: 13, color: "#b45309", fontStyle: "italic", margin: "0 0 8px" }}>Note: {sensNote}</p>
                )}
              </>
            )}

            {/* Chemical Stability */}
            {stab && (stabRows.length > 0 || stab.degradation_notes) && (
              <>
                <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8, marginTop: 12 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em" }}>Chemical Stability</span>
                </div>
                {stabRows.length > 0 && (
                  <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 8, fontSize: 14 }}>
                    <tbody>
                      {stabRows.map(([label2, value], i) => (
                        <tr key={i} style={cellStyle(i)}>
                          <td style={{ padding: "5px 8px", fontWeight: 600, color: "#334155", width: 200 }}>{label2}</td>
                          <td style={{ padding: "5px 8px", color: "#1e293b" }}>{value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {stab.degradation_notes && (
                  <p style={{ fontSize: 13, color: "#b45309", fontStyle: "italic", margin: "0 0 8px" }}>Degradation: {stab.degradation_notes}</p>
                )}
              </>
            )}

            {/* Manufacturing Considerations */}
            {f.manufacturing_considerations && (
              <>
                <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8, marginTop: 12 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em" }}>Manufacturing Considerations</span>
                </div>
                <p style={{ fontSize: 14, color: "#1e293b", margin: "0 0 8px", lineHeight: 1.6, paddingLeft: 8 }}>{f.manufacturing_considerations}</p>
              </>
            )}

            {/* Regulatory Notes */}
            {f.regulatory_notes && (
              <>
                <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8, marginTop: 12 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em" }}>Regulatory Notes</span>
                </div>
                <p style={{ fontSize: 14, fontWeight: 700, color: "#b91c1c", margin: "0 0 8px", lineHeight: 1.6, paddingLeft: 8 }}>{f.regulatory_notes}</p>
              </>
            )}

            {/* Physics & Provenance */}
            {hasProvenance && physicsDetails && (
              <>
                <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8, marginTop: 12 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em" }}>Physics &amp; Provenance</span>
                </div>
                <div style={{ paddingLeft: 8 }}>
                  {physicsDetails.thermochem_provenance && (
                    <p style={{ fontSize: 14, color: "#1e293b", margin: "0 0 4px" }}>
                      <strong>Thermochemistry source:</strong> {physicsDetails.thermochem_provenance}
                    </p>
                  )}
                  {physicsDetails.thermochem_note && (
                    <p style={{ fontSize: 13, color: "#64748b", fontStyle: "italic", margin: "0 0 4px", lineHeight: 1.5 }}>{physicsDetails.thermochem_note}</p>
                  )}
                  {(physicsDetails.citations ?? []).length > 0 && (
                    <ul style={{ margin: "4px 0 8px", paddingLeft: 18, fontSize: 13, color: "#1e293b" }}>
                      {(physicsDetails.citations ?? []).map((cite: string, i: number) => (
                        <li key={i} style={{ marginBottom: 2 }}>{cite}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}

            {/* Disclaimer */}
            <div style={{ background: "#f1f5f9", borderRadius: 4, padding: "4px 8px", marginBottom: 8, marginTop: 16 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em" }}>Disclaimer</span>
            </div>
            <div style={{ background: "#fffbeb", border: "1px solid #b45309", borderRadius: 4, padding: "10px 14px", marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#b45309", marginBottom: 4 }}>⚠  IMPORTANT</div>
              <p style={{ fontSize: 13, color: "#5c4008", margin: 0, lineHeight: 1.6 }}>
                SCREENING ESTIMATES ONLY — NOT VALIDATED TEST DATA. All performance and sensitivity values are
                model-derived predictions. Results do not substitute for laboratory characterisation, live-fire
                testing, or certified safety evaluations. This document must not be used as the sole basis for
                manufacturing decisions, safety certifications, or operational deployment. The model uncertainty
                may be ±20–30 % depending on the data quality of the input formulation.
              </p>
            </div>

            {/* Footer */}
            <div style={{ borderTop: "1px solid #cbd5e1", marginTop: 24, paddingTop: 8, fontSize: 11, color: "#94a3b8" }}>
              Generated by Valyris Systems — for research purposes only.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export function ShelfLifePanel({ ageing, formulationName }: { ageing: AgeingResult; formulationName?: string }) {
  const curves = ageing.curves ?? [];
  const [tempInput, setTempInput] = useState<string>("25");
  const [compareMode, setCompareMode] = useState(false);
  const [missionMode, setMissionMode] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(SHELF_LIFE_REGION_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed === "string" && (MISSION_REGION_PRESETS[parsed] !== undefined || parsed === "Custom")) {
          return parsed;
        }
      }
    } catch {}
    return "Temperate";
  });
  const [csvCopied, setCsvCopied] = useState(false);
  const [customMonthlyTemps, setCustomMonthlyTemps] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(SHELF_LIFE_TEMPS_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length === 12 && parsed.every((n: unknown) => typeof n === "number")) {
          return parsed as number[];
        }
      }
    } catch {}
    return MISSION_REGION_PRESETS["Temperate"];
  });

  // Resolve kinetics for client-side mission profile computation
  const kinetics = useMemo(() => _resolveKinetics(ageing.stabiliser_name), [ageing.stabiliser_name]);

  // For multi-stabiliser blends, back-calculate effective Ea + lnA from the backend's
  // blended service-life predictions at two temperatures (25 °C and 50 °C).
  // This lets the accelerated-ageing test planner work for any blend.
  const effectiveBlendKinetics = useMemo(() => {
    if (ageing.mode !== "stabiliser_arrhenius_blend") return null;
    const sl25 = ageing.service_life_years;
    const sl50 = ageing.service_life_years_50c;
    if (!sl25 || sl25 <= 0 || !sl50 || sl50 <= 0) return null;
    const _R = 8.314; // J mol⁻¹ K⁻¹
    const T1 = 298.15; // 25 °C in K
    const T2 = 323.15; // 50 °C in K
    const secPerYear = 365.25 * 86400;
    // First-order depletion: k = −ln(threshold) / service_life   (threshold = 0.10, so ln(10))
    const k1 = Math.log(10) / (sl25 * secPerYear); // s⁻¹ at 25 °C
    const k2 = Math.log(10) / (sl50 * secPerYear); // s⁻¹ at 50 °C
    if (k2 <= k1) return null; // physically invalid (50 °C must be faster)
    const ea  = _R * Math.log(k2 / k1) / (1 / T1 - 1 / T2);
    const lnA = Math.log(k1) + (ea / _R) / T1;
    if (!isFinite(ea) || !isFinite(lnA) || ea <= 0) return null;
    return { ea, lnA, confidence: "medium" as const };
  }, [ageing.mode, ageing.service_life_years, ageing.service_life_years_50c]);

  // Single variable used by the planner: blend effective kinetics when in blend mode,
  // single-species resolved kinetics otherwise.
  const activeKinetics = effectiveBlendKinetics ?? kinetics;

  // Back-calculate lnA for fallback mode from backend's service_life_years (Ea = 120 kJ/mol)
  const fallbackLnA = useMemo(() => {
    const sl = ageing.service_life_years;
    if (sl == null || sl <= 0 || sl >= 99) return 29.3; // default: ~15 yr at 25 °C
    const k25 = -Math.log(0.10) / (sl * 365.25 * 86400);
    return Math.log(k25) + FALLBACK_EA / (_R_GAS * 298.15);
  }, [ageing.service_life_years]);

  const selectedTemp = useMemo(() => {
    const n = parseFloat(tempInput);
    if (isNaN(n)) return 25;
    return Math.max(5, Math.min(80, n));
  }, [tempInput]);

  const activeCurve = useMemo(
    () => _interpolateCurve(curves, selectedTemp),
    [curves, selectedTemp],
  );

  const [selectedStabKeys, setSelectedStabKeys] = useState<Set<string>>(
    () => new Set(["dpa", "ec", "akardite"]),
  );

  // Accelerated ageing test planner state
  const [showTestPlanner, setShowTestPlanner] = useState(false);
  const [showMatrixPreview, setShowMatrixPreview] = useState(false);
  const [plannerTargetYears, setPlannerTargetYears] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(PLANNER_TARGET_YEARS_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const n = parseFloat(parsed);
        if (typeof parsed === "string" && isFinite(n) && n > 0 && n <= 50) return parsed;
      }
    } catch {}
    return "10";
  });
  const [plannerMaxDays, setPlannerMaxDays] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(PLANNER_MAX_DAYS_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const n = parseFloat(parsed);
        if (typeof parsed === "string" && isFinite(n) && n > 0 && n <= 365) return parsed;
      }
    } catch {}
    return "56";
  });
  const [plannerDocRef, setPlannerDocRef] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(PLANNER_DOC_REF_LS_KEY);
      return typeof raw === "string" ? raw : "";
    } catch { return ""; }
  });
  const [plannerSelectedTemps, setPlannerSelectedTemps] = useState<Set<number>>(() => {
    try {
      const raw = localStorage.getItem(PLANNER_SELECTED_TEMPS_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          Array.isArray(parsed) &&
          parsed.length >= 1 &&
          parsed.every((n: unknown) => typeof n === "number")
        ) {
          return new Set(parsed as number[]);
        }
      }
    } catch {}
    return new Set([65.5, 70, 80]);
  });

  // Compare mode: compute curves for all stabilisers, filter by selection client-side
  const compareData = useMemo(() => {
    if (!compareMode) return null;
    const activeSets = COMPARE_STABILISERS.filter(s => selectedStabKeys.has(s.key)).map(s => ({
      ...s,
      curve: _clientCurve(s.ea, s.lnA, selectedTemp),
      serviceLife: _clientServiceLife(s.ea, s.lnA, selectedTemp),
    }));
    if (activeSets.length === 0) return null;
    // Merge by index (all share the same time grid)
    const merged = activeSets[0].curve.map((pt, i) => {
      const row: Record<string, number> = { year: pt.year };
      for (const s of activeSets) row[s.key + "_pct"] = s.curve[i].stabiliser_pct;
      return row;
    });
    return { curveSets: activeSets, merged };
  }, [compareMode, selectedTemp, selectedStabKeys]);

  // Mission profile: compute service life from monthly temps.
  // When region is Temperate and backend pre-computed the value, use it directly
  // (avoids client/server drift if kinetics constants evolve).
  const missionResult = useMemo(() => {
    if (!missionMode) return null;

    // Try to use backend-computed values for the default Temperate preset
    if (
      selectedRegion === "Temperate" &&
      ageing.mission_profile_service_life_years != null
    ) {
      const constSL =
        ageing.mode === "stabiliser_arrhenius_blend"
          ? (ageing.service_life_years ?? 0)
          : kinetics
            ? _clientConstServiceLife(kinetics.ea, kinetics.lnA, 25)
            : ageing.service_life_years ?? null;
      return {
        profileSL: {
          serviceLife: ageing.mission_profile_service_life_years,
          effectiveTempC: ageing.mission_profile_effective_temp_c ?? null,
        },
        constSL: constSL ?? 0,
      };
    }

    if (!kinetics) return null;
    const profileSL = _clientMissionProfileServiceLife(kinetics.ea, kinetics.lnA, customMonthlyTemps);
    const constSL = _clientConstServiceLife(kinetics.ea, kinetics.lnA, 25);
    return { profileSL, constSL };
  }, [missionMode, kinetics, customMonthlyTemps, selectedRegion, ageing]);

  // Accelerated ageing test planner matrix
  const plannerMatrix = useMemo(() => {
    if (!showTestPlanner || !activeKinetics) return null;
    const targetYrs = parseFloat(plannerTargetYears);
    const maxDays = parseFloat(plannerMaxDays);
    if (!isFinite(targetYrs) || targetYrs <= 0 || !isFinite(maxDays) || maxDays <= 0) return null;
    const { ea, lnA } = activeKinetics;
    const kStorage = _clientKAtTemp(ea, lnA, selectedTemp);
    if (kStorage <= 0) return null;
    // Depletion that would be observed after targetYrs at storage temp
    const depletionAtTarget = Math.min(
      (1 - Math.exp(-kStorage * targetYrs * 365.25 * 86400)) * 100,
      99.99,
    );
    const rows = Array.from(plannerSelectedTemps)
      .filter(t => t > selectedTemp + 0.5)
      .sort((a, b) => a - b)
      .map(T_test => {
        const kTest = _clientKAtTemp(ea, lnA, T_test);
        if (kTest <= 0) return null;
        const accelFactor = kTest / kStorage;
        // Full equivalence: days at T_test that equal targetYrs at T_storage
        const t_full_days = (targetYrs * 365.25) / accelFactor;
        const feasible = t_full_days <= maxDays + 0.05;
        // Actual test runs to full equivalence or maxDays, whichever is smaller
        const t_actual_days = feasible ? t_full_days : maxDays;
        // Depletion at end of actual test
        const depletionActual = Math.min(
          (1 - Math.exp(-kTest * t_actual_days * 86400)) * 100,
          99.99,
        );
        // Equivalent years of storage simulated by the actual test duration
        const equivYrs = (kTest * t_actual_days * 86400) / (kStorage * 365.25 * 86400);
        return {
          temp: T_test,
          accelFactor,
          t_full_days,
          t_actual_days,
          feasible,
          depletionAtEnd: feasible ? depletionAtTarget : depletionActual,
          equivYrs: feasible ? targetYrs : equivYrs,
          protocols: STANAG_TEST_TEMPS.find(s => Math.abs(s.temp - T_test) < 0.1)?.protocols ?? [],
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
    return { rows, depletionAtTarget };
  }, [showTestPlanner, activeKinetics, plannerTargetYears, plannerMaxDays, plannerSelectedTemps, selectedTemp]);

  const toggleStab = useCallback((key: string) => {
    setSelectedStabKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        if (next.size <= 1) return prev;
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }, []);

  // Persist selectedRegion and customMonthlyTemps to localStorage
  useEffect(() => {
    try { localStorage.setItem(SHELF_LIFE_REGION_LS_KEY, JSON.stringify(selectedRegion)); } catch {}
  }, [selectedRegion]);

  useEffect(() => {
    try { localStorage.setItem(SHELF_LIFE_TEMPS_LS_KEY, JSON.stringify(customMonthlyTemps)); } catch {}
  }, [customMonthlyTemps]);

  useEffect(() => {
    try { localStorage.setItem(PLANNER_TARGET_YEARS_LS_KEY, JSON.stringify(plannerTargetYears)); } catch {}
  }, [plannerTargetYears]);

  useEffect(() => {
    try { localStorage.setItem(PLANNER_MAX_DAYS_LS_KEY, JSON.stringify(plannerMaxDays)); } catch {}
  }, [plannerMaxDays]);

  useEffect(() => {
    try { localStorage.setItem(PLANNER_SELECTED_TEMPS_LS_KEY, JSON.stringify(Array.from(plannerSelectedTemps))); } catch {}
  }, [plannerSelectedTemps]);

  useEffect(() => {
    try { localStorage.setItem(PLANNER_DOC_REF_LS_KEY, plannerDocRef); } catch {}
  }, [plannerDocRef]);

  // Handle region preset selection
  const handleRegionSelect = useCallback((region: string) => {
    setSelectedRegion(region);
    setCustomMonthlyTemps(MISSION_REGION_PRESETS[region] ?? MISSION_REGION_PRESETS["Temperate"]);
  }, []);

  const handleMonthTempChange = useCallback((idx: number, val: string) => {
    setSelectedRegion("Custom");
    setCustomMonthlyTemps(prev => {
      const next = [...prev];
      const n = parseFloat(val);
      next[idx] = isNaN(n) ? prev[idx] : Math.max(-60, Math.min(60, n));
      return next;
    });
  }, []);

  const axisProps = AGEING_AXIS_PROPS;
  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };
  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  const handleDownloadCSV = useCallback(() => {
    const curve = activeCurve.curve;
    if (!curve || curve.length === 0) return;
    const stabSlug = (ageing.stabiliser_name ?? "unknown")
      .toLowerCase()
      .replace(/\s+/g, "_")
      .replace(/[^a-z0-9_]/g, "");
    const filename = `ageing_${stabSlug}_${selectedTemp}c.csv`;
    const serviceLife = activeCurve.service_life_years;
    const lines: string[] = [
      `# service_life_years,${serviceLife != null ? serviceLife.toFixed(2) : "N/A"}`,
      "time_years,stabiliser_content_percent",
      ...curve.map(pt => `${pt.year.toFixed(3)},${pt.stabiliser_pct.toFixed(4)}`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 100);
  }, [activeCurve, ageing.stabiliser_name, selectedTemp]);

  const handleCopyCSV = useCallback(() => {
    const curve = activeCurve.curve;
    if (!curve || curve.length === 0) return;
    const serviceLife = activeCurve.service_life_years;
    const lines: string[] = [
      `# service_life_years,${serviceLife != null ? serviceLife.toFixed(2) : "N/A"}`,
      "time_years,stabiliser_content_percent",
      ...curve.map(pt => `${pt.year.toFixed(3)},${pt.stabiliser_pct.toFixed(4)}`),
    ];
    const text = lines.join("\n");
    if (!navigator.clipboard) {
      toast.error("Clipboard not available in this browser");
      return;
    }
    navigator.clipboard.writeText(text).then(() => {
      setCsvCopied(true);
      setTimeout(() => setCsvCopied(false), 1500);
    }).catch(() => {
      toast.error("Failed to copy to clipboard");
    });
  }, [activeCurve]);

  const handleDownloadMissionProfileCSV = useCallback(() => {
    if (!missionResult) return;
    const stabSlug = (ageing.stabiliser_name ?? "unknown")
      .toLowerCase()
      .replace(/\s+/g, "_")
      .replace(/[^a-z0-9_]/g, "");
    const regionSlug = selectedRegion
      .toLowerCase()
      .replace(/\s+/g, "_")
      .replace(/[^a-z0-9_]/g, "");
    const filename = `ageing_${stabSlug}_${regionSlug}_profile.csv`;
    const lines: string[] = [
      "month,temperature_c,effective_temp_c,field_profile_service_life_years,constant_25c_service_life_years",
    ];
    const effTemp = missionResult.profileSL.effectiveTempC;
    const profileSL = missionResult.profileSL.serviceLife;
    const constSL = missionResult.constSL;
    MONTH_LABELS.forEach((month, i) => {
      lines.push(
        `${month},${customMonthlyTemps[i] ?? 0},${effTemp != null ? effTemp.toFixed(2) : ""},${profileSL.toFixed(4)},${constSL.toFixed(4)}`
      );
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 100);
  }, [missionResult, ageing.stabiliser_name, selectedRegion, customMonthlyTemps]);

  const handleDownloadCompareCSV = useCallback(() => {
    if (!compareData) return;
    const filename = `ageing_compare_${selectedTemp}c.csv`;
    const comments = compareData.curveSets.map(s => {
      const sl = s.serviceLife != null ? s.serviceLife.toFixed(2) : "N/A";
      return `# ${s.key}_service_life_years,${sl}`;
    });
    const activeKeys = compareData.curveSets.map(s => s.key);
    const header = ["time_years", ...activeKeys.map(k => k + "_content_percent")].join(",");
    const rows = compareData.merged.map(row => {
      const cols = [
        row.year.toFixed(3),
        ...activeKeys.map(k => {
          const v = row[k + "_pct"] as number | undefined;
          return v != null ? v.toFixed(4) : "N/A";
        }),
      ];
      return cols.join(",");
    });
    const blob = new Blob([[...comments, header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 100);
  }, [compareData, selectedTemp]);

  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wider text-foreground mb-2 flex items-center gap-1.5">
        <Clock className="w-3 h-3" />
        Shelf Life &amp; Ageing — Stabiliser Depletion ODE
        <ProvenanceBadge label="Arrhenius lit." color="amber" />
        <div className="ml-auto flex items-center gap-1">
          <CopyButton onClick={handleCopyCSV} copied={csvCopied} />
          <ExportButton onClick={handleDownloadCSV} label="CSV" />
        </div>
      </div>

      {/* No stabiliser detected — composite branch */}
      {!ageing.stabiliser_detected && ageing.is_composite && (
        <CompositeAgeingCard ageing={ageing} />
      )}

      {/* No stabiliser detected — fallback_kinetics estimate */}
      {!ageing.stabiliser_detected && !ageing.is_composite && ageing.mode === "fallback_kinetics" && (
        <div className="space-y-3">
          <div className="flex items-start gap-1.5 px-2.5 py-2.5 bg-amber-500/8 border border-amber-500/20 rounded-lg text-xs text-amber-700/80 dark:text-amber-400/70 leading-snug">
            <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5 shrink-0" />
            <span>{ageing.note}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {ageing.service_life_years != null && (
              <div className="flex flex-col gap-0.5 px-3 py-2.5 bg-muted/10 border border-border/40 rounded-xl">
                <span className="text-xs font-semibold uppercase tracking-wider text-foreground">Est. Service Life @ 25 °C</span>
                <span className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400">{ageing.service_life_years.toFixed(1)} yr</span>
                <span className="text-xs text-muted-foreground/40">Screening estimate — fallback kinetics</span>
              </div>
            )}
            {ageing.service_life_years_40c != null && (
              <div className="flex flex-col gap-0.5 px-3 py-2.5 bg-muted/10 border border-border/40 rounded-xl">
                <span className="text-xs font-semibold uppercase tracking-wider text-foreground">Est. Service Life @ 40 °C</span>
                <span className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400">{ageing.service_life_years_40c.toFixed(1)} yr</span>
                <span className="text-xs text-muted-foreground/40">Accelerated storage condition</span>
              </div>
            )}
          </div>
          {(ageing.references ?? []).length > 0 && (
            <div className="space-y-0.5 px-2.5">
              {(ageing.references ?? []).map((ref, i) => (
                <p key={i} className="text-xs text-muted-foreground/40">• {ref}</p>
              ))}
            </div>
          )}

          {/* Accelerated Ageing Test Planner — fallback kinetics branch */}
          <AgeingTestPlannerUI
            ea={FALLBACK_EA}
            lnA={fallbackLnA}
            stabLabel="generic organic energetic (screening)"
            storageKey="planner_fallback"
            showDepletion={true}
            warningNote={
              "Order-of-magnitude estimate only. Eₐ = 120 kJ mol⁻¹ is a conservative " +
              "generic value for organic energetic decomposition onset — actual kinetics " +
              "vary significantly by compound. Validate with DSC or long-term isothermal " +
              "storage data before any storage or safety decision."
            }
          />
        </div>
      )}

      {/* No stabiliser detected — generic warning (non-composite, no kinetics) */}
      {!ageing.stabiliser_detected && !ageing.is_composite && ageing.mode !== "fallback_kinetics" && (
        <div className="flex items-start gap-1.5 px-2.5 py-2 bg-amber-500/8 border border-amber-500/20 rounded text-xs text-amber-700/80 dark:text-amber-400/70 leading-snug">
          <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
          <span>{ageing.note}</span>
        </div>
      )}

      {/* Stabiliser detected — show summary + chart */}
      {ageing.stabiliser_detected && (
        <>
          {/* Detected stabiliser chip + confidence badge + compare toggle */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {ageing.stabiliser_name && (
              <div className="px-2 py-1 bg-emerald-500/8 border border-emerald-500/20 rounded text-xs">
                <span className="text-foreground">Stabiliser: </span>
                <strong className="text-emerald-700 dark:text-emerald-400">{ageing.stabiliser_name}</strong>
              </div>
            )}
            {ageing.mode === "stabiliser_arrhenius_blend" ? (
              <div
                title="Blended depletion curve — mass-fraction-weighted Arrhenius kinetics from literature"
                className="flex items-center gap-1 px-2 py-1 rounded border text-[12px] font-medium bg-blue-500/10 border-blue-500/25 text-blue-700 dark:text-blue-400"
              >
                <Layers className="w-2.5 h-2.5" />
                Blend — Arrhenius lit.
              </div>
            ) : kinetics ? (
              <div
                title={`Kinetics data confidence: ${_CONFIDENCE_LABEL[kinetics.confidence]}`}
                className={cn(
                  "flex items-center gap-1 px-2 py-1 rounded border text-[12px] font-medium",
                  _CONFIDENCE_BADGE_CLS[kinetics.confidence],
                )}
              >
                {kinetics.confidence === "high"   && <Check className="w-2.5 h-2.5" />}
                {kinetics.confidence === "medium"  && <AlertTriangle className="w-2.5 h-2.5" />}
                {kinetics.confidence === "low"     && <AlertTriangle className="w-2.5 h-2.5" />}
                {kinetics.confidence === "high" ? "High confidence" : kinetics.confidence === "medium" ? "Medium confidence" : "Low confidence"}
              </div>
            ) : null}
            {ageing.stabiliser_mass_fraction != null && ageing.stabiliser_mass_fraction > 0 && (
              <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-xs font-mono">
                {(ageing.stabiliser_mass_fraction * 100).toFixed(1)} wt%
              </div>
            )}
            {/* Mission profile toggle */}
            <button
              onClick={() => { setMissionMode(m => !m); if (compareMode) setCompareMode(false); }}
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded border text-xs font-medium transition-colors",
                missionMode
                  ? "bg-blue-500/10 border-blue-500/40 text-blue-600 dark:text-blue-400"
                  : "bg-muted/10 border-border/40 text-foreground hover:border-blue-400/40 hover:text-blue-500/80",
              )}
            >
              <Thermometer className="w-3 h-3" />
              Mission profile
            </button>
            {/* Compare toggle */}
            <button
              onClick={() => { setCompareMode(m => !m); if (missionMode) setMissionMode(false); }}
              className={cn(
                "ml-auto flex items-center gap-1 px-2 py-1 rounded border text-xs font-medium transition-colors",
                compareMode
                  ? "bg-primary/10 border-primary/40 text-primary"
                  : "bg-muted/10 border-border/40 text-muted-foreground/70 hover:border-primary/30 hover:text-primary/80",
              )}
            >
              <BarChart2 className="w-3 h-3" />
              Compare stabilisers
            </button>
          </div>

          {/* Blend components breakdown — shown only for multi-stabiliser blends */}
          {ageing.mode === "stabiliser_arrhenius_blend" &&
            (ageing.stabiliser_components ?? []).length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-0.5 mb-2 px-0.5 text-xs text-muted-foreground/60">
              {(ageing.stabiliser_components ?? []).map(c => (
                <span key={c.name}>
                  {c.name}{" "}
                  <span className="font-mono">{(c.mass_fraction * 100).toFixed(1)} wt%</span>
                </span>
              ))}
            </div>
          )}

          {/* Storage temperature inline input — hidden in mission mode */}
          {!missionMode && (
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs text-muted-foreground/60 whitespace-nowrap">Storage temp:</span>
              <input
                type="number"
                min={5}
                max={80}
                step={1}
                value={tempInput}
                onChange={e => setTempInput(e.target.value)}
                className="w-16 px-2 py-0.5 rounded border border-border/40 bg-muted/10 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
              />
              <span className="text-xs text-muted-foreground/50">°C (5–80)</span>
              {(() => {
                const zone = _climateZone(selectedTemp);
                return (
                  <span
                    title={zone.full}
                    className={cn(
                      "inline-flex items-center px-1.5 py-0.5 rounded border text-[12px] font-semibold cursor-default select-none",
                      zone.cls,
                    )}
                  >
                    {zone.abbr}
                    <span className="ml-1 font-normal opacity-70">{zone.short}</span>
                  </span>
                );
              })()}
            </div>
          )}

          {/* ── Mission profile mode ── */}
          {missionMode && (
            <div className="mb-3">
              {/* Region preset buttons */}
              <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                <span className="text-xs text-muted-foreground/60 whitespace-nowrap">Region:</span>
                {Object.keys(MISSION_REGION_PRESETS).map(region => (
                  <button
                    key={region}
                    onClick={() => handleRegionSelect(region)}
                    className={cn(
                      "px-2 py-0.5 rounded border text-xs font-medium transition-colors",
                      selectedRegion === region
                        ? "bg-blue-500/15 border-blue-500/50 text-blue-700 dark:text-blue-300"
                        : "bg-muted/10 border-border/30 text-muted-foreground/60 hover:border-blue-400/40 hover:text-blue-500/70",
                    )}
                  >
                    {region}
                  </button>
                ))}
                {selectedRegion === "Custom" && (
                  <span className="px-2 py-0.5 rounded border border-border/30 bg-muted/10 text-xs text-muted-foreground/60">
                    Custom
                  </span>
                )}
              </div>

              {/* Monthly temperature grid */}
              <div className="grid grid-cols-6 gap-1 mb-3">
                {MONTH_LABELS.map((month, i) => (
                  <div key={month} className="flex flex-col items-center gap-0.5">
                    <span className="text-[13px] text-muted-foreground/50 font-medium">{month}</span>
                    <input
                      type="number"
                      step={1}
                      value={customMonthlyTemps[i] ?? 0}
                      onChange={e => handleMonthTempChange(i, e.target.value)}
                      className={cn(
                        "w-full px-1 py-0.5 rounded border text-xs font-mono text-center focus:outline-none focus:ring-1 focus:ring-blue-400/40",
                        (customMonthlyTemps[i] ?? 0) >= 25
                          ? "bg-amber-500/8 border-amber-500/30 text-amber-700 dark:text-amber-400"
                          : (customMonthlyTemps[i] ?? 0) < 0
                            ? "bg-blue-500/8 border-blue-500/25 text-blue-700 dark:text-blue-300"
                            : "bg-muted/10 border-border/30 text-foreground/80",
                      )}
                    />
                  </div>
                ))}
              </div>

              {/* Side-by-side comparison */}
              {missionResult ? (
                <>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <div className="px-2.5 py-2 bg-blue-500/8 border border-blue-500/25 rounded">
                      <div className="text-[13px] text-blue-600/70 dark:text-blue-400/70 uppercase tracking-wider mb-0.5">
                        Field profile ({selectedRegion})
                      </div>
                      <div className="text-[15px] font-bold text-blue-700 dark:text-blue-300 font-mono">
                        {_fmtYears(missionResult.profileSL.serviceLife)}
                      </div>
                      {missionResult.profileSL.effectiveTempC != null && (
                        <div className="text-[13px] text-muted-foreground/40 mt-0.5">
                          eff. {missionResult.profileSL.effectiveTempC}°C
                        </div>
                      )}
                    </div>
                    <div className="px-2.5 py-2 bg-muted/10 border border-border/30 rounded">
                      <div className="text-[13px] text-muted-foreground/50 uppercase tracking-wider mb-0.5">
                        Constant 25°C
                      </div>
                      <div className="text-[15px] font-bold text-foreground/70 font-mono">
                        {_fmtYears(missionResult.constSL)}
                      </div>
                      <div className="text-[13px] text-muted-foreground/40 mt-0.5">baseline reference</div>
                    </div>
                  </div>

                  {/* Delta insight */}
                  {missionResult.constSL > 0 && missionResult.profileSL.serviceLife > 0 && (
                    <div className={cn(
                      "px-2.5 py-1.5 rounded border text-xs leading-snug mb-2",
                      missionResult.profileSL.serviceLife > missionResult.constSL
                        ? "bg-emerald-500/8 border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
                        : "bg-amber-500/8 border-amber-500/20 text-amber-700 dark:text-amber-400",
                    )}>
                      {missionResult.profileSL.serviceLife > missionResult.constSL
                        ? `The ${selectedRegion} profile extends shelf life by ${_fmtYears(missionResult.profileSL.serviceLife - missionResult.constSL)} vs. constant 25°C storage.`
                        : `The ${selectedRegion} profile reduces shelf life by ${_fmtYears(missionResult.constSL - missionResult.profileSL.serviceLife)} vs. constant 25°C storage.`
                      }
                    </div>
                  )}
                  <div className="flex justify-end">
                    <ExportButton onClick={handleDownloadMissionProfileCSV} label="CSV" />
                  </div>
                </>
              ) : (
                <div className="px-2 py-1.5 bg-amber-500/8 border border-amber-500/20 rounded text-xs text-amber-700/80 dark:text-amber-400/70">
                  Client-side kinetics not available for this stabiliser. Check the constant-temp estimate above.
                </div>
              )}
            </div>
          )}

          {/* ── Compare mode: multi-line chart + service-life table ── */}
          {compareMode && !missionMode && (
            <>
              {/* Stabiliser selector checkboxes */}
              <div className="flex flex-wrap gap-1.5 mb-3">
                {COMPARE_STABILISERS.map(s => {
                  const active = selectedStabKeys.has(s.key);
                  return (
                    <button
                      key={s.key}
                      onClick={() => toggleStab(s.key)}
                      className={cn(
                        "flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium transition-colors",
                        active
                          ? "border-current/60"
                          : "bg-muted/10 border-border/30 text-muted-foreground/50 hover:border-border/60",
                      )}
                      style={active ? { color: s.color, borderColor: s.color, backgroundColor: s.color + "18" } : undefined}
                    >
                      <span
                        className="inline-block w-2 h-2 rounded-sm border"
                        style={active ? { backgroundColor: s.color, borderColor: s.color } : { borderColor: "currentColor" }}
                      />
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {compareMode && compareData && !missionMode && (
            <>
              {/* Service-life summary cards */}
              <div
                className="gap-1.5 mb-3"
                style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(compareData.curveSets.length, 3)}, minmax(0,1fr))` }}
              >
                {compareData.curveSets.map(s => (
                  <div
                    key={s.key}
                    className="px-2 py-1.5 bg-muted/10 border border-border/30 rounded"
                    style={{ borderLeftColor: s.color, borderLeftWidth: 2 }}
                  >
                    <div className="text-[13px] font-semibold mb-0.5" style={{ color: s.color }}>
                      {s.label}
                    </div>
                    <div className="text-[13px] font-bold font-mono text-foreground/80">
                      {_fmtYears(s.serviceLife)}
                    </div>
                    <div className="text-[9px] text-muted-foreground/40 mt-0.5">@ {selectedTemp}°C</div>
                  </div>
                ))}
              </div>

              {/* Multi-line chart */}
              <div className="h-80 w-full px-16 mb-3">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={compareData.merged}
                    margin={{ top: 6, right: 24, bottom: 28, left: 20 }}
                  >
                    <CartesianGrid {...gridProps} />
                    <XAxis
                      dataKey="year"
                      type="number"
                      domain={[0, 30]}
                      label={{ value: "Years stored", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
                      {...axisProps}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tickCount={5}
                      label={<GenericYAxisLabelLeft value="Stabiliser (%)" fontSize={17} />}
                      width={65}
                      {...axisProps}
                    />
                    <ReTooltip
                      contentStyle={tooltipStyle}
                      formatter={(v: number, name: string) => {
                        const s = COMPARE_STABILISERS.find(x => x.key + "_pct" === name);
                        return [`${v.toFixed(1)}%`, s?.label ?? name];
                      }}
                      labelFormatter={(l: number) => `Year ${Number(l).toFixed(1)}`}
                    />
                    {/* 10% threshold */}
                    <ReferenceLine
                      y={10}
                      stroke="hsl(0 80% 55%)"
                      strokeDasharray="4 3"
                      strokeWidth={2.2}
                      label={{ value: "10% — service life limit", position: "insideTopRight", fontSize: 14, fontWeight: 700, fill: "hsl(0 80% 55%)", dy: -2 }}
                    />
                    {/* Service-life vertical crossings with labels */}
                    {compareData.curveSets.map((s, idx) => {
                      const sl = s.serviceLife;
                      if (sl <= 0 || sl > 30) return null;
                      const positions = [
                        "insideBottomLeft", "insideBottom", "insideBottomRight",
                        "insideTopLeft",    "insideTop",    "insideTopRight",
                      ] as const;
                      return (
                        <ReferenceLine
                          key={s.key}
                          x={+sl.toFixed(2)}
                          stroke={s.color}
                          strokeDasharray="3 3"
                          strokeWidth={1}
                          label={{ value: `${s.label} ${_fmtYears(sl)}`, position: positions[idx % positions.length], fontSize: 9, fill: s.color, dy: -2 }}
                        />
                      );
                    })}
                    {/* Depletion lines — one per active stabiliser */}
                    {compareData.curveSets.map(s => (
                      <Line
                        key={s.key}
                        type="monotone"
                        dataKey={s.key + "_pct"}
                        stroke={s.color}
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                        name={s.key + "_pct"}
                      />
                    ))}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap gap-3 mb-2">
                {compareData.curveSets.map(s => (
                  <div key={s.key} className="flex items-center gap-1">
                    <span className="inline-block w-5 h-0.5 rounded" style={{ backgroundColor: s.color }} />
                    <span className="text-xs text-muted-foreground/70">{s.label}</span>
                  </div>
                ))}
              </div>

              {/* Download CSV */}
              <button
                onClick={handleDownloadCompareCSV}
                className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-border/40 bg-muted/10 hover:bg-muted/20 text-muted-foreground/70 hover:text-foreground/80 transition-colors"
              >
                <Download className="w-3 h-3" />
                Download CSV
              </button>
            </>
          )}

          {/* ── Single stabiliser mode: original layout ── */}
          {!compareMode && !missionMode && (
            <>
              {/* Summary metrics */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div className="px-2.5 py-2 bg-muted/10 border border-border/30 rounded">
                  <div className="text-[13px] text-foreground uppercase tracking-wider mb-0.5">
                    Service life @ {selectedTemp}°C
                  </div>
                  <div className="text-[15px] font-bold text-foreground/80 font-mono">
                    {_fmtYears(activeCurve.service_life_years)}
                  </div>
                  <div className="text-[13px] text-foreground mt-0.5">90% depletion threshold</div>
                </div>
                <div className="px-2.5 py-2 bg-amber-500/5 border border-amber-500/20 rounded">
                  <div className="text-[13px] text-foreground uppercase tracking-wider mb-0.5">
                    Accelerated @ 50°C
                  </div>
                  <div className="text-[15px] font-bold text-amber-700 dark:text-amber-400 font-mono">
                    {_fmtYears(ageing.service_life_years_50c)}
                  </div>
                  <div className="text-[13px] text-foreground mt-0.5">Accelerated ageing ref.</div>
                </div>
              </div>

              {/* Depletion chart */}
              {activeCurve && activeCurve.curve.length > 0 && (
                <div className="h-80 w-full px-16 mb-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={activeCurve.curve}
                      margin={{ top: 6, right: 24, bottom: 28, left: 20 }}
                    >
                      <CartesianGrid {...gridProps} />
                      <XAxis
                        dataKey="year"
                        type="number"
                        domain={[0, 30]}
                        label={{ value: "Years stored", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
                        {...axisProps}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tickCount={5}
                        label={<GenericYAxisLabelLeft value="Stabiliser (%)" fontSize={17} />}
                        width={65}
                        {...axisProps}
                      />
                      <ReTooltip
                        contentStyle={tooltipStyle}
                        content={(ttProps: { active?: boolean; payload?: Array<{ value: number }>; label?: number }) => {
                          if (!ttProps.active || !ttProps.payload?.length) return null;
                          const val = ttProps.payload[0].value as number;
                          const confColor = kinetics
                            ? kinetics.confidence === "high"
                              ? CHART_ANNOTATION_COLORS.optimal
                              : kinetics.confidence === "medium"
                              ? CHART_ANNOTATION_COLORS.medium
                              : CHART_ANNOTATION_COLORS.danger
                            : undefined;
                          const confLabel = kinetics
                            ? kinetics.confidence === "high" ? "High" : kinetics.confidence === "medium" ? "Medium" : "Low"
                            : null;
                          const confDesc = kinetics
                            ? (_CONFIDENCE_LABEL[kinetics.confidence] ?? "").split(" — ")[1] ?? null
                            : null;
                          return (
                            <div style={tooltipStyle}>
                              <div style={{ marginBottom: 2, color: "hsl(var(--muted-foreground) / 0.6)", fontSize: 13 }}>
                                Year {Number(ttProps.label).toFixed(1)}
                              </div>
                              <div style={{ fontWeight: 600 }}>
                                Stabiliser remaining: {val.toFixed(1)}%
                              </div>
                              {kinetics && confLabel && (
                                <div style={{ marginTop: 4, paddingTop: 3, borderTop: "1px solid hsl(var(--border) / 0.4)", fontSize: 13, color: confColor }}>
                                  Kinetics confidence: {confLabel}
                                  {confDesc && (
                                    <div style={{ fontSize: 12, color: "hsl(var(--muted-foreground) / 0.6)", marginTop: 1 }}>
                                      {confDesc}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        }}
                      />
                      {/* 10% remaining threshold line */}
                      <ReferenceLine
                        y={10}
                        stroke="hsl(0 80% 55%)"
                        strokeDasharray="4 3"
                        strokeWidth={2.2}
                        label={{ value: "10% — end of service life", position: "insideTopRight", fontSize: 14, fontWeight: 700, fill: "hsl(0 80% 55%)", dy: -2 }}
                      />
                      {/* Service life vertical marker */}
                      {activeCurve.service_life_years > 0 && activeCurve.service_life_years <= 30 && (
                        <ReferenceLine
                          x={+activeCurve.service_life_years.toFixed(2)}
                          stroke="hsl(0 80% 55%)"
                          strokeDasharray="4 3"
                          strokeWidth={1}
                        />
                      )}
                      <Line
                        type="monotone"
                        dataKey="stabiliser_pct"
                        stroke="hsl(var(--primary))"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}
            </>
          )}

          {/* ── Temp vs service-life chart (stabiliser_depletion path) ── */}
          {ageing.temp_vs_life_curve && ageing.temp_vs_life_curve.length > 1 && (
            <div className="mt-3 mb-2">
              <div className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground/50 mb-1.5 flex items-center gap-1">
                <Thermometer className="w-3 h-3" />
                Storage Temperature vs Service Life (Arrhenius)
              </div>
              <div className="h-64 w-full px-16">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={ageing.temp_vs_life_curve} margin={{ top: 6, right: 24, bottom: 28, left: 20 }}>
                    <CartesianGrid {...gridProps} />
                    <XAxis
                      dataKey="temp_c"
                      type="number"
                      domain={["dataMin", "dataMax"]}
                      label={{ value: "Storage temp (°C)", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
                      {...axisProps}
                    />
                    <YAxis
                      tickCount={5}
                      label={<GenericYAxisLabelLeft value="Service life (yr)" fontSize={17} />}
                      width={65}
                      {...axisProps}
                    />
                    <ReTooltip
                      contentStyle={tooltipStyle}
                      content={(ttProps: { active?: boolean; payload?: Array<{ value: number }>; label?: number }) => {
                        if (!ttProps.active || !ttProps.payload?.length) return null;
                        const val = ttProps.payload[0].value as number;
                        const confColor = kinetics
                          ? kinetics.confidence === "high"
                            ? CHART_ANNOTATION_COLORS.optimal
                            : kinetics.confidence === "medium"
                            ? CHART_ANNOTATION_COLORS.medium
                            : CHART_ANNOTATION_COLORS.danger
                          : undefined;
                        const confLabel = kinetics
                          ? kinetics.confidence === "high" ? "High" : kinetics.confidence === "medium" ? "Medium" : "Low"
                          : null;
                        const confDesc = kinetics
                          ? (_CONFIDENCE_LABEL[kinetics.confidence] ?? "").split(" — ")[1] ?? null
                          : null;
                        return (
                          <div style={tooltipStyle}>
                            <div style={{ marginBottom: 2, color: "hsl(var(--muted-foreground) / 0.6)", fontSize: 13 }}>
                              {Number(ttProps.label).toFixed(0)} °C
                            </div>
                            <div style={{ fontWeight: 600 }}>
                              Service life: {val.toFixed(1)} yr
                            </div>
                            {kinetics && confLabel && (
                              <div style={{ marginTop: 4, paddingTop: 3, borderTop: "1px solid hsl(var(--border) / 0.4)", fontSize: 13, color: confColor }}>
                                Kinetics confidence: {confLabel}
                                {confDesc && (
                                  <div style={{ fontSize: 12, color: "hsl(var(--muted-foreground) / 0.6)", marginTop: 1 }}>
                                    {confDesc}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      }}
                    />
                    {ageing.service_life_years_40c != null && (
                      <ReferenceLine
                        x={40}
                        stroke="hsl(30 90% 55%)"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                        label={{ value: "40°C", position: "insideTopRight", fontSize: 10, fill: "hsl(30 90% 55%)" }}
                      />
                    )}
                    <Line
                      type="monotone"
                      dataKey="service_life_years"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              {ageing.service_life_years_40c != null && (
                <div className="mt-1 text-xs text-muted-foreground/50 text-center">
                  Service life @ 40 °C: <strong className="text-amber-600 dark:text-amber-400">{ageing.service_life_years_40c.toFixed(1)} yr</strong>
                </div>
              )}
            </div>
          )}

          {/* ── Accelerated Ageing Test Planner (STANAG 4110 / MIL-PRF-10547) ── */}
          <div className="mt-3 mb-2 border border-border/30 rounded-lg overflow-hidden">
            <button
              onClick={() => setShowTestPlanner(v => !v)}
              className="w-full flex items-center gap-2 px-3 py-2 bg-muted/10 hover:bg-muted/20 transition-colors text-left"
            >
              {showTestPlanner
                ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />
                : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />}
              <span className="text-[13px] font-bold uppercase tracking-wider text-foreground">
                Accelerated Ageing Test Planner
              </span>
              <span className="text-[12px] font-mono text-muted-foreground/40 ml-1">
                STANAG 4110 / MIL-PRF-10547
              </span>
            </button>

            {showTestPlanner && (
              <div className="px-3 py-3 space-y-3">
                {/* Document reference */}
                <div className="space-y-1">
                  <span className="text-[13px] font-semibold text-foreground uppercase tracking-wide block">
                    Document / project reference
                    <span className="ml-1 font-normal text-muted-foreground/35 normal-case tracking-normal">optional</span>
                  </span>
                  <input
                    type="text"
                    value={plannerDocRef}
                    onChange={e => setPlannerDocRef(e.target.value)}
                    placeholder="e.g. VCL-2024-001, SO-42 (optional)"
                    maxLength={60}
                    className="w-full px-2 py-1 rounded border border-border/40 bg-muted/10 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 placeholder:text-muted-foreground/30"
                  />
                  <span className="text-[12px] text-muted-foreground/35">Appears in PDF Test Parameters table and filename — for ISO 9001 / AQAP filing</span>
                </div>

                {/* Inputs row */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="text-[13px] font-semibold text-foreground uppercase tracking-wide block">
                      Target service life
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={50}
                        step={1}
                        value={plannerTargetYears}
                        onChange={e => setPlannerTargetYears(e.target.value)}
                        className="w-16 px-2 py-0.5 rounded border border-border/40 bg-muted/10 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
                      />
                      <span className="text-xs text-muted-foreground/50">yr</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[13px] font-semibold text-foreground uppercase tracking-wide block">
                      Max test duration
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={365}
                        step={1}
                        value={plannerMaxDays}
                        onChange={e => setPlannerMaxDays(e.target.value)}
                        className="w-16 px-2 py-0.5 rounded border border-border/40 bg-muted/10 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
                      />
                      <span className="text-xs text-muted-foreground/50">days</span>
                    </div>
                  </div>
                </div>

                {/* Oven temp selector */}
                <div>
                  <span className="text-[13px] font-semibold text-foreground uppercase tracking-wide block mb-1.5">
                    Oven temperatures
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {STANAG_TEST_TEMPS.map(({ temp, protocols }) => {
                      const active = plannerSelectedTemps.has(temp);
                      const isMil = protocols.includes("MIL-PRF-10547");
                      const isNato = protocols.includes("STANAG 4110");
                      return (
                        <button
                          key={temp}
                          onClick={() =>
                            setPlannerSelectedTemps(prev => {
                              const next = new Set(prev);
                              if (next.has(temp)) next.delete(temp);
                              else next.add(temp);
                              return next;
                            })
                          }
                          className={cn(
                            "flex items-center gap-1 px-2 py-0.5 rounded border text-xs transition-colors",
                            active
                              ? "bg-primary/10 border-primary/40 text-primary font-semibold"
                              : "bg-muted/10 border-border/30 text-muted-foreground/60 hover:border-primary/20 hover:text-foreground/70",
                          )}
                        >
                          {temp}°C
                          {isNato && (
                            <span className="text-[11px] font-bold text-sky-500/80 uppercase tracking-tight">
                              NATO
                            </span>
                          )}
                          {isMil && (
                            <span className="text-[11px] font-bold text-orange-500/80 uppercase tracking-tight">
                              MIL
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Results */}
                {ageing.mode === "stabiliser_arrhenius_blend" && effectiveBlendKinetics && (
                  <p className="text-[12px] text-blue-600/70 dark:text-blue-400/60 leading-snug bg-blue-500/5 border border-blue-500/15 rounded px-2 py-1.5">
                    Effective Eₐ / ln(A) back-calculated from blended service-life predictions at 25 °C and 50 °C.
                    Acceleration factors are representative of the blend; validate with isothermal storage data.
                  </p>
                )}
                {ageing.mode === "stabiliser_arrhenius_blend" && !effectiveBlendKinetics && (
                  <p className="text-[12px] text-amber-600/80 dark:text-amber-400/70 leading-snug bg-amber-500/5 border border-amber-500/20 rounded px-2 py-1.5">
                    ⚠ Could not derive effective kinetics: the 50 °C service life must be shorter than the
                    25 °C service life for a valid Arrhenius fit. Check the blend composition or the backend
                    predictions — the planner cannot run without a physically consistent two-point pair.
                  </p>
                )}
                {!activeKinetics && ageing.mode !== "stabiliser_arrhenius_blend" && (
                  <p className="text-xs text-muted-foreground/50 italic">
                    Client-side kinetics not available for this stabiliser — planner requires Eₐ / ln(A) data.
                  </p>
                )}
                {activeKinetics && plannerMatrix && plannerMatrix.rows.length === 0 && (
                  <p className="text-xs text-muted-foreground/50 italic">
                    Select at least one oven temperature higher than the current storage temperature ({selectedTemp} °C).
                  </p>
                )}
                {plannerMatrix && plannerMatrix.rows.length > 0 && (
                  <>
                    <p className="text-[13px] text-foreground leading-snug">
                      Simulating{" "}
                      <strong className="text-foreground/70">{plannerTargetYears} yr</strong> at{" "}
                      {selectedTemp} °C → target depletion{" "}
                      <strong className="text-foreground/70">
                        {plannerMatrix.depletionAtTarget.toFixed(1)} %
                      </strong>.{" "}
                      <span className="text-emerald-600/70 dark:text-emerald-400/70 font-medium">✓</span>
                      {" "}= feasible within {plannerMaxDays} days.
                      Infeasible rows show partial equivalence achieved in max duration.
                    </p>

                    <div className="overflow-x-auto rounded border border-border/30">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-muted/15 border-b border-border/30">
                            <th className="text-left px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">
                              Temp
                            </th>
                            <th className="text-left px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">
                              Protocol
                            </th>
                            <th className="text-right px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">
                              Accel.
                            </th>
                            <th className="text-right px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">
                              Duration
                            </th>
                            <th className="text-right px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">
                              Equiv. storage
                            </th>
                            <th className="text-right px-2.5 py-1.5 font-semibold text-foreground uppercase text-[12px] tracking-wide whitespace-nowrap">
                              Depletion
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/20">
                          {plannerMatrix.rows.map(row => (
                            <tr
                              key={row.temp}
                              className={cn(
                                "transition-colors hover:bg-muted/5",
                                !row.feasible && "opacity-60",
                              )}
                            >
                              <td className="px-2.5 py-1.5 font-mono font-semibold text-foreground/80 whitespace-nowrap">
                                {row.temp} °C
                                {row.feasible && (
                                  <span className="ml-1 text-emerald-500 dark:text-emerald-400 font-bold">✓</span>
                                )}
                              </td>
                              <td className="px-2.5 py-1.5">
                                {row.protocols.length === 0 ? (
                                  <span className="text-muted-foreground/30">—</span>
                                ) : (
                                  <div className="flex gap-1 flex-wrap">
                                    {row.protocols.includes("STANAG 4110") && (
                                      <span className="px-1 py-0 rounded text-[11px] font-bold bg-sky-500/10 border border-sky-500/25 text-sky-600 dark:text-sky-400 uppercase">
                                        STANAG
                                      </span>
                                    )}
                                    {row.protocols.includes("MIL-PRF-10547") && (
                                      <span className="px-1 py-0 rounded text-[11px] font-bold bg-orange-500/10 border border-orange-500/25 text-orange-600 dark:text-orange-400 uppercase">
                                        MIL
                                      </span>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="px-2.5 py-1.5 text-right font-mono text-foreground/70 whitespace-nowrap">
                                {row.accelFactor.toFixed(1)}×
                              </td>
                              <td
                                className={cn(
                                  "px-2.5 py-1.5 text-right font-mono font-semibold whitespace-nowrap",
                                  row.feasible
                                    ? "text-foreground/80"
                                    : "text-rose-500/70 dark:text-rose-400/70",
                                )}
                              >
                                {row.t_actual_days < 1
                                  ? `${(row.t_actual_days * 24).toFixed(1)} h`
                                  : `${row.t_actual_days.toFixed(1)} d`}
                                {!row.feasible && (
                                  <span className="text-[12px] text-muted-foreground/40 ml-1">
                                    / {row.t_full_days.toFixed(0)} d needed
                                  </span>
                                )}
                              </td>
                              <td className="px-2.5 py-1.5 text-right font-mono text-foreground/60 whitespace-nowrap">
                                {_fmtYears(row.equivYrs)}
                              </td>
                              <td
                                className={cn(
                                  "px-2.5 py-1.5 text-right font-mono font-semibold whitespace-nowrap",
                                  row.depletionAtEnd >= 80
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-foreground/70",
                                )}
                              >
                                {row.depletionAtEnd.toFixed(1)} %
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <p className="text-[12px] text-muted-foreground/40 leading-snug">
                      Equivalence: k(T<sub>acc</sub>)·t<sub>acc</sub> = k(T<sub>storage</sub>)·t<sub>service</sub> (Arrhenius, first-order).{" "}
                      Storage: {selectedTemp} °C. Stabiliser: {ageing.stabiliser_name ?? "unknown"}.{" "}
                      Eₐ = {activeKinetics ? (activeKinetics.ea / 1000).toFixed(0) : "??"} kJ mol⁻¹
                      {effectiveBlendKinetics ? " (effective, blend-derived)" : ""}.
                    </p>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (!activeKinetics || !plannerMatrix) return;
                          setShowMatrixPreview(true);
                        }}
                        className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-border/40 bg-muted/10 hover:bg-muted/20 text-muted-foreground/70 hover:text-foreground/80 transition-colors"
                      >
                        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                        </svg>
                        Preview
                      </button>
                      <button
                        onClick={() => {
                          if (!activeKinetics || !plannerMatrix) return;
                          downloadTestMatrixPDF({
                            formulationName: formulationName,
                            docReference: plannerDocRef || undefined,
                            stabiliserName: ageing.stabiliser_name ?? "Unknown",
                            ea_kJ_mol: activeKinetics.ea / 1000,
                            lnA: activeKinetics.lnA,
                            storageTempC: selectedTemp,
                            targetYears: parseFloat(plannerTargetYears),
                            maxDays: parseFloat(plannerMaxDays),
                            depletionAtTarget: plannerMatrix.depletionAtTarget,
                            rows: plannerMatrix.rows,
                            dataConfidence: activeKinetics.confidence,
                          });
                        }}
                        className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-border/40 bg-muted/10 hover:bg-muted/20 text-muted-foreground/70 hover:text-foreground/80 transition-colors"
                      >
                        <Download className="w-3 h-3" />
                        Download PDF
                      </button>
                    </div>

                    {/* Preview modal */}
                    {showMatrixPreview && activeKinetics && plannerMatrix && (
                      <TestMatrixPreviewModal
                        opts={{
                          formulationName: formulationName,
                          docReference: plannerDocRef || undefined,
                          stabiliserName: ageing.stabiliser_name ?? "Unknown",
                          ea_kJ_mol: activeKinetics.ea / 1000,
                          lnA: activeKinetics.lnA,
                          storageTempC: selectedTemp,
                          targetYears: parseFloat(plannerTargetYears),
                          maxDays: parseFloat(plannerMaxDays),
                          depletionAtTarget: plannerMatrix.depletionAtTarget,
                          rows: plannerMatrix.rows,
                          dataConfidence: activeKinetics.confidence,
                        }}
                        onClose={() => setShowMatrixPreview(false)}
                      />
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Disclaimer */}
          <div className="px-2.5 py-1.5 bg-amber-500/8 border border-amber-500/20 rounded text-xs text-amber-700/80 dark:text-amber-400/70 leading-snug flex items-start gap-1.5 mb-2">
            <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Screening estimates only.</strong> First-order single-component model;
              real formulations show multi-step degradation. Does not account for moisture, UV,
              mechanical stress or acid catalysis. Validate with STANAG 4110 / MIL-PRF-10547
              thermal ageing tests before any storage decision.
            </span>
          </div>

          {/* References */}
          {(ageing.references ?? []).length > 0 && (
            <ul className="space-y-0.5">
              {(ageing.references ?? []).map((r, i) => (
                <li key={i} className="text-[13px] text-muted-foreground/40 leading-snug">• {r}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

// ── Parallel Coordinates Chart ────────────────────────────────────────────────

// Helper: render a parallel-coords axis label as SVG text with tspans so
// special symbols (subscripts, Greek letters, combining diacritics) match
// the chem-sym visual language without needing foreignObject.
function paraAxisLabel(x: number, y: number, fill: string, children: React.ReactNode) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={16} fill={fill} style={{ fontFamily: "inherit" }}>
      {children}
    </text>
  );
}

const PARA_AXES: Array<{
  key: CandidateMetricKey;
  label: string;
  svgLabel: (x: number, y: number, fill: string) => React.ReactElement;
  lo: number;
  hi: number;
}> = [
  {
    key: "isp_s",
    label: "Isp (s)",
    svgLabel: (x, y, fill) => paraAxisLabel(x, y, fill, <>
      <tspan fontWeight={700} fill={CHART_COLORS.isp}>I</tspan>
      <tspan fontSize={12} dy={5} fontWeight={600} fill={CHART_COLORS.isp}>sp</tspan>
      <tspan dy={-3} fill={fill}> (s)</tspan>
    </>),
    lo: 180, hi: 320,
  },
  {
    key: "c_star_m_s",
    label: "c* (m/s)",
    svgLabel: (x, y, fill) => paraAxisLabel(x, y, fill, <>
      <tspan fontWeight={700} fill={CHART_COLORS.cstar}>c*</tspan>
      <tspan fill={fill}> (m/s)</tspan>
    </>),
    lo: 1200, hi: 1700,
  },
  {
    key: "density_g_cm3",
    label: "ρ (g/cm³)",
    svgLabel: (x, y, fill) => paraAxisLabel(x, y, fill, <>
      <tspan fontWeight={700} fill="hsl(100 0% 50%)">ρ</tspan>
      <tspan fill={fill}> (g/cm³)</tspan>
    </>),
    lo: 1.2, hi: 2.2,
  },
  {
    key: "impact_j",
    label: "Impact (J)",
    svgLabel: (x, y, fill) => paraAxisLabel(x, y, fill, <>Impact (J)</>),
    lo: 0, hi: 100,
  },
  {
    key: "burn_rate_mm_s",
    label: "ṙ (mm/s)",
    svgLabel: (x, y, fill) => paraAxisLabel(x, y, fill, <>
      <tspan fontWeight={700} fill={CHART_COLORS.burnRate}>ṙ</tspan>
      <tspan fill={fill}> (mm/s)</tspan>
    </>),
    lo: 0, hi: 25,
  },
];

const PARA_COLORS = [
  "hsl(var(--primary))",
  "hsl(220 75% 60%)",
  "hsl(160 65% 45%)",
  "hsl(280 65% 65%)",
  "hsl(38 90% 50%)",
  "hsl(0 70% 60%)",
  "hsl(190 70% 50%)",
  "hsl(300 55% 60%)",
  "hsl(100 55% 45%)",
  "hsl(30 80% 50%)",
];

function ParallelCoordsChart({
  candidates,
  selectedRank,
  onSelect,
}: {
  candidates: OptimizationCandidate[];
  selectedRank: number | null;
  onSelect: (rank: number) => void;
}) {
  if (!candidates.length) return null;

  const W = 720; const H = 380;
  const PAD = { top: 22, bottom: 62, left: 40, right: 28 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;

  const activeAxes = PARA_AXES.filter(ax =>
    candidates.some(c => c[ax.key] != null && (c[ax.key] as number) > 0),
  );
  if (activeAxes.length < 2) return null;

  const axisX = activeAxes.map((_, i) =>
    PAD.left + (i / (activeAxes.length - 1)) * innerW,
  );

  function norm(val: number | null, lo: number, hi: number) {
    if (val == null) return 0.5;
    return Math.max(0, Math.min(1, (val - lo) / (hi - lo)));
  }

  function yCoord(val: number | null, ax: typeof PARA_AXES[number]) {
    return PAD.top + (1 - norm(val, ax.lo, ax.hi)) * innerH;
  }

  function pointsStr(c: OptimizationCandidate) {
    return activeAxes
      .map((ax, i) => `${axisX[i]},${yCoord(c[ax.key], ax)}`)
      .join(" ");
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      style={{ maxHeight: H + 30, display: "block" }}
    >
      {/* Axes */}
      {activeAxes.map((ax, i) => (
        <g key={ax.key}>
          <line
            x1={axisX[i]} y1={PAD.top}
            x2={axisX[i]} y2={PAD.top + innerH}
            stroke="hsl(var(--border) / 0.6)" strokeWidth={1}
          />
          {ax.svgLabel(axisX[i], H - 10, "hsl(var(--foreground) / 0.8)")}
          <text x={axisX[i]} y={PAD.top - 4} textAnchor="middle" fontSize={12} fill="hsl(var(--foreground) / 0.55)">↑hi</text>
        </g>
      ))}
      {/* Polylines — render unselected first, then selected on top */}
      {[...candidates].reverse().map((c, _) => {
        const isSelected = selectedRank === c.rank;
        const color = PARA_COLORS[(c.rank - 1) % PARA_COLORS.length];
        return (
          <polyline
            key={c.rank}
            points={pointsStr(c)}
            fill="none"
            stroke={color}
            strokeWidth={isSelected ? 2.5 : 1.2}
            opacity={isSelected ? 1.0 : 0.45}
            style={{ cursor: "pointer" }}
            onClick={() => onSelect(c.rank)}
          />
        );
      })}
      {/* Dots at intersections for selected */}
      {selectedRank != null && (() => {
        const c = candidates.find(x => x.rank === selectedRank);
        if (!c) return null;
        const color = PARA_COLORS[(c.rank - 1) % PARA_COLORS.length];
        return activeAxes.map((ax, i) => (
          <circle
            key={ax.key}
            cx={axisX[i]}
            cy={yCoord(c[ax.key], ax)}
            r={3} fill={color} stroke="hsl(var(--background))" strokeWidth={1}
          />
        ));
      })()}
    </svg>
  );
}

// ── Optimizer Panel ────────────────────────────────────────────────────────────

const OPTIMIZER_OBJECTIVES = [
  { id: "maximize_isp",         label: "Maximize Specific Impulse (Isp)" },
  { id: "minimize_sensitivity", label: "Minimize Sensitivity (maximize impact threshold)" },
  { id: "maximize_burn_rate",   label: "Maximize Burn Rate" },
  { id: "maximize_burn_time",   label: "Maximize Burn Time (ρ / r proxy)" },
  { id: "maximize_c_star",      label: "Maximize Characteristic Velocity (c*)" },
  { id: "maximize_density",     label: "Maximize Propellant Density" },
  { id: "weighted_multi",       label: "Weighted Multi-Objective" },
];

const CONSTRAINT_TYPES = [
  { id: "max_fraction",   label: "Max component fraction (%)" },
  { id: "min_fraction",   label: "Min component fraction (%)" },
  { id: "min_isp",        label: "Min Isp (s)" },
  { id: "min_impact_j",   label: "Min impact sensitivity (J)" },
  { id: "min_burn_rate",  label: "Min burn rate (mm/s @ P)" },
  { id: "max_burn_rate",  label: "Max burn rate (mm/s @ P)" },
];

// ── Custom dropdown that renders JSX labels (native <option> cannot hold JSX) ──

interface SymbolSelectOption {
  id: string;
  label: React.ReactNode;
}

function SymbolSelect({
  value,
  onChange,
  options,
  className,
}: {
  value: string;
  onChange: (id: string) => void;
  options: SymbolSelectOption[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const selected = options.find(o => o.id === value);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        className="w-full flex items-center justify-between gap-1 px-2 py-1.5 bg-background border border-border/60 rounded-lg text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 text-left"
      >
        <span className="flex-1 truncate">{selected?.label ?? value}</span>
        <ChevronDown className={cn("w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0 transition-transform duration-150", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute z-50 top-full mt-1 left-0 right-0 min-w-[180px] bg-popover border border-border/60 rounded-lg shadow-lg overflow-auto max-h-60 py-0.5">
          {options.map(o => (
            <button
              key={o.id}
              type="button"
              onClick={() => { onChange(o.id); setOpen(false); }}
              className={cn(
                "w-full flex items-center gap-1 px-2.5 py-1.5 text-xs text-left hover:bg-accent transition-colors whitespace-nowrap",
                o.id === value && "bg-accent/60 font-medium",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Options with JSX symbol labels for the two SymbolSelect dropdowns
const OPTIMIZER_OBJECTIVES_OPTIONS: SymbolSelectOption[] = [
  { id: "maximize_isp",         label: <>Maximize <ISp /></> },
  { id: "minimize_sensitivity", label: <>Minimize Sensitivity (impact threshold)</> },
  { id: "maximize_burn_rate",   label: <>Maximize <BurnRate /></> },
  { id: "maximize_burn_time",   label: <>Maximize Burn Time (ρ / r proxy)</> },
  { id: "maximize_c_star",      label: <>Maximize <CStar /></> },
  { id: "maximize_density",     label: <>Maximize Propellant <Density /></> },
  { id: "weighted_multi",       label: <>Weighted Multi-Objective</> },
];

const CONSTRAINT_TYPES_OPTIONS: SymbolSelectOption[] = [
  { id: "max_fraction",   label: <>Max component fraction (%)</> },
  { id: "min_fraction",   label: <>Min component fraction (%)</> },
  { id: "min_isp",        label: <>Min <ISp /> (s)</> },
  { id: "min_impact_j",   label: <>Min impact sensitivity (J)</> },
  { id: "min_burn_rate",  label: <>Min <BurnRate /> (mm/s @ P)</> },
  { id: "max_burn_rate",  label: <>Max <BurnRate /> (mm/s @ P)</> },
];

// ── Optimizer component pool presets ─────────────────────────────────────────
interface PoolPreset {
  id: string;
  label: string;
  description: string;
  rows: OptimizerPoolRow[];
}

const POOL_PRESETS: PoolPreset[] = [
  {
    id: "composite",
    label: "Composite (AP/HTPB)",
    description: "Standard composite solid propellant — AP oxidiser, HTPB binder, aluminium fuel",
    rows: [
      { component: "Ammonium perchlorate", role: "oxidiser",   min_fraction: "60", max_fraction: "80", mass_fraction: "" },
      { component: "HTPB",                 role: "binder",     min_fraction: "8",  max_fraction: "20", mass_fraction: "" },
      { component: "Aluminum",             role: "fuel",       min_fraction: "10", max_fraction: "22", mass_fraction: "" },
      { component: "Iron oxide",           role: "burn_rate_modifier", min_fraction: "0", max_fraction: "2", mass_fraction: "" },
    ],
  },
  {
    id: "double_base",
    label: "Double-Base (NC/NG)",
    description: "Classic double-base propellant — nitrocellulose matrix with nitroglycerin plasticiser",
    rows: [
      { component: "Nitrocellulose",  role: "binder",       min_fraction: "40", max_fraction: "75", mass_fraction: "" },
      { component: "Nitroglycerin",   role: "plasticiser",  min_fraction: "20", max_fraction: "45", mass_fraction: "" },
      { component: "DPA",             role: "stabiliser",   min_fraction: "0",  max_fraction: "3",  mass_fraction: "" },
      { component: "DBP",             role: "plasticiser",  min_fraction: "0",  max_fraction: "10", mass_fraction: "" },
    ],
  },
  {
    id: "advanced",
    label: "Advanced Energetic (GAP/CL-20)",
    description: "High-performance formulation — GAP energetic binder, CL-20 filler, TMETN/BTTN plasticisers",
    rows: [
      { component: "GAP",    role: "binder",       min_fraction: "15", max_fraction: "35", mass_fraction: "" },
      { component: "CL-20",  role: "filler",       min_fraction: "40", max_fraction: "65", mass_fraction: "" },
      { component: "TMETN",  role: "plasticiser",  min_fraction: "5",  max_fraction: "20", mass_fraction: "" },
      { component: "BTTN",   role: "plasticiser",  min_fraction: "0",  max_fraction: "15", mass_fraction: "" },
      { component: "DINA",   role: "plasticiser",  min_fraction: "0",  max_fraction: "10", mass_fraction: "" },
      { component: "TAGN",   role: "oxidiser",     min_fraction: "0",  max_fraction: "15", mass_fraction: "" },
    ],
  },
  {
    id: "rdx_htpb",
    label: "RDX/HTPB (PBX-type)",
    description: "Polymer-bonded explosive formulation — RDX high-energy filler, HTPB binder, plasticiser",
    rows: [
      { component: "RDX",        role: "filler",      min_fraction: "60", max_fraction: "80", mass_fraction: "" },
      { component: "HTPB",       role: "binder",      min_fraction: "8",  max_fraction: "20", mass_fraction: "" },
      { component: "DOA",        role: "plasticiser", min_fraction: "2",  max_fraction: "10", mass_fraction: "" },
      { component: "Iron oxide", role: "burn_rate_modifier", min_fraction: "0", max_fraction: "2", mass_fraction: "" },
    ],
  },
  {
    id: "lova",
    label: "LOVA (Low-Vulnerability)",
    description: "Low-vulnerability gun propellant — RDX/HTPB/TMETN for cannon and artillery applications",
    rows: [
      { component: "RDX",   role: "filler",      min_fraction: "55", max_fraction: "76", mass_fraction: "" },
      { component: "HTPB",  role: "binder",      min_fraction: "8",  max_fraction: "16", mass_fraction: "" },
      { component: "TMETN", role: "plasticiser", min_fraction: "8",  max_fraction: "20", mass_fraction: "" },
      { component: "DPA",   role: "stabiliser",  min_fraction: "0",  max_fraction: "2",  mass_fraction: "" },
    ],
  },
  {
    id: "triple_base",
    label: "Triple-Base (NC/NG/NQ)",
    description: "Triple-base gun propellant — nitrocellulose, nitroglycerin, and nitroguanidine for reduced flash/smoke",
    rows: [
      { component: "Nitrocellulose",  role: "binder",      min_fraction: "20", max_fraction: "45", mass_fraction: "" },
      { component: "Nitroglycerin",   role: "plasticiser", min_fraction: "15", max_fraction: "30", mass_fraction: "" },
      { component: "Nitroguanidine",  role: "filler",      min_fraction: "25", max_fraction: "55", mass_fraction: "" },
      { component: "DPA",             role: "stabiliser",  min_fraction: "0",  max_fraction: "2",  mass_fraction: "" },
      { component: "DBP",             role: "plasticiser", min_fraction: "0",  max_fraction: "5",  mass_fraction: "" },
    ],
  },
  {
    id: "black_powder",
    label: "Black Powder (KNO₃/C/S)",
    description: "Classic black powder — potassium nitrate oxidiser, charcoal fuel, sulfur",
    rows: [
      { component: "Potassium nitrate", role: "oxidiser", min_fraction: "68", max_fraction: "78", mass_fraction: "" },
      { component: "Carbon",            role: "fuel",     min_fraction: "10", max_fraction: "18", mass_fraction: "" },
      { component: "Sulfur",            role: "fuel",     min_fraction: "8",  max_fraction: "14", mass_fraction: "" },
    ],
  },
  {
    id: "hmx_htpb",
    label: "HMX/HTPB (High-Performance Rocket)",
    description: "High-energy rocket propellant — HMX filler, HTPB binder, aluminium fuel",
    rows: [
      { component: "HMX",   role: "filler",   min_fraction: "50", max_fraction: "70", mass_fraction: "" },
      { component: "HTPB",  role: "binder",   min_fraction: "8",  max_fraction: "18", mass_fraction: "" },
      { component: "Aluminum", role: "fuel",  min_fraction: "8",  max_fraction: "20", mass_fraction: "" },
      { component: "Ammonium perchlorate", role: "oxidiser", min_fraction: "5", max_fraction: "20", mass_fraction: "" },
    ],
  },
  {
    id: "an_htpb",
    label: "AN/HTPB (Smokeless Rocket)",
    description: "Reduced-smoke propellant — ammonium nitrate oxidiser, HTPB binder, minimum-signature",
    rows: [
      { component: "Ammonium nitrate", role: "oxidiser",          min_fraction: "60", max_fraction: "80", mass_fraction: "" },
      { component: "HTPB",             role: "binder",            min_fraction: "10", max_fraction: "20", mass_fraction: "" },
      { component: "Aluminum",         role: "fuel",              min_fraction: "0",  max_fraction: "10", mass_fraction: "" },
      { component: "Copper chromite",  role: "burn_rate_modifier", min_fraction: "0", max_fraction: "3",  mass_fraction: "" },
    ],
  },
];

const OPTIMIZER_EXPORT_COL_SESSION_KEY = "optimizer_export_cols_v1";

const STATIC_EXPORT_COLS: { key: string; label: string }[] = [
  { key: "rank",            label: "Rank" },
  { key: "score",           label: "Score" },
  { key: "isp_s",           label: "Isp (s)" },
  { key: "c_star_m_s",      label: "c* (m/s)" },
  { key: "t_flame_k",       label: "Flame Temp (K)" },
  { key: "density_g_cm3",   label: "Density (g/cm³)" },
  { key: "impact_j",        label: "Impact (J)" },
  { key: "friction_n",      label: "Friction (N)" },
  { key: "burn_rate_mm_s",  label: "Burn Rate (mm/s)" },
  { key: "burn_time_proxy", label: "Burn Time Proxy" },
];

const DEFAULT_EXPORT_COLS = new Set([
  "rank", "score", "isp_s", "c_star_m_s", "density_g_cm3", "impact_j", "burn_rate_mm_s",
]);

function loadExportCols(): Set<string> {
  try {
    const raw = sessionStorage.getItem(OPTIMIZER_EXPORT_COL_SESSION_KEY);
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch {}
  return new Set(DEFAULT_EXPORT_COLS);
}

function saveExportCols(cols: Set<string>) {
  try {
    sessionStorage.setItem(OPTIMIZER_EXPORT_COL_SESSION_KEY, JSON.stringify(Array.from(cols)));
  } catch {}
}

function OptimizerPanel({
  onUseComposition,
  existingRows,
}: {
  onUseComposition: (rows: CompositionRow[]) => void;
  existingRows: CompositionRow[];
}) {
  const initialPool = useMemo<OptimizerPoolRow[]>(() => {
    const valid = existingRows.filter(r => r.component.trim());
    if (valid.length >= 2) {
      return valid.map(r => ({
        component: r.component,
        role: r.role,
        min_fraction: "0",
        max_fraction: "100",
        mass_fraction: "",
      }));
    }
    return [
      { component: "Ammonium perchlorate", role: "oxidiser", min_fraction: "0", max_fraction: "80", mass_fraction: "" },
      { component: "HTPB",                 role: "binder",   min_fraction: "5", max_fraction: "30", mass_fraction: "" },
      { component: "Aluminum",             role: "fuel",     min_fraction: "0", max_fraction: "25", mass_fraction: "" },
    ];
  }, []);

  const [pool, setPool] = useState<OptimizerPoolRow[]>(initialPool);
  const [objective, setObjective] = useState("maximize_isp");
  const [constraints, setConstraints] = useState<OptimizerConstraintRow[]>([]);
  const [propellantClass, setPropellantClass] = useState("composite");
  const [chamberPressureMpa, setChamberPressureMpa] = useState("7.0");
  const [weights, setWeights] = useState({ isp: 50, sensitivity: 25, density: 15, burn_rate: 10 });
  const [optimizerMethod, setOptimizerMethod] = useState("grid_slsqp");
  const [nInitialPoints, setNInitialPoints] = useState("50");
  const [populationSize, setPopulationSize] = useState("60");
  const [nGenerations, setNGenerations] = useState("40");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedRank, setSelectedRank] = useState<number | null>(null);
  const [progress, setProgress] = useState<{ evaluated: number; feasible: number; top_score: number | null } | null>(null);
  const [selectedExportCols, setSelectedExportCols] = useState<Set<string>>(loadExportCols);
  const [showColPicker, setShowColPicker] = useState(false);
  const [allowPinnedFractions, setAllowPinnedFractions] = useState(false);

  const maxPoolSize = optimizerMethod === "grid_slsqp" ? 8 : 12;

  function addPoolRow() {
    if (pool.length >= maxPoolSize) return;
    setPool(p => [...p, { component: "", role: "oxidiser", min_fraction: "0", max_fraction: "100", mass_fraction: "" }]);
  }

  function removePoolRow(i: number) {
    setPool(p => p.filter((_, j) => j !== i));
  }

  function updatePoolRow(i: number, field: keyof OptimizerPoolRow, value: string) {
    setPool(p => p.map((r, j) => j === i ? { ...r, [field]: value } : r));
  }

  function addConstraint() {
    if (constraints.length >= 3) return;
    setConstraints(c => [...c, { type: "max_fraction", component: "", value: "", pressure_mpa: "" }]);
  }

  function removeConstraint(i: number) {
    setConstraints(c => c.filter((_, j) => j !== i));
  }

  function updateConstraint(i: number, field: keyof OptimizerConstraintRow, value: string) {
    setConstraints(c => c.map((r, j) => j === i ? { ...r, [field]: value } : r));
  }

  async function handleRun() {
    const validPool = pool.filter(r => r.component.trim());
    if (validPool.length < 2) {
      setError("Add at least 2 components to the pool.");
      return;
    }
    if (validPool.length > maxPoolSize) {
      setError(
        optimizerMethod === "grid_slsqp"
          ? `Grid sweep supports up to 8 components. Switch the Method to Bayesian or Genetic to use up to 12.`
          : `Too many components (${validPool.length}). Maximum is ${maxPoolSize} for the current method.`
      );
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    setSelectedRank(null);
    setProgress(null);

    const poolPayload = validPool.map(r => {
      const pinRaw = (r.mass_fraction ?? "").trim();
      const pinVal = pinRaw !== "" ? parseFloat(pinRaw) : NaN;
      const hasPinVal = !isNaN(pinVal) && pinVal >= 0 && pinVal <= 100;
      return {
        component: r.component.trim(),
        role: r.role,
        min_fraction: Math.max(0, Math.min(1, parseFloat(r.min_fraction || "0") / 100)),
        max_fraction: Math.max(0, Math.min(1, parseFloat(r.max_fraction || "100") / 100)),
        ...(hasPinVal ? { mass_fraction: Math.max(0, Math.min(1, pinVal / 100)) } : {}),
      };
    });

    const constraintsPayload = constraints
      .filter(c => c.value.trim())
      .map(c => {
        const val = parseFloat(c.value);
        const needsFrac = c.type === "max_fraction" || c.type === "min_fraction";
        const hasPressure = c.type === "min_burn_rate" || c.type === "max_burn_rate";
        const parsedP = parseFloat(c.pressure_mpa);
        return {
          type: c.type,
          component: c.component.trim() || undefined,
          value: needsFrac ? val / 100 : val,
          ...(hasPressure && !isNaN(parsedP) && parsedP > 0 ? { pressure_mpa: parsedP } : {}),
        };
      });

    const weightsPayload = objective === "weighted_multi"
      ? {
          isp:         weights.isp / 100,
          sensitivity: weights.sensitivity / 100,
          density:     weights.density / 100,
          burn_rate:   weights.burn_rate / 100,
        }
      : undefined;

    const parsedPc = parseFloat(chamberPressureMpa);

    try {
      const parsedNInitial = parseInt(nInitialPoints) || 50;
      const parsedPopSize  = parseInt(populationSize) || 60;
      const parsedNGen     = parseInt(nGenerations) || 40;

      const estimatedEvals =
        optimizerMethod === "grid_slsqp" ? 5000
        : optimizerMethod === "bayesian" ? Math.max(parsedNInitial + 200, 300)
        : parsedPopSize * parsedNGen;
      const msPerEval = optimizerMethod === "bayesian" ? 200 : 20;
      const timeoutMs = Math.max(60_000, estimatedEvals * msPerEval + 30_000);

      const resp = await fetchWithRetry(
        "/api/ballistics/optimize/stream",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            pool: poolPayload,
            objective,
            weights: weightsPayload,
            constraints: constraintsPayload,
            propellant_class: propellantClass,
            chamber_pressure_mpa: isNaN(parsedPc) || parsedPc <= 0 ? 7.0 : parsedPc,
            top_n: 10,
            method: optimizerMethod,
            n_initial_points: Math.max(10, Math.min(500, parsedNInitial)),
            population_size:  Math.max(10, Math.min(300, parsedPopSize)),
            n_generations:    Math.max(5,  Math.min(200, parsedNGen)),
          }),
        },
        (attempt, max) => setError(`Engine warming up — retrying (${attempt}/${max})…`),
      );

      if (!resp.ok || !resp.body) {
        const err = await resp.json().catch(() => ({}));
        throw new Error((err as { detail?: string; message?: string }).detail ?? (err as { message?: string }).message ?? `HTTP ${resp.status}`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          let event: any;
          try { event = JSON.parse(line.slice(6)); } catch { continue; }
          if (event.type === "progress") {
            setProgress({ evaluated: event.evaluated, feasible: event.feasible, top_score: event.top_score ?? null });
          } else if (event.type === "result") {
            const data: OptimizeResult = {
              candidates:   event.candidates,
              n_evaluated:  event.n_evaluated,
              n_feasible:   event.n_feasible,
              objective:    event.objective,
              provenance:   event.provenance,
              note:         event.note ?? null,
              before_after: event.before_after ?? null,
            };
            setResult(data);
            if (data.candidates.length > 0) setSelectedRank(1);
          } else if (event.type === "error") {
            throw new Error(event.message ?? "Optimizer error");
          }
        }
      }
    } catch (e: any) {
      setError(e?.message ?? "Optimizer request failed");
    } finally {
      setLoading(false);
      setProgress(null);
    }
  }

  function handleUse(candidate: OptimizationCandidate) {
    const rows: CompositionRow[] = candidate.composition.map(c => ({
      component: c.component,
      role: c.role,
      mass_fraction: (c.mass_fraction * 100).toFixed(1),
    }));
    onUseComposition(rows);
  }

  function toggleExportCol(key: string) {
    setSelectedExportCols(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      saveExportCols(next);
      return next;
    });
  }

  function handleExportCSV() {
    if (!result || result.candidates.length === 0) return;
    setShowColPicker(false);

    function csvField(value: string | number): string {
      const s = String(value);
      if (s.includes(",") || s.includes('"') || s.includes("\n")) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    }

    const allComponents = Array.from(
      new Set(result.candidates.flatMap(c => c.composition.map(x => x.component)))
    );

    type ColDef = { key: string; header: string; getValue: (c: OptimizationCandidate, fracMap: Record<string, number>) => string | number };

    const allColDefs: ColDef[] = [
      { key: "rank",            header: "rank",            getValue: c => c.rank },
      { key: "score",           header: "score",           getValue: c => c.score.toFixed(6) },
      ...allComponents.map(comp => ({
        key: `${comp}_frac`,
        header: `${comp}_frac`,
        getValue: (_c: typeof result.candidates[0], fracMap: Record<string, number>) => (fracMap[comp] ?? 0).toFixed(6),
      })),
      { key: "isp_s",           header: "isp_delivered_s",                getValue: c => c.isp_s != null ? c.isp_s.toFixed(2) : "" },
      { key: "c_star_m_s",      header: "characteristic_velocity_m_s",    getValue: c => c.c_star_m_s != null ? c.c_star_m_s.toFixed(2) : "" },
      { key: "t_flame_k",       header: "flame_temperature_K",            getValue: c => c.t_flame_k != null ? c.t_flame_k.toFixed(1) : "" },
      { key: "density_g_cm3",   header: "density_g_cm3",                  getValue: c => c.density_g_cm3 != null ? c.density_g_cm3.toFixed(4) : "" },
      { key: "impact_j",        header: "impact_sensitivity_J",           getValue: c => c.impact_j != null ? c.impact_j.toFixed(2) : "" },
      { key: "friction_n",      header: "friction_sensitivity_N",         getValue: c => c.friction_n != null ? c.friction_n.toFixed(2) : "" },
      { key: "burn_rate_mm_s",  header: "burn_rate_mm_s",                 getValue: c => c.burn_rate_mm_s != null ? c.burn_rate_mm_s.toFixed(3) : "" },
      { key: "burn_time_proxy", header: "burn_time_proxy",                getValue: c => c.burn_time_proxy != null ? c.burn_time_proxy.toFixed(4) : "" },
    ];

    const activeCols = allColDefs.filter(col => selectedExportCols.has(col.key));
    if (activeCols.length === 0) {
      toast.warning("No columns selected. Use the Columns picker to choose at least one column to export.");
      setShowColPicker(true);
      return;
    }

    const header = activeCols.map(col => col.header);
    const rows = result.candidates.map(c => {
      const fracMap = Object.fromEntries(c.composition.map(x => [x.component, x.mass_fraction]));
      return activeCols.map(col => col.getValue(c, fracMap));
    });

    const csvContent = [header, ...rows]
      .map(row => row.map(csvField).join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
    const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, "");
    a.download = `doe_${objective}_${dateStr}_${timeStr}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  const selectedCandidate = result?.candidates.find(c => c.rank === selectedRank) ?? null;

  return (
    <div className="space-y-4">
      {/* Component Pool */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-[13px] font-semibold uppercase tracking-wider text-foreground/70">
            Component Pool
          </label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAllowPinnedFractions(v => !v)}
              title={allowPinnedFractions ? "Hide pin-fraction controls" : "Show pin-fraction controls (fix a component at an exact wt%)"}
              className={`text-xs px-2 py-0.5 rounded border font-medium transition-all normal-case ${allowPinnedFractions ? "bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-400" : "border-border/50 text-muted-foreground/50 hover:text-muted-foreground/80"}`}
            >
              Pin%
            </button>
            <button
              onClick={addPoolRow}
              disabled={pool.length >= maxPoolSize}
              className="text-xs text-primary/70 hover:text-primary transition-colors font-medium disabled:opacity-30"
            >
              + Add component
            </button>
          </div>
        </div>

        {/* Preset selector */}
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          <span className="text-xs text-muted-foreground/50 mr-0.5">Presets:</span>
          {POOL_PRESETS.map(preset => (
            <button
              key={preset.id}
              title={preset.description}
              onClick={() => setPool(preset.rows.map(r => ({ ...r })))}
              className="text-xs px-2 py-0.5 rounded-full border border-border/50 bg-muted/20 hover:bg-primary/10 hover:border-primary/40 hover:text-primary transition-colors font-medium text-foreground/60"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="border border-border/50 rounded-lg overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-muted/20 border-b border-border/40">
                <th className="text-left px-3 py-1.5 text-xs font-bold text-foreground uppercase">Component</th>
                <th className="text-left px-2 py-1.5 text-xs font-bold text-foreground uppercase">Role</th>
                <th className="text-left px-2 py-1.5 text-xs font-bold text-foreground uppercase">Min%</th>
                <th className="text-left px-2 py-1.5 text-xs font-bold text-foreground uppercase">Max%</th>
                {allowPinnedFractions && (
                  <th className="text-left px-2 py-1.5 text-xs font-bold text-amber-600" title="Pin this component to an exact mass fraction (%). Leave blank to let the optimiser decide freely.">Pin%</th>
                )}
                <th className="px-2 py-1.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20">
              {pool.map((row, i) => (
                <tr key={i} className="hover:bg-muted/5">
                  <td className="px-3 py-1">
                    <IngredientCombobox
                      value={row.component}
                      onChange={val => updatePoolRow(i, "component", val)}
                      onPick={ing => {
                        const role = categoryToRole(ing.category);
                        setPool(p => p.map((r, j) => j === i ? { ...r, component: ing.name, role } : r));
                      }}
                      placeholder="e.g. Ammonium perchlorate"
                    />
                  </td>
                  <td className="px-2 py-1">
                    <select
                      value={row.role}
                      onChange={e => updatePoolRow(i, "role", e.target.value)}
                      className="bg-transparent text-foreground focus:outline-none text-xs"
                    >
                      {ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r] ?? r}</option>)}
                    </select>
                  </td>
                  <td className="px-2 py-1">
                    <input
                      type="number" min={0} max={100} step={1}
                      value={row.min_fraction}
                      onChange={e => updatePoolRow(i, "min_fraction", e.target.value)}
                      className="w-10 bg-transparent font-mono text-foreground focus:outline-none text-xs"
                    />
                  </td>
                  <td className="px-2 py-1">
                    <input
                      type="number" min={0} max={100} step={1}
                      value={row.max_fraction}
                      onChange={e => updatePoolRow(i, "max_fraction", e.target.value)}
                      className="w-10 bg-transparent font-mono text-foreground focus:outline-none text-xs"
                    />
                  </td>
                  {allowPinnedFractions && (
                    <td className="px-2 py-1">
                      <input
                        type="number" min={0} max={100} step={0.1}
                        value={row.mass_fraction ?? ""}
                        placeholder="—"
                        onChange={e => updatePoolRow(i, "mass_fraction", e.target.value)}
                        className={`w-12 bg-transparent font-mono focus:outline-none text-xs ${(row.mass_fraction ?? "").trim() !== "" ? "text-amber-400 font-semibold" : "text-muted-foreground/40"}`}
                      />
                    </td>
                  )}
                  <td className="px-2 py-1 text-right">
                    {pool.length > 2 && (
                      <button onClick={() => removePoolRow(i)} className="text-muted-foreground/40 hover:text-red-500 transition-colors text-xs">✕</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground/40 mt-1">Min/Max are search bounds (%). {allowPinnedFractions && <><span className="text-amber-500/60 font-medium">Pin%</span> fixes a component at an exact fraction — leave blank to let the optimiser decide freely. </>}Toggle <span className="text-amber-500/60 font-medium">Pin%</span> above to enable per-component fraction pinning. Components below 0.01% are excluded from results. {optimizerMethod !== "grid_slsqp" && <span className="text-primary/60">Up to 12 components with Bayesian / Genetic.</span>}</p>
      </div>
      {/* Method */}
      <div>
        <label className="text-[13px] font-semibold uppercase tracking-wider text-foreground/70 mb-1 block">Method</label>
        <select
          value={optimizerMethod}
          onChange={e => setOptimizerMethod(e.target.value)}
          className="w-full px-2 py-1.5 bg-background border border-border/60 rounded-lg text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="grid_slsqp">Grid sweep + SLSQP (up to 8 components)</option>
          <option value="bayesian">Bayesian GP-UCB (up to 12 components)</option>
          <option value="genetic">Genetic algorithm (up to 12 components)</option>
        </select>
      </div>
      {/* Bayesian parameters */}
      {optimizerMethod === "bayesian" && (
        <div className="px-3 py-2 bg-muted/5 border border-border/30 rounded-lg">
          <p className="text-xs text-muted-foreground/60 font-semibold uppercase tracking-wider mb-2">Bayesian Parameters</p>
          <div className="flex items-center gap-4">
            <div>
              <label className="text-xs text-muted-foreground/50">Initial random points</label>
              <input
                type="number" min={10} max={500} step={10}
                value={nInitialPoints}
                onChange={e => setNInitialPoints(e.target.value)}
                className="w-20 mt-0.5 block px-2 py-1 border border-border/40 bg-background rounded text-xs font-mono text-foreground focus:outline-none"
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground/40 mt-1.5">GP surrogate with UCB acquisition. Total budget ≈ initial + 200 evaluations.</p>
        </div>
      )}
      {/* Genetic parameters */}
      {optimizerMethod === "genetic" && (
        <div className="px-3 py-2 bg-muted/5 border border-border/30 rounded-lg">
          <p className="text-xs text-muted-foreground/60 font-semibold uppercase tracking-wider mb-2">Genetic Parameters</p>
          <div className="flex items-center gap-4">
            <div>
              <label className="text-xs text-muted-foreground/50">Population size</label>
              <input
                type="number" min={10} max={300} step={10}
                value={populationSize}
                onChange={e => setPopulationSize(e.target.value)}
                className="w-20 mt-0.5 block px-2 py-1 border border-border/40 bg-background rounded text-xs font-mono text-foreground focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground/50">Generations</label>
              <input
                type="number" min={5} max={200} step={5}
                value={nGenerations}
                onChange={e => setNGenerations(e.target.value)}
                className="w-20 mt-0.5 block px-2 py-1 border border-border/40 bg-background rounded text-xs font-mono text-foreground focus:outline-none"
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground/40 mt-1.5">Tournament selection + simplex crossover + Dirichlet mutation. Total budget ≈ population × generations.</p>
        </div>
      )}
      {/* Objective */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[13px] font-semibold uppercase tracking-wider text-foreground/70 mb-1 block">Objective</label>
          <SymbolSelect
            value={objective}
            onChange={setObjective}
            options={OPTIMIZER_OBJECTIVES_OPTIONS}
          />
        </div>
        <div>
          <label className="text-[13px] font-semibold uppercase tracking-wider text-foreground/70 mb-1 block">Propellant Class</label>
          <select
            value={propellantClass}
            onChange={e => setPropellantClass(e.target.value)}
            className="w-full px-2 py-1.5 bg-background border border-border/60 rounded-lg text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="composite">Composite (AP/HTPB)</option>
            <option value="double_base">Double-base (NC/NG)</option>
            <option value="rdx">RDX-based</option>
            <option value="hmx">HMX-based</option>
          </select>
        </div>
      </div>
      {/* Weighted multi objective weights */}
      {objective === "weighted_multi" && (
        <div className="px-3 py-2 bg-muted/5 border border-border/30 rounded-lg space-y-2">
          <p className="text-xs text-muted-foreground/60 font-semibold uppercase tracking-wider">Weight allocation (must sum to 100)</p>
          <div className="grid grid-cols-4 gap-2">
            {(["isp", "sensitivity", "density", "burn_rate"] as const).map(k => {
              const weightLabel: Record<typeof k, React.ReactNode> = {
                isp:         <ISp />,
                sensitivity: <>Sensitivity</>,
                density:     <Density />,
                burn_rate:   <BurnRate />,
              };
              return (
              <div key={k}>
                <label className="text-xs text-muted-foreground/50 capitalize">{weightLabel[k]}</label>
                <input
                  type="number" min={0} max={100} step={5}
                  value={weights[k]}
                  onChange={e => setWeights(w => ({ ...w, [k]: parseInt(e.target.value) || 0 }))}
                  className="w-full mt-0.5 px-2 py-1 border border-border/40 bg-background rounded text-xs font-mono text-foreground focus:outline-none"
                />
              </div>
              );
            })}
          </div>
        </div>
      )}
      {/* Chamber Pressure */}
      <div>
        <label className="text-[13px] font-semibold uppercase tracking-wider text-foreground/70 mb-1 block">
          Chamber Pressure (MPa)
        </label>
        <input
          type="number" min="0.1" max="500" step="0.5"
          value={chamberPressureMpa}
          onChange={e => setChamberPressureMpa(e.target.value)}
          className="w-32 px-2 py-1.5 bg-background border border-border/60 rounded-lg text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>
      {/* Constraints */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-[13px] font-semibold uppercase tracking-wider text-foreground/70">
            Constraints <span className="text-muted-foreground/40 font-normal">(up to 3)</span>
          </label>
          {constraints.length < 3 && (
            <button onClick={addConstraint} className="text-xs text-primary/70 hover:text-primary transition-colors font-medium">
              + Add constraint
            </button>
          )}
        </div>
        {constraints.length === 0 && (
          <p className="text-xs text-muted-foreground/40 italic">No constraints — full composition space explored.</p>
        )}
        <div className="space-y-2">
          {constraints.map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <SymbolSelect
                value={c.type}
                onChange={val => updateConstraint(i, "type", val)}
                options={CONSTRAINT_TYPES_OPTIONS}
                className="flex-1"
              />
              {(c.type === "max_fraction" || c.type === "min_fraction") && (
                <IngredientCombobox
                  value={c.component}
                  onChange={val => updateConstraint(i, "component", val)}
                  placeholder="Component"
                  className="w-28"
                  inputClassName="w-full px-2 py-1 bg-background border border-border/50 rounded text-xs text-foreground focus:outline-none placeholder:text-muted-foreground/35"
                />
              )}
              <input
                type="number"
                value={c.value}
                onChange={e => updateConstraint(i, "value", e.target.value)}
                placeholder="Value"
                className="w-20 px-2 py-1 bg-background border border-border/50 rounded text-xs font-mono text-foreground focus:outline-none placeholder:text-muted-foreground/35"
              />
              {(c.type === "min_burn_rate" || c.type === "max_burn_rate") && (
                <input
                  type="number"
                  value={c.pressure_mpa}
                  onChange={e => updateConstraint(i, "pressure_mpa", e.target.value)}
                  placeholder="P (MPa)"
                  className="w-20 px-2 py-1 bg-background border border-border/50 rounded text-xs font-mono text-foreground focus:outline-none placeholder:text-muted-foreground/35"
                />
              )}
              <button onClick={() => removeConstraint(i)} className="text-muted-foreground/40 hover:text-red-500 transition-colors text-xs">✕</button>
            </div>
          ))}
        </div>
      </div>
      {/* Run button */}
      <button
        onClick={handleRun}
        disabled={loading || pool.filter(r => r.component.trim()).length < 2}
        className={cn(
          "w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all",
          !loading && pool.filter(r => r.component.trim()).length >= 2
            ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
            : "bg-muted text-muted-foreground/40 cursor-not-allowed",
        )}
      >
        {loading
          ? <><Loader2 className="w-4 h-4 animate-spin" />Running optimiser…</>
          : <><Sliders className="w-4 h-4" />Run Composition Optimiser</>}
      </button>
      {/* Live progress while optimiser is running */}
      {loading && (
        <div className="space-y-1.5 px-1">
          <div className="w-full h-1.5 bg-muted/30 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary/70 rounded-full transition-all duration-300"
              style={{ width: progress ? `${Math.min(100, (progress.evaluated / (optimizerMethod === "grid_slsqp" ? 5000 : optimizerMethod === "bayesian" ? Math.max((parseInt(nInitialPoints) || 50) + 200, 300) : (parseInt(populationSize) || 60) * (parseInt(nGenerations) || 40))) * 100).toFixed(1)}%` : "0%" }}
            />
          </div>
          <div className="flex items-center justify-between text-xs font-mono text-muted-foreground/55">
            {progress ? (
              <>
                <span>
                  <span className="text-foreground/70 font-semibold">{progress.evaluated.toLocaleString()}</span>
                  {" evaluated"}
                </span>
                <span className="flex items-center gap-2">
                  <span>
                    <span className="text-emerald-500/80 font-semibold">{progress.feasible.toLocaleString()}</span>
                    {" feasible"}
                  </span>
                  {progress.top_score !== null && (
                    <span>
                      {"best "}
                      <span className="text-primary/80 font-semibold">{progress.top_score.toFixed(2)}</span>
                    </span>
                  )}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground/40">Starting {optimizerMethod === "bayesian" ? "Bayesian search" : optimizerMethod === "genetic" ? "genetic search" : "grid search"}…</span>
            )}
          </div>
        </div>
      )}
      {error && (
        <div className="flex items-start gap-2 px-3 py-2 bg-red-500/10 border border-red-500/30 rounded-lg">
          <AlertTriangle className="w-3.5 h-3.5 text-red-500 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-red-600/80">{error}</p>
        </div>
      )}
      {/* ── Results ── */}
      {result && result.candidates.length > 0 && (
        <div className="space-y-3">
          {/* Stats badge */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/25 rounded text-xs text-emerald-700 dark:text-emerald-400 font-mono">
              <Trophy className="w-2.5 h-2.5" />
              {result.candidates.length} candidates
            </span>
            <span className="text-xs text-muted-foreground/50 font-mono">
              {result.n_feasible} feasible · objective: {result.objective} · {result.provenance?.replace("optimizer_", "") ?? "grid_slsqp"}
            </span>
          </div>

          {/* Before / After comparison (shown when any component was pinned) */}
          {result.before_after && result.before_after.length > 0 && (
            <div className="border border-amber-500/25 bg-amber-500/5 rounded-lg overflow-hidden">
              <div className="px-3 py-1.5 border-b border-amber-500/20 flex items-center gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-500/80">Before / After — Equal-split baseline vs Rank-1 result</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-amber-500/15">
                      <th className="text-left px-3 py-1 text-xs font-semibold text-muted-foreground/50 uppercase">Component</th>
                      <th className="text-left px-2 py-1 text-xs font-semibold text-muted-foreground/50 uppercase">Role</th>
                      <th className="text-right px-3 py-1 text-xs font-semibold text-muted-foreground/50 uppercase">Before %</th>
                      <th className="text-right px-3 py-1 text-xs font-semibold text-amber-500/70 uppercase">After %</th>
                      <th className="text-right px-3 py-1 text-xs font-semibold text-muted-foreground/50 uppercase">Δ pp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/15">
                    {result.before_after.map((row, i) => {
                      const beforePct = (row.before_fraction * 100);
                      const afterPct  = (row.after_fraction  * 100);
                      const delta     = afterPct - beforePct;
                      return (
                        <tr key={i} className="hover:bg-muted/5">
                          <td className="px-3 py-1 font-medium text-foreground/80">{row.component}</td>
                          <td className="px-2 py-1 text-muted-foreground/50">{row.role}</td>
                          <td className="px-3 py-1 text-right font-mono text-muted-foreground/60">{beforePct.toFixed(1)}</td>
                          <td className="px-3 py-1 text-right font-mono font-semibold text-amber-400">{afterPct.toFixed(1)}</td>
                          <td className={`px-3 py-1 text-right font-mono text-xs ${Math.abs(delta) < 0.05 ? "text-muted-foreground/30" : delta > 0 ? "text-emerald-400" : "text-red-400"}`}>
                            {delta > 0.005 ? "+" : ""}{delta.toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Parallel coordinates chart */}
          <div className="bg-muted/5 border border-border/30 rounded-lg p-2 overflow-x-auto text-[28px] font-semibold text-center border-t-[color:var(--color-black)] border-r-[color:var(--color-black)] border-b-[color:var(--color-black)] border-l-[color:var(--color-black)]">
            <p className="text-xs text-foreground/70 font-semibold uppercase tracking-wider mb-2">Trade-off view — click a line to select</p>
            <ParallelCoordsChart
              candidates={result.candidates}
              selectedRank={selectedRank}
              onSelect={setSelectedRank}
            />
          </div>

          {/* Ranked table */}
          <div className="border border-border/50 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-muted/20 border-b border-border/40">
                    <th className="text-left px-2 py-1.5 text-xs font-semibold text-muted-foreground/60 uppercase whitespace-nowrap">#</th>
                    <th className="text-left px-2 py-1.5 text-xs font-semibold text-muted-foreground/60 uppercase whitespace-nowrap">Composition (top components)</th>
                    <th className="text-right px-2 py-1.5 text-xs font-semibold text-muted-foreground/60 uppercase whitespace-nowrap"><ISp /> (s)</th>
                    <th className="text-right px-2 py-1.5 text-xs font-semibold text-muted-foreground/60 uppercase whitespace-nowrap"><CStar /> (m/s)</th>
                    <th className="text-right px-2 py-1.5 text-xs font-semibold text-muted-foreground/60 uppercase whitespace-nowrap"><Density /> (g/cm³)</th>
                    <th className="text-right px-2 py-1.5 text-xs font-semibold text-muted-foreground/60 uppercase whitespace-nowrap">Impact (J)</th>
                    <th className="text-right px-2 py-1.5 text-xs font-semibold text-muted-foreground/60 uppercase whitespace-nowrap"><BurnRate /> (mm/s)</th>
                    <th className="px-2 py-1.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/20">
                  {result.candidates.map(c => {
                    const isSelected = selectedRank === c.rank;
                    const color = PARA_COLORS[(c.rank - 1) % PARA_COLORS.length];
                    const topComps = [...c.composition]
                      .sort((a, b) => b.mass_fraction - a.mass_fraction)
                      .slice(0, 3);
                    return (
                      <tr
                        key={c.rank}
                        onClick={() => setSelectedRank(c.rank)}
                        className={cn(
                          "cursor-pointer transition-colors",
                          isSelected ? "bg-primary/8" : "hover:bg-muted/10",
                        )}
                      >
                        <td className="px-2 py-1.5 whitespace-nowrap">
                          <span
                            className="inline-block w-2 h-2 rounded-full mr-1.5"
                            style={{ backgroundColor: color }}
                          />
                          <span className="font-mono font-bold text-foreground/70">{c.rank}</span>
                          {c.total_impulse_ns != null && c.total_impulse_ns > 0 && (() => {
                            const nfpa = impulsToNfpaClass(c.total_impulse_ns);
                            const rangeLabel = `${nfpa.minNs}–${nfpa.maxNs} N·s`;
                            return (
                              <span
                                className="inline-flex items-center px-1 py-0.5 ml-1.5 bg-sky-500/10 border border-sky-500/30 rounded text-[13px] font-bold font-mono text-sky-700 dark:text-sky-400 cursor-default leading-none align-middle"
                                title={`NFPA 1125 / NAR Class ${nfpa.letter}: ${rangeLabel} (total impulse ${c.total_impulse_ns.toFixed(0)} N·s)`}
                              >
                                Class {nfpa.letter}
                              </span>
                            );
                          })()}
                        </td>
                        <td className="px-2 py-1.5 max-w-[180px]">
                          <div className="flex flex-wrap gap-1">
                            {topComps.map((comp, ci) => (
                              <span key={ci} className="inline-block px-1 py-0.5 bg-muted/20 border border-border/30 rounded text-[13px] font-mono whitespace-nowrap">
                                {comp.component.split(" ").slice(-1)[0]} {(comp.mass_fraction * 100).toFixed(0)}%
                              </span>
                            ))}
                            {c.composition.length > 3 && (
                              <span className="text-[13px] text-muted-foreground/40">+{c.composition.length - 3}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono text-foreground/70">{c.isp_s?.toFixed(0) ?? "—"}</td>
                        <td className="px-2 py-1.5 text-right font-mono text-foreground/70">{c.c_star_m_s?.toFixed(0) ?? "—"}</td>
                        <td className="px-2 py-1.5 text-right font-mono text-foreground/70">{c.density_g_cm3?.toFixed(2) ?? "—"}</td>
                        <td className="px-2 py-1.5 text-right font-mono text-foreground/70">{c.impact_j?.toFixed(0) ?? "—"}</td>
                        <td className="px-2 py-1.5 text-right font-mono text-foreground/70">{c.burn_rate_mm_s?.toFixed(1) ?? "—"}</td>
                        <td className="px-2 py-1.5">
                          <button
                            onClick={e => { e.stopPropagation(); handleUse(c); }}
                            className="px-2 py-0.5 rounded text-xs bg-primary/10 border border-primary/25 text-primary hover:bg-primary/20 transition-colors font-medium whitespace-nowrap"
                          >
                            Use ↗
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Export CSV */}
          <div className="space-y-2">
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setShowColPicker(v => !v)}
                className={cn(
                  "flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
                  showColPicker
                    ? "bg-primary/10 border-primary/30 text-primary"
                    : "bg-muted/20 border-border/50 text-foreground/50 hover:bg-muted/40 hover:text-foreground/70"
                )}
                title="Choose which columns to include in the export"
              >
                <Sliders className="w-3 h-3" />
                Columns
                <span className={cn(
                  "inline-flex items-center justify-center min-w-[14px] h-[14px] px-1 rounded-full text-[9.5px] font-bold leading-none",
                  showColPicker ? "bg-primary/20 text-primary" : "bg-muted/50 text-foreground/50"
                )}>
                  {selectedExportCols.size}
                </span>
                {showColPicker ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />}
              </button>
              <button
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-muted/20 border border-border/50 text-foreground/60 hover:bg-muted/40 hover:text-foreground/80 transition-colors"
              >
                <Download className="w-3 h-3" />
                Export CSV
              </button>
            </div>

            {/* Column picker */}
            {showColPicker && result && result.candidates.length > 0 && (
              <div className="p-3 bg-muted/10 border border-border/40 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-foreground/50">
                    Columns to export
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const allComponents = Array.from(
                          new Set(result.candidates.flatMap(c => c.composition.map(x => x.component)))
                        );
                        const allKeys = new Set([
                          ...STATIC_EXPORT_COLS.map(c => c.key),
                          ...allComponents.map(comp => `${comp}_frac`),
                        ]);
                        setSelectedExportCols(allKeys);
                        saveExportCols(allKeys);
                      }}
                      className="text-[10.5px] text-primary/70 hover:text-primary transition-colors font-medium"
                    >
                      All
                    </button>
                    <button
                      onClick={() => {
                        const none = new Set<string>();
                        setSelectedExportCols(none);
                        saveExportCols(none);
                      }}
                      className="text-[10.5px] text-muted-foreground/50 hover:text-foreground/70 transition-colors font-medium"
                    >
                      None
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                  {/* Static metric columns */}
                  {STATIC_EXPORT_COLS.map(col => (
                    <label key={col.key} className="flex items-center gap-1.5 cursor-pointer group">
                      <input
                        type="checkbox"
                        checked={selectedExportCols.has(col.key)}
                        onChange={() => toggleExportCol(col.key)}
                        className="w-3 h-3 rounded accent-primary"
                      />
                      <span className="text-xs text-foreground/70 group-hover:text-foreground/90 transition-colors select-none">
                        {col.label}
                      </span>
                    </label>
                  ))}
                  {/* Dynamic composition fraction columns */}
                  {Array.from(
                    new Set(result.candidates.flatMap(c => c.composition.map(x => x.component)))
                  ).map(comp => {
                    const key = `${comp}_frac`;
                    return (
                      <label key={key} className="flex items-center gap-1.5 cursor-pointer group">
                        <input
                          type="checkbox"
                          checked={selectedExportCols.has(key)}
                          onChange={() => toggleExportCol(key)}
                          className="w-3 h-3 rounded accent-primary"
                        />
                        <span className="text-xs text-foreground/70 group-hover:text-foreground/90 transition-colors select-none font-mono">
                          {comp} (frac)
                        </span>
                      </label>
                    );
                  })}
                </div>
                {selectedExportCols.size === 0 && (
                  <p className="text-[10.5px] text-amber-500/80 mt-1.5">Select at least one column to export.</p>
                )}
              </div>
            )}
          </div>

          {/* Selected candidate detail */}
          {selectedCandidate && (
            <div className="px-3 py-2.5 bg-muted/5 border border-border/30 rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-foreground/70 uppercase tracking-wider">
                  Rank #{selectedCandidate.rank} — Full Composition
                </p>
                <button
                  onClick={() => handleUse(selectedCandidate)}
                  className="flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-primary/10 border border-primary/25 text-primary hover:bg-primary/20 transition-colors font-semibold"
                >
                  <Database className="w-2.5 h-2.5" /> Use this composition
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedCandidate.composition.map((comp, i) => (
                  <div
                    key={i}
                    className="px-2 py-1 bg-background border border-border/40 rounded text-xs font-mono whitespace-nowrap"
                  >
                    <span className="text-muted-foreground/60">{comp.role}: </span>
                    <span className="text-foreground/80 font-semibold">{comp.component}</span>
                    <span className="text-primary ml-1">{(comp.mass_fraction * 100).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Provenance note */}
          {result.note && (
            <p className="text-[10.5px] text-muted-foreground/40 leading-snug border-t border-border/20 pt-2">{result.note}</p>
          )}

          {/* Physics placeholder — shown when no candidate has CEA-based thermochemistry */}
          {result.candidates.every(c => !c.provenance_tc?.toLowerCase().includes("cea")) && (
            <div className="flex items-start gap-1.5 px-2.5 py-2 bg-muted/10 border border-border/30 rounded text-xs text-muted-foreground/50 leading-snug">
              <Info className="w-3 h-3 flex-shrink-0 mt-0.5 opacity-60" />
              <span>Detailed physics modeling not available for this query — results are based on literature estimates.</span>
            </div>
          )}
        </div>
      )}
      {result && result.candidates.length === 0 && (
        <div className="flex items-start gap-2 px-3 py-2 bg-amber-500/10 border border-amber-500/25 rounded-lg">
          <Info className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 dark:text-amber-400">
            No feasible candidates found. Try relaxing your constraints or adding more components to the pool.
          </p>
        </div>
      )}
    </div>
  );
}

// ── Details Drawer ────────────────────────────────────────────────────────────

function DetailsDrawer({
  physics,
  platform,
  onApplyOptimalOf,
  composition,
  formulationName,
}: {
  physics: PhysicsData;
  platform?: string;
  onApplyOptimalOf?: (optimalOf: number) => void;
  composition?: Array<{ component: string; mass_fraction: number }>;
  formulationName?: string;
}) {
  const [open, setOpen] = useState(false);
  const reg = physics.details?.regression_coefficients;
  const assumptions = physics.details?.ib_assumptions ?? [];
  const citations = physics.details?.citations ?? [];
  const ibTimeSeries = physics.details?.ib_time_series;

  const platformLabel = platform
    ? (PLATFORMS.find(p => p.id === platform)?.label ?? platform.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()))
    : null;

  return (
    <div className="border border-border/40 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-3 py-2 bg-muted/10 hover:bg-muted/15 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-foreground/80" />
          <span className="text-[13px] font-bold text-foreground">Physics Details</span>
          {platformLabel && (
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded border bg-primary/8 text-primary/70 border-primary/20">
              {platformLabel}
            </span>
          )}
        </div>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />}
      </button>
      {open && (
        <div className="px-3 py-3 border-t border-border/30 space-y-3">
          {/* Regression coefficients */}
          {reg && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-foreground mb-1.5">
                Vieille Burn-Rate Law  <span className="font-mono normal-case">r = a · P^n</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {reg.a != null && (
                  <div className="px-2 py-1 bg-sky-500/8 border border-sky-500/20 rounded text-xs font-mono">
                    a = <strong>{reg.a}</strong>
                  </div>
                )}
                {reg.n != null && (
                  <div className="px-2 py-1 bg-sky-500/8 border border-sky-500/20 rounded text-xs font-mono">
                    n = <strong>{reg.n}</strong>
                  </div>
                )}
                {reg.r2 != null && (
                  <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-xs font-mono">
                    R² = <strong>{reg.r2.toFixed(3)}</strong>
                  </div>
                )}
                {reg.law_form && (
                  <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-xs font-mono text-muted-foreground/60">
                    {reg.law_form}
                  </div>
                )}
              </div>
              {reg.reference && (
                <p className="text-xs text-muted-foreground/50 mt-1.5 leading-snug">{reg.reference}</p>
              )}
            </div>
          )}

          {/* Burn-rate curve overlay */}
          {reg && reg.a != null && reg.n != null && (
            <BurnRateCurveChart
              reg={reg}
              referenceLaw={physics.reference_law}
              provenanceTags={physics.provenance_tags}
              chamberPressureMpa={physics.details?.chamber_pressure_mpa}
              platform={platform}
            />
          )}

          {/* Isp vs O/F ratio sweep */}
          {physics.isp_of_curve && physics.isp_of_curve.curve.length > 0 && (
            <IspVsOfChart ispOfCurve={physics.isp_of_curve} onApplyOptimalOf={onApplyOptimalOf} />
          )}
          {physics.isp_of_curve && physics.isp_of_curve.curve.length === 0 && (
            <div className="flex items-start gap-1.5 px-2.5 py-2 bg-muted/10 border border-border/30 rounded text-xs text-muted-foreground/50 leading-snug">
              <Info className="w-3 h-3 flex-shrink-0 mt-0.5 opacity-60" />
              <span>
                {physics.isp_of_curve.note
                  ? physics.isp_of_curve.note
                  : "Detailed physics modeling not available for this query — results are based on literature estimates."}
              </span>
            </div>
          )}
          {physics.isp_of_curve && physics.isp_of_curve.curve.length > 0 && !physics.isp_of_curve.provenance?.toLowerCase().includes("cea") && (
            <div className="flex items-start gap-1.5 px-2.5 py-2 bg-muted/10 border border-border/30 rounded text-xs text-muted-foreground/50 leading-snug">
              <Info className="w-3 h-3 flex-shrink-0 mt-0.5 opacity-60" />
              <span>Detailed physics modeling not available for this query — results are based on literature estimates.</span>
            </div>
          )}
          {!physics.isp_of_curve && (
            <div className="flex items-start gap-1.5 px-2.5 py-2 bg-muted/10 border border-border/30 rounded text-xs text-muted-foreground/50 leading-snug">
              <Info className="w-3 h-3 flex-shrink-0 mt-0.5 opacity-60" />
              <span>Detailed physics modeling not available for this query — results are based on literature estimates.</span>
            </div>
          )}

          {/* ε sweep: delivered Isp vs nozzle expansion ratio (rocket/missile only) */}
          {(platform === "rocket" || platform === "missile") && physics.isp_eps_sweep && physics.isp_eps_sweep.curve.length > 0 && (
            <IspVsEpsChart ispEpsSweep={physics.isp_eps_sweep} />
          )}

          {/* Grain burn-back profile */}
          {physics.grain_profile && physics.grain_profile.points.length > 0 && (
            <AbVsWebChart grainProfile={physics.grain_profile} />
          )}

          {/* Detailed sensitivity section */}
          {physics.sensitivity && (
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-foreground mb-2 flex items-center gap-1.5">
                <ShieldAlert className="w-3 h-3" />
                Safety Screening — Threshold Detail
              </div>
              <div className="space-y-3">
                {(Object.keys(SENSITIVITY_THRESHOLDS) as SensMetric[]).map(k => {
                  const val =
                    k === "impact_j"         ? physics.sensitivity?.impact_j         :
                    k === "friction_n"       ? physics.sensitivity?.friction_n       :
                    k === "esd_mj"           ? physics.sensitivity?.esd_mj           :
                    k === "dsc_onset_c"      ? physics.sensitivity?.dsc_onset_c      :
                    k === "shelf_life_years" ? physics.sensitivity?.shelf_life_years : null;
                  if (val == null) return null;
                  const t = SENSITIVITY_THRESHOLDS[k];
                  const sev = getSeverity(k, val);
                  const thresholdBarPct = Math.min(100, Math.round((val / (t.green * 1.5)) * 100));
                  const greenPct  = Math.round((t.green  / (t.green * 1.5)) * 100);
                  const amberPct  = Math.round((t.amber  / (t.green * 1.5)) * 100);
                  const sevLabel  = sev === "green" ? t.greenLabel : sev === "amber" ? t.amberLabel : t.redLabel;
                  const sevCls    = { green: "text-emerald-600 dark:text-emerald-400", amber: "text-amber-600 dark:text-amber-400", red: "text-red-600 dark:text-red-400" }[sev];
                  const barFillCls = { green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-red-500" }[sev];
                  return (
                    <div key={k} title={t.tooltip}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-foreground/70">{t.label}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-foreground/80">
                            {Number.isInteger(val) ? val : val.toFixed(1)} {t.unit}
                          </span>
                          <span className={cn("text-xs font-semibold", sevCls)}>{sevLabel}</span>
                        </div>
                      </div>
                      {/* Threshold bar with zone markers */}
                      <div className="relative w-full h-2 bg-muted/30 rounded-full overflow-hidden">
                        <div className="absolute inset-0 flex">
                          <div className="bg-red-500/20" style={{ width: `${amberPct}%` }} />
                          <div className="bg-amber-500/20" style={{ width: `${greenPct - amberPct}%` }} />
                          <div className="flex-1 bg-emerald-500/20" />
                        </div>
                        <div
                          className={cn("absolute top-0 left-0 h-full rounded-full", barFillCls)}
                          style={{ width: `${thresholdBarPct}%` }}
                        />
                        <div className="absolute top-0 h-full w-0.5 bg-amber-500/60" style={{ left: `${amberPct}%` }} />
                        <div className="absolute top-0 h-full w-0.5 bg-emerald-500/60" style={{ left: `${greenPct}%` }} />
                      </div>
                      <div className="flex justify-between mt-0.5">
                        <span className="text-[13px] text-red-500/60">0</span>
                        <span className="text-[13px] text-amber-500/60">{t.amber} {t.unit}</span>
                        <span className="text-[13px] text-emerald-500/60">{t.green} {t.unit}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground/40 mt-2 leading-snug">
                Zone markers: red = sensitive, amber = moderate, green = insensitive.
                Sources: UN GHS · NATO AOP-7 · MIL-STD-1751A
              </p>
              <div className="mt-2 px-2.5 py-1.5 bg-amber-500/8 border border-amber-500/20 rounded text-xs text-amber-700/80 dark:text-amber-400/70 leading-snug flex items-start gap-1.5">
                <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>Screening estimates only — not validated test data.</strong> Values are derived from
                  open-literature component data (Cooper 1996, Akhavan 2011, NATO AOP-7).
                  Mandatory laboratory testing is required before any experimental work:
                  BAM drop-hammer, BAM friction, ESD, and DSC.
                </span>
              </div>
            </div>
          )}

          {/* Thermal kinetics panel — always shown when kinetics object is present */}
          {physics.kinetics && (
            <ThermalKineticsPanel kin={physics.kinetics} composition={composition} />
          )}

          {/* Shelf life & ageing ODE panel — always shown when ageing object is present */}
          {physics.ageing && (
            <ShelfLifePanel ageing={physics.ageing} formulationName={formulationName} />
          )}

          {/* IB model assumptions */}
          {assumptions.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-foreground mb-1.5">
                0-D IB Model Assumptions
              </div>
              <ul className="space-y-0.5">
                {assumptions.map((a, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground/60">
                    <span className="mt-0.5 w-1 h-1 rounded-full bg-amber-500/60 flex-shrink-0" />
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Thermochem note */}
          {physics.details?.thermochem_note && (
            <div className="px-2.5 py-2 bg-amber-500/8 border border-amber-500/20 rounded text-xs text-amber-700/80 dark:text-amber-400/80 leading-snug">
              {physics.details.thermochem_note}
            </div>
          )}

          {/* Isp correction loss breakdown */}
          {physics.details?.correction_breakdown != null && (() => {
            const cb = physics.details!.correction_breakdown!;
            const tm = physics.top_metrics ?? {};
            const ispTheor = tm.specific_impulse_s as number | null | undefined;
            const ispDel   = tm.isp_delivered_s   as number | null | undefined;
            const isRocketOrMissile = platform === "rocket" || platform === "missile";
            const rows: Array<{ label: string; pct: number | undefined; color: string }> = [
              { label: "Combustion efficiency loss", pct: cb.combustion_efficiency_loss_pct, color: "text-orange-500" },
              { label: "Two-phase Al₂O₃ drag loss",  pct: cb.two_phase_drag_loss_pct,        color: "text-amber-500" },
              ...(isRocketOrMissile ? [{ label: "Nozzle divergence loss", pct: cb.divergence_loss_pct, color: "text-yellow-500" }] : []),
              { label: "Wall heat loss",              pct: cb.heat_loss_pct,                  color: "text-rose-400" },
            ];
            return (
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-foreground mb-1.5">
                  Nozzle Loss Breakdown
                  {isRocketOrMissile && cb.nozzle_expansion_ratio != null && (
                    <span className="ml-1.5 font-mono font-normal text-foreground">
                      ε = {cb.nozzle_expansion_ratio.toFixed(1)}
                    </span>
                  )}
                </div>
                <div className="border border-border/40 rounded-lg overflow-hidden text-xs">
                  {/* Combustion efficiency factor header row */}
                  {cb.combustion_efficiency != null && (
                    <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-border/30 bg-muted/8">
                      <span className="text-muted-foreground/50 italic">ηc (combustion efficiency factor)</span>
                      <span className="font-mono text-muted-foreground/60">{cb.combustion_efficiency.toFixed(2)}</span>
                    </div>
                  )}
                  {rows.map((r, i) => r.pct != null && r.pct > 0 && (
                    <div key={i} className="flex items-center justify-between px-2.5 py-1.5 border-b border-border/30 last:border-0 hover:bg-muted/8">
                      <span className="text-muted-foreground/70">{r.label}</span>
                      <span className={`font-mono font-semibold ${r.color}`}>−{r.pct.toFixed(2)} %</span>
                    </div>
                  ))}
                  {cb.total_loss_pct != null && (
                    <div className="flex items-center justify-between px-2.5 py-1.5 bg-muted/15 font-semibold">
                      <span className="text-foreground/70">Total Isp reduction</span>
                      <span className="font-mono text-red-500/80">−{cb.total_loss_pct.toFixed(2)} %</span>
                    </div>
                  )}
                </div>
                {ispTheor != null && ispDel != null && (
                  <div className="mt-1.5 flex items-center gap-2 flex-wrap text-xs font-mono text-muted-foreground/60">
                    <span>{ispTheor.toFixed(0)} s <span className="text-muted-foreground/30">(theor.)</span></span>
                    <span className="text-muted-foreground/30">→</span>
                    <span className="font-semibold text-foreground/70">{ispDel.toFixed(0)} s <span className="font-normal text-muted-foreground/40">(delivered vac.)</span></span>
                    <span className="text-red-500/70">{cb.delta_isp_s != null ? `Δ = ${cb.delta_isp_s.toFixed(0)} s` : ""}</span>
                  </div>
                )}
                {/* Sea-level / altitude Isp comparison */}
                {(() => {
                  const ispSl    = physics.top_metrics?.isp_sl_s;
                  const altKm    = physics.top_metrics?.isp_sl_altitude_km;
                  const pAmbPa   = physics.top_metrics?.isp_sl_ambient_pa;
                  if (ispSl == null || ispDel == null) return null;
                  const altLabel = altKm == null || altKm === 0
                    ? "Sea level"
                    : altKm >= 80 ? "Vacuum" : `h = ${altKm.toFixed(1)} km`;
                  const pAmbKpa  = pAmbPa != null ? (pAmbPa / 1000).toFixed(1) : null;
                  const deltaSlVac = ispSl - ispDel;
                  return (
                    <div className="mt-2 border border-border/40 rounded-lg overflow-hidden text-xs">
                      <div className="px-2.5 py-1.5 bg-sky-500/5 border-b border-border/30 flex items-center gap-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-sky-600/70 dark:text-sky-400/70">
                          <ISp className="text-sky-600/70 dark:text-sky-400/70" /> vs Altitude Comparison
                        </span>
                        {pAmbKpa && (
                          <span className="text-xs font-mono text-muted-foreground/40">
                            (P_a = {pAmbKpa} kPa)
                          </span>
                        )}
                      </div>
                      <div className="divide-y divide-border/20">
                        <div className="flex items-center justify-between px-2.5 py-1.5 hover:bg-muted/8">
                          <div className="flex items-center gap-1.5">
                            <span className="text-muted-foreground/70">Vacuum <ISp className="text-muted-foreground/70" /> (delivered)</span>
                            <span
                              title="Delivered Isp in vacuum: no ambient back-pressure acts on the nozzle exit. This is the upper-bound performance at high altitude."
                              className="cursor-help text-[13px] px-1 py-0 rounded border bg-muted/20 border-border/30 text-muted-foreground/40"
                            >?</span>
                          </div>
                          <span className="font-mono font-semibold text-foreground/70">{ispDel.toFixed(0)} s</span>
                        </div>
                        <div className="flex items-center justify-between px-2.5 py-1.5 hover:bg-muted/8">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sky-600/80 dark:text-sky-400/80 font-medium">{altLabel} <ISp className="text-sky-600/80 dark:text-sky-400/80" /></span>
                            <span
                              title={`Effective Isp at ${altLabel.toLowerCase()} — ambient back-pressure (P_a) acts against the nozzle exit, reducing net thrust. Formula: Isp(h) = Isp_vac − P_a × ε × c* / (P_c × g₀). Source: Sutton RPE §3-3.`}
                              className="cursor-help text-[13px] px-1 py-0 rounded border bg-sky-500/10 border-sky-500/20 text-sky-600/60 dark:text-sky-400/50"
                            >?</span>
                          </div>
                          <span className="font-mono font-semibold text-sky-600/80 dark:text-sky-400/80">{ispSl.toFixed(0)} s</span>
                        </div>
                        {deltaSlVac !== 0 && (
                          <div className="flex items-center justify-between px-2.5 py-1.5 bg-muted/10">
                            <span className="text-muted-foreground/50 italic">Back-pressure penalty</span>
                            <span className="font-mono text-red-500/70">
                              {deltaSlVac < 0 ? `−${Math.abs(deltaSlVac).toFixed(0)} s` : `+${deltaSlVac.toFixed(0)} s`}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })()}

          {/* Charge / pressure info */}
          {(physics.details?.charge_mass_g != null || physics.details?.chamber_pressure_mpa != null) && (
            <div className="flex flex-wrap gap-2">
              {physics.details.charge_mass_g != null && (
                <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-xs font-mono text-muted-foreground/60">
                  Charge: <strong className="text-foreground/70">{physics.details.charge_mass_g} g</strong>
                </div>
              )}
              {physics.details.chamber_pressure_mpa != null && (
                <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-xs font-mono text-muted-foreground/60">
                  P_ref: <strong className="text-foreground/70">{physics.details.chamber_pressure_mpa} MPa</strong>
                </div>
              )}
            </div>
          )}

          {/* IB time-series charts — only renders when at least one dataset has data */}
          {ibTimeSeries && (ibTimeSeries.time_s?.length ?? 0) > 0 ? (
            <IBTimeSeriesCharts ts={ibTimeSeries} />
          ) : (
            <div className="flex items-start gap-1.5 px-2.5 py-2 bg-muted/10 border border-border/30 rounded text-xs text-muted-foreground/50 leading-snug">
              <Info className="w-3 h-3 flex-shrink-0 mt-0.5 opacity-60" />
              <span>
                {platformLabel
                  ? <>Time-series ballistic curves are not computed for <strong className="text-muted-foreground/70">{platformLabel}</strong> — they are only available for gun, artillery, and mortar platforms.</>
                  : "Time-series ballistic curves are only computed for gun, artillery, and mortar platforms."
                }
              </span>
            </div>
          )}

          {/* Citations */}
          {citations.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/50 mb-1">
                Calibration Data Citations
              </div>
              <ul className="space-y-1">
                {citations.map((c, i) => (
                  <li key={i} className="text-xs text-muted-foreground/50 leading-snug">• {c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Metric Cell ──────────────────────────────────────────────────────────────────

function MetricCell({
  label,
  value,
  badgeLabel,
  badgeColor,
  tooltip,
  valueExtra,
  warn,
}: {
  label: React.ReactNode;
  value: string;
  badgeLabel?: string;
  badgeColor?: string;
  tooltip?: string;
  valueExtra?: React.ReactNode;
  warn?: boolean;
}) {
  return (
    <div
      className={cn(
        "px-3 py-2.5 bg-muted/20 rounded-md text-center relative",
        warn
          ? "border-2 border-amber-400 dark:border-amber-500"
          : "border border-border/50",
      )}
      title={tooltip}
    >
      <p className="text-lg font-bold font-mono leading-tight flex items-center justify-center gap-1.5 flex-wrap">
        <span>{value}</span>
        {valueExtra}
      </p>
      <p className="text-sm text-muted-foreground leading-snug mt-0.5">
        {label}
        {badgeLabel && <ProvenanceBadge label={badgeLabel} color={badgeColor ?? "gray"} />}
      </p>
      {warn && (
        <span
          className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400 dark:bg-amber-500"
          aria-label="Out-of-range warning"
        />
      )}
    </div>
  );
}

// ── Safety Screening ─────────────────────────────────────────────────────────────

const SENSITIVITY_THRESHOLDS = {
  impact_j: {
    label: "Impact (BAM)",
    unit: "J",
    tooltip: "BAM drop-hammer impact sensitivity. UN GHS: < 25 J = sensitive; NATO AOP-7 insensitive ≥ 40 J.",
    green: 40,
    amber: 10,
    greenLabel: "Insensitive",
    amberLabel: "Moderate",
    redLabel: "Sensitive",
  },
  friction_n: {
    label: "Friction (BAM)",
    unit: "N",
    tooltip: "BAM friction sensitivity. NATO AOP-7: insensitive ≥ 160 N; very sensitive < 20 N.",
    green: 160,
    amber: 20,
    greenLabel: "Insensitive",
    amberLabel: "Moderate",
    redLabel: "Sensitive",
  },
  esd_mj: {
    label: "ESD",
    unit: "mJ",
    tooltip: "Electrostatic discharge sensitivity. Insensitive ≥ 100 mJ; sensitive < 10 mJ (MIL-STD-1751A).",
    green: 100,
    amber: 10,
    greenLabel: "Insensitive",
    amberLabel: "Moderate",
    redLabel: "Sensitive",
  },
  dsc_onset_c: {
    label: "DSC Onset",
    unit: "°C",
    tooltip: "Differential Scanning Calorimetry thermal onset temperature. < 180 °C = low stability; > 220 °C = good stability.",
    green: 220,
    amber: 180,
    greenLabel: "Stable",
    amberLabel: "Moderate",
    redLabel: "Unstable",
  },
  shelf_life_years: {
    label: "Shelf Life",
    unit: "yr",
    tooltip: "Estimated useful service life at standard ambient storage (~20 °C). > 15 yr = long; 8–15 yr = medium; < 8 yr = short. Derived from propellant class (NATO STANAG 4170 / MIL-HDBK-1907 guidance). Screening estimate only.",
    green: 15,
    amber: 8,
    greenLabel: "Long",
    amberLabel: "Medium",
    redLabel: "Short",
  },
} as const;

type SensMetric = keyof typeof SENSITIVITY_THRESHOLDS;

function getSeverity(metric: SensMetric, value: number): "green" | "amber" | "red" {
  const t = SENSITIVITY_THRESHOLDS[metric];
  if (value >= t.green) return "green";
  if (value >= t.amber) return "amber";
  return "red";
}

function SensitivityRow({ metric, value, rowLabel, tooltip, displayOverride }: { metric: SensMetric; value: number; rowLabel?: string; tooltip?: string; displayOverride?: string }) {
  const t = SENSITIVITY_THRESHOLDS[metric];
  const sev = getSeverity(metric, value);

  const sevCls = {
    green: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
    amber: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
    red:   "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
  }[sev];

  const barCls = {
    green: "bg-emerald-500",
    amber: "bg-amber-500",
    red:   "bg-red-500",
  }[sev];

  const sevLabel = sev === "green" ? t.greenLabel : sev === "amber" ? t.amberLabel : t.redLabel;
  const barPct = Math.min(100, Math.round((value / (t.green * 1.5)) * 100));
  const displayVal = displayOverride ?? (Number.isInteger(value) ? value : value.toFixed(1));

  return (
    <div className="flex items-center gap-2.5 py-0.5" title={tooltip ?? t.tooltip}>
      <div className="w-[96px] flex-shrink-0">
        <span className="text-xs text-foreground font-medium">{rowLabel ?? t.label}</span>
      </div>
      <div className="flex-1 h-2 bg-muted/30 rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full transition-all", barCls)} style={{ width: `${barPct}%` }} />
      </div>
      <span className="text-sm font-mono font-bold text-foreground w-[60px] text-right flex-shrink-0">
        {displayVal} <span className="text-xs font-normal text-muted-foreground/70">{t.unit}</span>
      </span>
      <span className={cn("text-xs font-semibold px-2 py-0.5 rounded border leading-none w-[68px] text-center flex-shrink-0", sevCls)}>
        {sevLabel}
      </span>
    </div>
  );
}

interface MeasuredSensValues {
  impact_j?: string;
  friction_n?: string;
  esd_mj?: string;
  dsc_onset_c?: string;
  testDate?: string;
  operator?: string;
}

const MEASURED_INPUT_FIELDS: Array<{
  key: keyof MeasuredSensValues;
  metric: SensMetric;
  label: string;
  unit: string;
  placeholder: string;
}> = [
  { key: "impact_j",    metric: "impact_j",    label: "Impact (BAM)", unit: "J",   placeholder: "e.g. 35" },
  { key: "friction_n",  metric: "friction_n",  label: "Friction (BAM)", unit: "N", placeholder: "e.g. 200" },
  { key: "esd_mj",      metric: "esd_mj",      label: "ESD",          unit: "mJ",  placeholder: "e.g. 150" },
  { key: "dsc_onset_c", metric: "dsc_onset_c", label: "DSC Onset",    unit: "°C",  placeholder: "e.g. 215" },
];

function formulationCompositionHash(
  composition: Array<{ component: string; mass_fraction: number }> | undefined
): string {
  if (!composition || composition.length === 0) return "empty";
  const canonical = [...composition]
    .sort((a, b) => a.component.localeCompare(b.component))
    .map(c => `${c.component.trim().toLowerCase()}:${c.mass_fraction.toFixed(6)}`)
    .join("|");
  let h = 5381;
  for (let i = 0; i < canonical.length; i++) {
    h = ((h << 5) + h) ^ canonical.charCodeAt(i);
    h = h >>> 0;
  }
  return h.toString(36);
}

function SafetyScreeningCard({
  formSensitivity,
  physicsSensitivity,
  physicsAgeing,
  sensTag,
  storageKey,
  storageConditions,
  degradationNotes,
  formulationLabel,
}: {
  formSensitivity?: Formulation["sensitivity"];
  physicsSensitivity?: PhysicsData["sensitivity"];
  physicsAgeing?: PhysicsData["ageing"];
  sensTag?: ProvenanceTag;
  storageKey: string;
  storageConditions?: string | null;
  degradationNotes?: string | null;
  formulationLabel?: string;
}) {
  const [showInput, setShowInput] = useState(false);
  const [measured, setMeasured] = useState<MeasuredSensValues>(() => {
    try {
      const raw = localStorage.getItem(`safety-measured-${storageKey}`);
      return raw ? (JSON.parse(raw) as MeasuredSensValues) : {};
    } catch {
      return {};
    }
  });

  function updateMeasured(key: keyof MeasuredSensValues, val: string) {
    setMeasured(prev => {
      const next = { ...prev, [key]: val };
      try { localStorage.setItem(`safety-measured-${storageKey}`, JSON.stringify(next)); } catch {}
      return next;
    });
  }

  const merged: Partial<Record<SensMetric, number>> = {};
  const impact   = physicsSensitivity?.impact_j   ?? formSensitivity?.impact_j;
  const friction = physicsSensitivity?.friction_n  ?? formSensitivity?.friction_n;
  const esd      = physicsSensitivity?.esd_mj      ?? formSensitivity?.esd_mj;
  if (impact   != null) merged.impact_j          = impact;
  if (friction != null) merged.friction_n        = friction;
  if (esd      != null) merged.esd_mj            = esd;
  if (physicsSensitivity?.dsc_onset_c      != null) merged.dsc_onset_c      = physicsSensitivity.dsc_onset_c;
  if (physicsSensitivity?.shelf_life_years != null) merged.shelf_life_years = physicsSensitivity.shelf_life_years;

  if (Object.keys(merged).length === 0) return null;

  const sevs = (Object.entries(merged) as [SensMetric, number][]).map(([k, v]) => getSeverity(k, v));
  const overallSev: "green" | "amber" | "red" =
    sevs.includes("red") ? "red" : sevs.includes("amber") ? "amber" : "green";

  const headerTextCls = { green: "text-emerald-600 dark:text-emerald-400", amber: "text-amber-600 dark:text-amber-400", red: "text-red-600 dark:text-red-400" }[overallSev];
  const borderCls     = { green: "border-emerald-500/20", amber: "border-amber-500/20", red: "border-red-500/20" }[overallSev];
  const bgCls         = { green: "bg-emerald-500/5",      amber: "bg-amber-500/5",      red: "bg-red-500/5"      }[overallSev];
  const overallLabel  = { green: "Low Risk",              amber: "Moderate Risk",        red: "Elevated Risk"     }[overallSev];

  const hasMeasuredEntry = MEASURED_INPUT_FIELDS.some(f => (measured[f.key] ?? "").trim() !== "");

  function downloadCSV() {
    const dateStr = new Date().toISOString().slice(0, 10);
    const safeName = (formulationLabel ?? "Formulation").replace(/[^a-zA-Z0-9_-]/g, "_");
    const filename = `Safety_Screening_${safeName}_${dateStr}.csv`;

    const rows: string[][] = [["Metric", "Estimated", "Measured", "Delta (%)", "Status"]];

    for (const field of MEASURED_INPUT_FIELDS) {
      const t = SENSITIVITY_THRESHOLDS[field.metric];
      const estimatedVal = merged[field.metric];
      if (estimatedVal == null) continue;

      const rawMeasured = (measured[field.key] ?? "").trim();
      const measuredVal = rawMeasured !== "" && Number.isFinite(parseFloat(rawMeasured))
        ? parseFloat(rawMeasured)
        : null;

      const deltaPct = measuredVal != null && estimatedVal !== 0
        ? (((measuredVal - estimatedVal) / estimatedVal) * 100).toFixed(1)
        : "";

      const statusVal = measuredVal ?? estimatedVal;
      const sev = getSeverity(field.metric, statusVal);
      const status = sev === "green" ? t.greenLabel : sev === "amber" ? t.amberLabel : t.redLabel;

      const metricLabel = `${t.label} (${t.unit})`;

      rows.push([
        metricLabel,
        estimatedVal.toString(),
        measuredVal != null ? measuredVal.toString() : "",
        deltaPct,
        status,
      ]);
    }

    const csvContent = rows
      .map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className={cn("border rounded-lg overflow-hidden", borderCls)}>
      {/* Header */}
      <div className={cn("flex items-center justify-between px-3 py-2", bgCls)}>
        <div className="flex items-center gap-2">
          <ShieldAlert className={cn("w-3.5 h-3.5 flex-shrink-0", headerTextCls)} />
          <span className="text-sm font-semibold text-foreground">Safety Screening</span>
          {hasMeasuredEntry && (
            <ProvenanceBadge label="Lab data" color="green" />
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className={cn("text-xs font-bold tracking-wide", headerTextCls)}>{overallLabel}</span>
          {hasMeasuredEntry && (
            <button
              onClick={downloadCSV}
              title="Download CSV report"
              className="flex items-center gap-1 text-xs font-semibold text-muted-foreground/60 hover:text-foreground/80 border border-border/40 hover:border-border/70 rounded px-1.5 py-0.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-2.5 h-2.5" />
              Export CSV
            </button>
          )}
          <button
            onClick={() => setShowInput(v => !v)}
            className="text-xs font-semibold text-muted-foreground/60 hover:text-foreground/80 border border-border/40 hover:border-border/70 rounded px-1.5 py-0.5 transition-colors whitespace-nowrap"
          >
            {showInput ? "Hide inputs" : hasMeasuredEntry ? "Edit measured" : "Add measured values"}
          </button>
        </div>
      </div>

      {/* Measured value input form */}
      {showInput && (
        <div className="px-3 pt-2.5 pb-2 border-b border-border/30 bg-muted/10">
          <p className="text-xs text-muted-foreground/60 mb-2 leading-snug">
            Enter your measured lab values below. They will be stored in the browser and displayed alongside the screening estimates.
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            {MEASURED_INPUT_FIELDS.map(field => (
              <div key={field.key} className="flex items-center gap-1.5">
                <label className="text-xs text-muted-foreground/70 w-[76px] flex-shrink-0">{field.label}</label>
                <div className="flex items-center flex-1 border border-border/50 rounded bg-background/60 px-1.5 py-0.5 gap-1 min-w-0">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={measured[field.key] ?? ""}
                    onChange={e => updateMeasured(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className="text-xs font-mono w-full bg-transparent focus:outline-none text-foreground placeholder:text-muted-foreground/35"
                  />
                  <span className="text-xs text-muted-foreground/50 flex-shrink-0">{field.unit}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-muted-foreground/70 w-[76px] flex-shrink-0">Test date</label>
              <div className="flex items-center flex-1 border border-border/50 rounded bg-background/60 px-1.5 py-0.5 min-w-0">
                <input
                  type="date"
                  value={measured.testDate ?? ""}
                  onChange={e => updateMeasured("testDate", e.target.value)}
                  className="text-xs font-mono w-full bg-transparent focus:outline-none text-foreground placeholder:text-muted-foreground/35"
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-muted-foreground/70 w-[76px] flex-shrink-0">Operator</label>
              <div className="flex items-center flex-1 border border-border/50 rounded bg-background/60 px-1.5 py-0.5 min-w-0">
                <input
                  type="text"
                  value={measured.operator ?? ""}
                  onChange={e => updateMeasured("operator", e.target.value)}
                  placeholder="e.g. J. Smith"
                  className="text-xs w-full bg-transparent focus:outline-none text-foreground placeholder:text-muted-foreground/35"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Metric rows */}
      <div className="px-3 py-2.5 space-y-2.5">
        {(Object.keys(SENSITIVITY_THRESHOLDS) as SensMetric[]).map(k => {
          const CALIB_CAP = 30;
          if (merged[k] == null) return null;
          const estimatedVal = merged[k]!;

          const inputField = MEASURED_INPUT_FIELDS.find(f => f.metric === k);
          const rawMeasured = inputField ? (measured[inputField.key] ?? "").trim() : "";
          const parsedMeasured = rawMeasured !== "" ? parseFloat(rawMeasured) : null;
          const measuredVal = parsedMeasured != null && Number.isFinite(parsedMeasured) ? parsedMeasured : null;

          if (measuredVal == null) {
            if (k === "shelf_life_years" && physicsAgeing?.mission_profile_service_life_years != null) {
              return (
                <div key={k} className="space-y-1">
                  <SensitivityRow
                    metric={k}
                    value={estimatedVal}
                    rowLabel="Shelf life @ 25°C"
                    tooltip="Constant-temperature shelf-life estimate at 25 °C storage (Arrhenius ODE model). Screening estimate only."
                  />
                  <SensitivityRow
                    metric={k}
                    value={physicsAgeing.mission_profile_service_life_years}
                    rowLabel="Field life (Temperate)"
                    displayOverride={physicsAgeing.mission_profile_service_life_years > CALIB_CAP ? `>${CALIB_CAP}` : undefined}
                    tooltip={physicsAgeing.mission_profile_service_life_years > CALIB_CAP
                      ? `Computed value ${physicsAgeing.mission_profile_service_life_years.toFixed(1)} yr — displayed as >${CALIB_CAP} yr because Arrhenius kinetics are calibrated to ${CALIB_CAP} years. Validate with accelerated ageing trials before relying on this figure.`
                      : "Mission-profile field service life using the Temperate region monthly temperature cycle. Accounts for seasonal variation via Arrhenius ODE averaging. Screening estimate only."}
                  />
                </div>
              );
            }
            return <SensitivityRow key={k} metric={k} value={estimatedVal} />;
          }

          const t = SENSITIVITY_THRESHOLDS[k];
          const deltaRatio = estimatedVal !== 0 ? measuredVal / estimatedVal : null;
          const largeDelta = deltaRatio != null && (deltaRatio > 2 || deltaRatio < 0.5);
          const deltaLabel = deltaRatio != null
            ? (deltaRatio > 1
                ? `+${((deltaRatio - 1) * 100).toFixed(0)}%`
                : `-${((1 - deltaRatio) * 100).toFixed(0)}%`)
            : null;
          const measuredSev = getSeverity(k, measuredVal);
          const measuredBarPct = Math.min(100, Math.round((measuredVal / (t.green * 1.5)) * 100));
          const measuredDisplay = Number.isInteger(measuredVal) ? measuredVal : measuredVal.toFixed(1);

          return (
            <div key={k} className="space-y-0.5">
              {/* Section label */}
              <span className="text-xs font-semibold text-muted-foreground/55 uppercase tracking-wider">{t.label}</span>

              {/* Estimated row (storage temp) — labelled explicitly when profile row is also shown */}
              <SensitivityRow metric={k} value={estimatedVal} rowLabel={k === "shelf_life_years" && physicsAgeing?.mission_profile_service_life_years != null ? "Shelf life @ 25°C" : "Estimated"} />

              {/* Measured row */}
              <div className="flex items-center gap-2" title={`Measured lab value: ${measuredVal} ${t.unit}`}>
                <div className="w-[88px] flex-shrink-0">
                  <span className="text-xs text-sky-600 dark:text-sky-400 font-semibold">Measured</span>
                </div>
                <div className="flex-1 h-1.5 bg-muted/30 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${measuredBarPct}%` }} />
                </div>
                <span className="text-xs font-mono font-bold text-sky-600 dark:text-sky-400 w-[52px] text-right flex-shrink-0">
                  {measuredDisplay} {t.unit}
                </span>
                <span className={cn(
                  "text-[13px] font-semibold px-1.5 py-0.5 rounded border leading-none w-[60px] text-center flex-shrink-0",
                  measuredSev === "green"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                    : measuredSev === "amber"
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                    : "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30"
                )}>
                  {measuredSev === "green" ? t.greenLabel : measuredSev === "amber" ? t.amberLabel : t.redLabel}
                </span>
              </div>

              {/* Delta badge */}
              {deltaLabel && (
                <div className="flex items-center gap-1.5 pt-0.5">
                  <div className="w-[88px] flex-shrink-0" />
                  <div className={cn(
                    "flex items-center gap-1 text-[13px] font-semibold px-1.5 py-0.5 rounded border leading-none",
                    largeDelta
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                      : "bg-muted/20 text-muted-foreground/55 border-border/30"
                  )}>
                    {largeDelta && <AlertTriangle className="w-2.5 h-2.5 flex-shrink-0" />}
                    <span>Δ {deltaLabel} vs estimate{largeDelta ? " — large discrepancy" : ""}</span>
                  </div>
                </div>
              )}

              {/* Field service life (profile) — appended under shelf_life_years when ageing profile is available */}
              {k === "shelf_life_years" && physicsAgeing?.mission_profile_service_life_years != null && (
                <SensitivityRow
                  metric={k}
                  value={physicsAgeing.mission_profile_service_life_years}
                  rowLabel="Field life (Temperate)"
                  displayOverride={physicsAgeing.mission_profile_service_life_years > CALIB_CAP ? `>${CALIB_CAP}` : undefined}
                  tooltip={physicsAgeing.mission_profile_service_life_years > CALIB_CAP
                    ? `Computed value ${physicsAgeing.mission_profile_service_life_years.toFixed(1)} yr — displayed as >${CALIB_CAP} yr because Arrhenius kinetics are calibrated to ${CALIB_CAP} years. Validate with accelerated ageing trials before relying on this figure.`
                    : "Mission-profile field service life using the Temperate region monthly temperature cycle. Accounts for seasonal variation via Arrhenius ODE averaging. Screening estimate only."}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Provenance line */}
      {(measured.testDate?.trim() && measured.operator?.trim()) && (
        <div className="px-3 pb-1 flex items-center gap-1">
          <Clock className="w-2.5 h-2.5 text-sky-500/70 flex-shrink-0" />
          <span className="text-xs text-sky-600/80 dark:text-sky-400/70">
            Tested {measured.testDate} by {measured.operator.trim()}
          </span>
        </div>
      )}

      {/* Threshold source */}
      <div className="px-3 pb-1">
        <span className="text-xs text-muted-foreground/40">
          Thresholds: UN GHS · NATO AOP-7 · MIL-STD-1751A
        </span>
      </div>

      {/* Storage conditions / degradation notes (from LLM stability block) */}
      {(storageConditions || degradationNotes) && (
        <div className="mx-3 mb-1.5 space-y-0.5">
          {storageConditions && (
            <p className="text-xs text-muted-foreground/65">Storage: {storageConditions}</p>
          )}
          {degradationNotes && (
            <p className="text-xs text-amber-700/80 dark:text-amber-400/80">{degradationNotes}</p>
          )}
        </div>
      )}

      {/* Disclaimer */}
      <div className="mx-3 mb-2.5 px-2.5 py-1.5 bg-amber-500/8 border border-amber-500/20 rounded text-xs text-amber-700/80 dark:text-amber-400/70 leading-snug flex items-start gap-1.5">
        <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5" />
        <span>
          <strong>Screening estimates only.</strong> Derived from open-literature component data (Cooper 1996, Akhavan 2011, NATO AOP-7).
          Mandatory laboratory testing required — BAM drop-hammer, BAM friction, ESD, DSC — before any experimental work.
        </span>
      </div>
    </div>
  );
}

// ── FormulationCompareModal ───────────────────────────────────────────────────────

type CompareWinner = "a" | "b" | "tie" | null;

function compareWinner(a: number | null | undefined, b: number | null | undefined, higherIsBetter: boolean): CompareWinner {
  if (a == null && b == null) return null;
  if (a == null) return "b";
  if (b == null) return "a";
  if (Math.abs(a - b) < 1e-9) return "tie";
  return higherIsBetter ? (a > b ? "a" : "b") : (a < b ? "a" : "b");
}

function CompareCell({
  value,
  winner,
  side,
  align = "right",
}: {
  value: string | null;
  winner: CompareWinner;
  side: "a" | "b";
  align?: "left" | "right";
}) {
  const isWinner = winner === side;
  const isTie = winner === "tie";
  return (
    <td
      className={cn(
        "px-3 py-2 text-xs font-mono",
        align === "right" ? "text-right" : "text-left",
        value == null ? "text-muted-foreground/30 italic" : "",
        isWinner ? "text-blue-600 dark:text-blue-400 font-bold" : isTie ? "text-muted-foreground/70" : "text-foreground/75",
      )}
    >
      {value ?? "—"}
      {isWinner && (
        <span className="ml-1 text-[11px] text-blue-500 dark:text-blue-400 font-semibold align-super">▲</span>
      )}
    </td>
  );
}

function FormulationCompareModal({
  formulations,
  indices,
  physicsArr,
  platform,
  onClose,
}: {
  formulations: [Formulation, Formulation];
  indices: [number, number];
  physicsArr: [PhysicsData | undefined, PhysicsData | undefined];
  platform?: string;
  onClose: () => void;
}) {
  const [fA, fB] = formulations;
  const [phA, phB] = physicsArr;
  const labelA = fA.label ?? `Candidate ${String.fromCharCode(65 + indices[0])}`;
  const labelB = fB.label ?? `Candidate ${String.fromCharCode(65 + indices[1])}`;

  React.useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const perfA = fA.predicted_performance;
  const perfB = fB.predicted_performance;
  const tmA = phA?.top_metrics ?? {};
  const tmB = phB?.top_metrics ?? {};

  type PerfRowDef = { label: React.ReactNode; a: number | null | undefined; b: number | null | undefined; fmt: (v: number) => string; higherIsBetter: boolean };

  const perfRows: PerfRowDef[] = [];

  const addPerf = (
    label: React.ReactNode,
    a: number | null | undefined,
    b: number | null | undefined,
    fmtFn: (v: number) => string,
    higherIsBetter: boolean,
  ) => { if (a != null || b != null) perfRows.push({ label, a, b, fmt: fmtFn, higherIsBetter }); };

  addPerf(<><ISp /> (vacuum, theor.)</>, perfA?.specific_impulse_s, perfB?.specific_impulse_s, v => `${v.toFixed(0)} s`, true);
  addPerf(<><ISp /> (delivered)</>, tmA.isp_delivered_s as number | undefined, tmB.isp_delivered_s as number | undefined, v => `${v.toFixed(0)} s`, true);
  addPerf(<><CStar /> char. vel.</>, perfA?.c_star_m_s, perfB?.c_star_m_s, v => `${v.toFixed(0)} m/s`, true);
  addPerf(<><Tf /> flame temp.</>, perfA?.flame_temperature_k, perfB?.flame_temperature_k, v => `${v.toFixed(0)} K`, true);
  addPerf(<><BurnRate /> burn rate</>, perfA?.burning_rate_mm_s, perfB?.burning_rate_mm_s, v => `${v.toFixed(1)} mm/s`, false);
  addPerf("Pressure exp. n", perfA?.pressure_exponent_n, perfB?.pressure_exponent_n, v => v.toFixed(3), false);
  addPerf(<><Density /> density</>, perfA?.density_g_cm3, perfB?.density_g_cm3, v => `${v.toFixed(3)} g/cm³`, true);
  addPerf("Muzzle vel.", perfA?.muzzle_velocity_m_s, perfB?.muzzle_velocity_m_s, v => `${v.toFixed(0)} m/s`, true);
  addPerf(<><Pc /> peak pressure</>, perfA?.peak_chamber_pressure_mpa, perfB?.peak_chamber_pressure_mpa, v => `${v.toFixed(1)} MPa`, false);
  addPerf("Burn time", perfA?.burn_time_s, perfB?.burn_time_s, v => `${v.toFixed(3)} s`, true);
  addPerf("Peak thrust", perfA?.peak_thrust_n, perfB?.peak_thrust_n, v => `${v.toFixed(0)} N`, true);
  addPerf("Total impulse", perfA?.total_impulse_ns, perfB?.total_impulse_ns, v => `${v.toFixed(0)} N·s`, true);

  type SensRowDef = { label: string; a: number | null | undefined; b: number | null | undefined; fmt: (v: number) => string };
  const sensRows: SensRowDef[] = [];
  const addSens = (label: string, a: number | null | undefined, b: number | null | undefined, fmtFn: (v: number) => string) => {
    if (a != null || b != null) sensRows.push({ label, a, b, fmt: fmtFn });
  };

  const sIA = phA?.sensitivity?.impact_j ?? fA.sensitivity?.impact_j;
  const sIB = phB?.sensitivity?.impact_j ?? fB.sensitivity?.impact_j;
  const sFa = phA?.sensitivity?.friction_n ?? fA.sensitivity?.friction_n;
  const sFb = phB?.sensitivity?.friction_n ?? fB.sensitivity?.friction_n;
  const sEA = phA?.sensitivity?.esd_mj ?? fA.sensitivity?.esd_mj;
  const sEB = phB?.sensitivity?.esd_mj ?? fB.sensitivity?.esd_mj;
  const sDa = phA?.sensitivity?.dsc_onset_c;
  const sDb = phB?.sensitivity?.dsc_onset_c;
  const sShA = phA?.sensitivity?.shelf_life_years;
  const sShB = phB?.sensitivity?.shelf_life_years;

  addSens("Impact sensitivity", sIA, sIB, v => `${v} J`);
  addSens("Friction sensitivity", sFa, sFb, v => `${v} N`);
  addSens("ESD sensitivity", sEA, sEB, v => `${v} mJ`);
  addSens("DSC onset temperature", sDa, sDb, v => `${v} °C`);
  addSens("Shelf life", sShA, sShB, v => `${v} yr`);

  const allComps = Array.from(new Set([
    ...(fA.composition ?? []).map(c => c.component),
    ...(fB.composition ?? []).map(c => c.component),
  ]));

  const getComp = (f: Formulation, name: string) =>
    f.composition?.find(c => c.component === name);

  const stripeCls = (i: number) => i % 2 === 0 ? "bg-transparent" : "bg-muted/8";

  const sectionHead = (title: string) => (
    <tr>
      <td
        colSpan={3}
        className="px-3 py-1.5 text-[12px] font-bold uppercase tracking-widest text-foreground/80 bg-muted/20 border-t border-b border-border/30"
      >
        {title}
      </td>
    </tr>
  );

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-start justify-center overflow-y-auto py-8 pb-16 px-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="relative bg-background border border-border/60 w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/40 bg-muted/10 sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <Columns2 className="w-4 h-4 text-primary/70" />
            <h2 className="text-base font-bold text-foreground">Side-by-Side Comparison</h2>
            {platform && (
              <span className="text-xs font-semibold px-1.5 py-0.5 rounded border bg-primary/8 text-primary/70 border-primary/20">
                {PLATFORMS.find(p => p.id === platform)?.label ?? platform.replace(/_/g, " ")}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground/60 hover:text-foreground hover:bg-muted/20 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-1 px-5 py-2 border-b border-border/30 bg-muted/5 text-xs text-muted-foreground/60">
          <span className="inline-block text-blue-500 font-bold mr-0.5">▲</span>
          <span>= better value for that metric</span>
          <span className="ml-3 text-[12px]">(for sensitivity, higher = less sensitive = safer)</span>
        </div>

        {/* Comparison table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-border/40 bg-muted/20">
                <th className="px-3 py-2.5 text-left text-xs font-bold text-foreground uppercase tracking-wide w-[36%]">Metric / Component</th>
                <th className="px-3 py-2.5 text-right text-xs font-semibold text-foreground/80 uppercase tracking-wide w-[32%]">
                  <span className="inline-flex items-center gap-1.5 justify-end">
                    <span className="w-5 h-5 rounded-md bg-primary/15 text-primary text-[12px] font-bold flex items-center justify-center flex-shrink-0">
                      {String.fromCharCode(65 + indices[0])}
                    </span>
                    {labelA}
                  </span>
                </th>
                <th className="px-3 py-2.5 text-right text-xs font-semibold text-foreground/80 uppercase tracking-wide w-[32%]">
                  <span className="inline-flex items-center gap-1.5 justify-end">
                    <span className="w-5 h-5 rounded-md bg-muted/40 text-muted-foreground text-[12px] font-bold flex items-center justify-center flex-shrink-0">
                      {String.fromCharCode(65 + indices[1])}
                    </span>
                    {labelB}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20">
              {/* ── Composition ── */}
              {sectionHead("Composition")}
              {allComps.map((name, i) => {
                const cA = getComp(fA, name);
                const cB = getComp(fB, name);
                const mfA = cA?.mass_fraction;
                const mfB = cB?.mass_fraction;
                const w = compareWinner(mfA, mfB, true);
                return (
                  <tr key={name} className={stripeCls(i)}>
                    <td className="px-3 py-2 font-bold text-foreground">
                      {name}
                      {(cA?.role || cB?.role) && (
                        <span className="ml-1.5 text-[12px] font-mono text-foreground/50 bg-muted/20 px-1 py-0.5 rounded font-normal">
                          {cA?.role ?? cB?.role}
                        </span>
                      )}
                    </td>
                    <CompareCell value={mfA != null ? `${(mfA * 100).toFixed(1)}%` : null} winner={w} side="a" />
                    <CompareCell value={mfB != null ? `${(mfB * 100).toFixed(1)}%` : null} winner={w} side="b" />
                  </tr>
                );
              })}

              {/* ── Performance ── */}
              {perfRows.length > 0 && (
                <>
                  {sectionHead("Predicted Performance")}
                  {perfRows.map((row, i) => {
                    const w = compareWinner(row.a, row.b, row.higherIsBetter);
                    return (
                      <tr key={i} className={stripeCls(i)}>
                        <td className="px-3 py-2 font-medium text-foreground">{row.label}</td>
                        <CompareCell
                          value={row.a != null ? row.fmt(row.a) : null}
                          winner={w}
                          side="a"
                        />
                        <CompareCell
                          value={row.b != null ? row.fmt(row.b) : null}
                          winner={w}
                          side="b"
                        />
                      </tr>
                    );
                  })}
                </>
              )}

              {/* ── Sensitivity ── */}
              {sensRows.length > 0 && (
                <>
                  {sectionHead("Sensitivity & Stability (higher = safer)")}
                  {sensRows.map((row, i) => {
                    const w = compareWinner(row.a, row.b, true);
                    return (
                      <tr key={row.label} className={stripeCls(i)}>
                        <td className="px-3 py-2 font-medium text-foreground">{row.label}</td>
                        <CompareCell
                          value={row.a != null ? row.fmt(row.a) : null}
                          winner={w}
                          side="a"
                        />
                        <CompareCell
                          value={row.b != null ? row.fmt(row.b) : null}
                          winner={w}
                          side="b"
                        />
                      </tr>
                    );
                  })}
                </>
              )}

              {/* ── Notes ── */}
              {(fA.manufacturing_considerations || fB.manufacturing_considerations ||
                fA.regulatory_notes || fB.regulatory_notes) && (
                <>
                  {sectionHead("Notes")}
                  {(fA.manufacturing_considerations || fB.manufacturing_considerations) && (
                    <tr className={stripeCls(0)}>
                      <td className="px-3 py-2 font-medium text-foreground">Manufacturing</td>
                      <td className="px-3 py-2 text-xs text-foreground/80 leading-relaxed">{fA.manufacturing_considerations ?? "—"}</td>
                      <td className="px-3 py-2 text-xs text-foreground/80 leading-relaxed">{fB.manufacturing_considerations ?? "—"}</td>
                    </tr>
                  )}
                  {(fA.regulatory_notes || fB.regulatory_notes) && (
                    <tr className={stripeCls(1)}>
                      <td className="px-3 py-2 font-medium text-foreground">Regulatory</td>
                      <td className="px-3 py-2 text-xs text-red-600/80 leading-relaxed">{fA.regulatory_notes ?? "—"}</td>
                      <td className="px-3 py-2 text-xs text-red-600/80 leading-relaxed">{fB.regulatory_notes ?? "—"}</td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-border/30 bg-muted/5 flex items-center justify-between">
          <p className="text-[12px] text-muted-foreground/40 leading-snug">
            Sensitivity values are screening estimates. Validate experimentally before use.
          </p>
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium rounded border border-border/40 bg-background hover:bg-muted/20 text-muted-foreground transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── FormulationCard ───────────────────────────────────────────────────────────────

function FormulationCard({
  f,
  idx,
  physics,
  platform,
  onApplyOptimalOf,
  cardId,
  forceOpenKey,
  isRecommended,
  isSelectedForCompare,
  onToggleCompare,
}: {
  f: Formulation;
  idx: number;
  physics?: PhysicsData;
  platform?: string;
  onApplyOptimalOf?: (optimalOf: number) => void;
  cardId?: string;
  forceOpenKey?: number;
  isRecommended?: boolean;
  isSelectedForCompare?: boolean;
  onToggleCompare?: () => void;
}) {
  const [open, setOpen] = useState(idx === 0);

  useEffect(() => {
    if (forceOpenKey) setOpen(true);
  }, [forceOpenKey]);
  const perf = f.predicted_performance;
  const totalFraction = (f.composition ?? []).reduce((s, c) => s + (c.mass_fraction ?? 0), 0);
  const fractionOk = Math.abs(totalFraction - 1.0) < 0.015;

  const isPhysicsComputed = physics != null;
  const tags = physics?.provenance_tags ?? [];

  const getTag = (metric: string) =>
    tags.find(t => t.metric.toLowerCase().includes(metric.toLowerCase()));

  const ispTag = getTag("isp");
  const burnTag = getTag("burn rate");
  const ibTag = getTag("peak pressure");
  const sensTag = getTag("impact");

  const [copied, setCopied] = useState(false);
  const [showFormulationPreview, setShowFormulationPreview] = useState(false);
  const [autoDownloadPreview, setAutoDownloadPreview] = useState(false);
  const [ballisticsDocRef, setBallisticsDocRef] = useState("");
  const [reportPopoverOpen, setReportPopoverOpen] = useState(false);

  const reportFilename = useMemo(() => {
    const lbl = f.label ?? `Candidate ${String.fromCharCode(65 + idx)}`;
    return buildFormulationReportFilename({
      label: lbl,
      docReference: ballisticsDocRef || undefined,
      composition: f.composition,
      physics: physics as Parameters<typeof buildFormulationReportFilename>[0]["physics"],
    });
  }, [f, idx, ballisticsDocRef, physics]);

  const [geomCompareData, setGeomCompareData]     = useState<GeomCompareCurve[] | null>(null);
  const [geomCompareLoading, setGeomCompareLoading] = useState(false);
  const [geomCompareError, setGeomCompareError]   = useState<string | null>(null);
  const [geomCompareOpen, setGeomCompareOpen]     = useState(false);

  const handleCompareGeometries = useCallback(async () => {
    setGeomCompareOpen(true);
    if (geomCompareData) return;
    setGeomCompareLoading(true);
    setGeomCompareError(null);
    const gp = physics?.grain_profile;
    const body = {
      components: (f.composition ?? []).filter(
        c => c.component?.trim() && c.mass_fraction != null && c.mass_fraction > 0,
      ),
      propellant_class:     physics?.propellant_class ?? "composite",
      chamber_pressure_mpa: physics?.details?.chamber_pressure_mpa ?? 7.0,
      propellant_mass_kg:   physics?.details?.charge_mass_g != null
        ? physics.details.charge_mass_g / 1000
        : 1.0,
      outer_diameter_mm:  gp?.outer_diameter_mm   ?? 50,
      port_diameter_mm:   gp?.port_diameter_mm    ?? 25,
      segment_length_mm:  gp?.segment_length_mm   ?? 200,
      n_segments:         gp?.n_segments          ?? 4,
      n_fins:             6,
      n_star_points:      5,
      star_half_angle_deg: 30,
    };
    try {
      const res = await fetch("/api/ballistics/geometry-compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as any).detail ?? (err as any).message ?? `HTTP ${res.status}`);
      }
      const data = await res.json();
      setGeomCompareData(data.curves);
    } catch (err: any) {
      setGeomCompareError(err?.message ?? "Comparison failed");
    } finally {
      setGeomCompareLoading(false);
    }
  }, [f.composition, physics, geomCompareData]);

  const buildCopyText = useCallback((): string => {
    const lines: string[] = [];
    const label = f.label ?? `Candidate ${String.fromCharCode(65 + idx)}`;
    lines.push(`=== ${label} ===`);
    if (platform) lines.push(`Platform: ${platform}`);
    if (perf?.confidence) lines.push(`Confidence: ${perf.confidence.replace(/_/g, " ")}`);

    if ((f.composition ?? []).length > 0) {
      lines.push("");
      lines.push("--- Composition ---");
      for (const c of f.composition ?? []) {
        lines.push(`${c.component} (${c.role}): ${((c.mass_fraction ?? 0) * 100).toFixed(1)}%`);
      }
    }

    const tm = physics?.top_metrics ?? {};
    const hasPerfLine = perf != null || Object.keys(tm).length > 0;
    if (hasPerfLine) {
      lines.push("");
      lines.push("--- Predicted Performance ---");
      if (perf?.specific_impulse_s != null)
        lines.push(`Isp (vac, theor.): ${perf.specific_impulse_s.toFixed(0)} s`);
      const ispDel = tm.isp_delivered_s as number | null | undefined;
      if (ispDel != null)
        lines.push(`Isp (delivered): ${ispDel.toFixed(0)} s`);
      if (perf?.c_star_m_s != null)
        lines.push(`c* (char. vel.): ${perf.c_star_m_s.toFixed(0)} m/s`);
      if (perf?.flame_temperature_k != null)
        lines.push(`Flame temp.: ${perf.flame_temperature_k.toFixed(0)} K`);
      if (perf?.burning_rate_mm_s != null)
        lines.push(`Burn rate: ${perf.burning_rate_mm_s.toFixed(1)} mm/s`);
      if (perf?.reference_pressure_mpa != null)
        lines.push(`Ref. pressure: ${perf.reference_pressure_mpa.toFixed(1)} MPa`);
      if (perf?.pressure_exponent_n != null)
        lines.push(`Pressure exponent n: ${perf.pressure_exponent_n.toFixed(3)}`);
      if (perf?.density_g_cm3 != null)
        lines.push(`Density: ${perf.density_g_cm3.toFixed(3)} g/cm³`);
      if (perf?.peak_chamber_pressure_mpa != null)
        lines.push(`Peak pressure: ${perf.peak_chamber_pressure_mpa.toFixed(1)} MPa`);
      if (perf?.muzzle_velocity_m_s != null)
        lines.push(`Muzzle velocity: ${perf.muzzle_velocity_m_s.toFixed(0)} m/s`);
      if (perf?.burn_time_s != null)
        lines.push(`Burn time: ${perf.burn_time_s.toFixed(3)} s`);
      if (perf?.peak_thrust_n != null)
        lines.push(`Peak thrust: ${perf.peak_thrust_n.toFixed(0)} N`);
      if (perf?.total_impulse_ns != null) {
        lines.push(`Total impulse: ${perf.total_impulse_ns.toFixed(0)} N·s`);
        if (ROCKET_PLATFORMS.has((platform ?? "").toLowerCase())) {
          const nfpa = impulsToNfpaClass(perf.total_impulse_ns);
          lines.push(`NFPA Class: ${nfpa.letter} (${nfpa.minNs}–${nfpa.maxNs} N·s)`);
        }
      }
    }

    const sensImpact  = physics?.sensitivity?.impact_j  ?? f.sensitivity?.impact_j;
    const sensFrict   = physics?.sensitivity?.friction_n ?? f.sensitivity?.friction_n;
    const sensEsd     = physics?.sensitivity?.esd_mj     ?? f.sensitivity?.esd_mj;
    if (sensImpact != null || sensFrict != null || sensEsd != null) {
      lines.push("");
      lines.push("--- Sensitivity ---");
      if (sensImpact != null) lines.push(`Impact: ${sensImpact} J`);
      if (sensFrict  != null) lines.push(`Friction: ${sensFrict} N`);
      if (sensEsd    != null) lines.push(`ESD: ${sensEsd} mJ`);
    }

    if (physics?.physics_confidence != null) {
      lines.push("");
      lines.push(`Physics confidence: ${Math.round(physics.physics_confidence * 100)}%`);
    }

    const ispOf = physics?.isp_of_curve;
    if (ispOf && ispOf.curve && ispOf.curve.length > 0) {
      lines.push("");
      lines.push("--- Isp vs O/F Sweep ---");
      if (ispOf.optimal_of != null)
        lines.push(`Optimal O/F ratio: ${ispOf.optimal_of.toFixed(2)}`);
      if (ispOf.optimal_isp_s != null)
        lines.push(`Peak Isp: ${ispOf.optimal_isp_s.toFixed(0)} s`);
      if (ispOf.current_of != null) {
        const currentIsp =
          ispOf.curve.find(p => Math.abs(p.of_ratio - ispOf.current_of!) < 0.051)?.isp_s ?? null;
        lines.push(
          `Current O/F: ${ispOf.current_of.toFixed(2)}${currentIsp != null ? ` (Isp: ${currentIsp.toFixed(0)} s)` : ""}`,
        );
      }
      if (ispOf.provenance)
        lines.push(`Source: ${ispOf.provenance}`);
      if (ispOf.note)
        lines.push(`Note: ${ispOf.note}`);
    }

    lines.push("");
    lines.push("Generated by Valyris Systems");
    return lines.join("\n");
  }, [f, idx, platform, perf, physics]);

  const handleCopy = useCallback(async () => {
    const text = buildCopyText();
    let success = false;
    try {
      await navigator.clipboard.writeText(text);
      success = true;
    } catch {
      // fallback for browsers that block the Clipboard API
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        success = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        // both paths failed — stay silent, no false confirmation
      }
    }
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [buildCopyText]);

  return (
    <div
      id={cardId}
      className={cn(
        "border rounded-xl overflow-hidden transition-shadow",
        idx === 0 ? "border-primary/30 bg-primary/3" : "border-border/60 bg-card",
      )}
    >
      <div className="flex items-center w-full">
        <button
          onClick={() => setOpen(o => !o)}
          className="flex items-center gap-3 flex-1 px-4 py-3.5 text-left hover:bg-muted/10 transition-colors min-w-0"
        >
          <div className={cn(
            "w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0",
            isSelectedForCompare ? "bg-blue-500/20 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/40" :
            idx === 0 ? "bg-primary/15 text-primary" : "bg-muted/40 text-muted-foreground"
          )}>
            {String.fromCharCode(65 + idx)}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground leading-snug">{f.label ?? `Candidate ${String.fromCharCode(65 + idx)}`}</p>
            <div className="flex items-center gap-1 flex-wrap mt-0.5">
              {isRecommended && (
                <span className="text-xs font-semibold px-1.5 py-0.5 rounded border bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 flex items-center gap-1">
                  <Trophy className="w-2.5 h-2.5" />
                  Recommended
                </span>
              )}
              {perf?.confidence && (
                <span className={cn("text-xs font-mono font-semibold px-1.5 py-0.5 rounded border", confidenceCls(perf.confidence))}>
                  {perf.confidence.replace(/_/g, " ")}
                </span>
              )}
              {platform && (
                <span className="text-xs font-mono font-semibold px-1.5 py-0.5 rounded border bg-sky-500/10 text-sky-400 border-sky-500/30">
                  {PLATFORMS.find(p => p.id === platform)?.label ?? platform.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
                </span>
              )}
            </div>
          </div>
        </button>
        <div className="flex items-center gap-2 flex-shrink-0 pr-3 py-3.5">
          {perf?.specific_impulse_s != null && (
            <div className="text-right hidden sm:block">
              <p className="text-xs font-mono font-bold text-foreground">{perf.specific_impulse_s.toFixed(0)} s</p>
              <p className="text-xs text-muted-foreground/60"><ISp /> (vac)</p>
            </div>
          )}
          {perf?.muzzle_velocity_m_s != null && (
            <div className="text-right hidden sm:block">
              <p className="text-xs font-mono font-bold text-foreground">{perf.muzzle_velocity_m_s.toFixed(0)} m/s</p>
              <p className="text-xs text-muted-foreground/60">Muzzle vel.</p>
            </div>
          )}
          {onToggleCompare && (
            <button
              onClick={(e) => { e.stopPropagation(); onToggleCompare(); }}
              title={isSelectedForCompare ? "Remove from comparison" : "Select for comparison"}
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border transition-colors",
                isSelectedForCompare
                  ? "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/40 hover:bg-blue-500/25"
                  : "bg-transparent text-muted-foreground/50 border-border/30 hover:text-foreground/70 hover:border-border/60 hover:bg-muted/15",
              )}
            >
              {isSelectedForCompare
                ? <CheckSquare className="w-3.5 h-3.5" />
                : <Square className="w-3.5 h-3.5" />
              }
              <span className="hidden sm:inline">Compare</span>
            </button>
          )}
          <button onClick={() => setOpen(o => !o)} className="p-0.5 rounded hover:bg-muted/20 transition-colors">
            {open ? <ChevronUp className="w-4 h-4 text-muted-foreground/50" /> : <ChevronDown className="w-4 h-4 text-muted-foreground/50" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-border/40 px-4 pt-3.5 pb-4 space-y-4">

          {/* Physics confidence bar (first formulation only) */}
          {isPhysicsComputed && physics.physics_confidence != null && (
            <PhysicsConfidenceBar
              confidence={physics.physics_confidence}
              tags={physics.provenance_tags}
            />
          )}

          {/* Composition table */}
          {(f.composition?.length ?? 0) > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-foreground">Composition</div>
                <span className={cn(
                  "text-xs font-mono px-1.5 py-0.5 rounded border",
                  fractionOk ? "text-emerald-600 border-emerald-500/30 bg-emerald-500/8" : "text-red-600 border-red-500/30 bg-red-500/8"
                )}>
                  Σ = {(totalFraction * 100).toFixed(1)}%
                </span>
              </div>
              <div className="border border-border/50 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-muted/20 border-b border-border/40">
                      <th className="text-left px-3 py-2 text-xs font-semibold text-foreground uppercase tracking-wide">Component</th>
                      <th className="text-left px-2 py-2 text-xs font-semibold text-foreground uppercase tracking-wide hidden sm:table-cell">Role</th>
                      <th className="text-right px-3 py-2 text-xs font-semibold text-foreground uppercase tracking-wide">Mass %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {f.composition!.map((c, i) => (
                      <tr key={i} className="hover:bg-muted/8 transition-colors">
                        <td className="px-3 py-2 font-medium text-foreground">
                          {c.component}
                          {c.cas && <span className="ml-1.5 text-xs text-muted-foreground/50 font-mono">[{c.cas}]</span>}
                          {c.notes && <p className="text-xs text-muted-foreground/55 mt-0.5 font-normal">{c.notes}</p>}
                        </td>
                        <td className="px-2 py-2 hidden sm:table-cell">
                          <span className="text-xs font-mono text-muted-foreground/65 bg-muted/20 px-1.5 py-0.5 rounded">{c.role}</span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-foreground">
                          {((c.mass_fraction ?? 0) * 100).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {f.grain_geometry && (
                <p className="text-xs text-muted-foreground/60 mt-1.5 font-mono">
                  Grain geometry: <strong className="text-foreground/70">{f.grain_geometry}</strong>
                </p>
              )}
            </div>
          )}

          {/* Predicted performance with provenance badges */}
          {perf && (() => {
            const validationWarnings: string[] = physics?.details?.thermochem_validation_warnings ?? [];
            const warnIsp    = isPhysicsComputed && validationWarnings.some(w => /\bIsp_s\b/.test(w));
            const warnCStar  = isPhysicsComputed && validationWarnings.some(w => /\bc_star_m_s\b/.test(w));
            const warnTFlame = isPhysicsComputed && validationWarnings.some(w => /\bT_flame_K\b/.test(w));
            const detectedClass = physics?.details?.detected_propellant_class;
            const detectedLabel = detectedClass
              ? (PROPELLANT_CLASS_LABELS[detectedClass] ?? detectedClass.replace(/_/g, "-"))
              : null;
            return (
              <div>
                <div className="flex items-center justify-between mb-1.5 gap-2 flex-wrap">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">Predicted Performance</div>
                  {detectedLabel && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground/60">
                      <span className="text-muted-foreground/40">Detected class:</span>
                      <span className="px-1.5 py-0.5 rounded bg-primary/8 border border-primary/15 font-mono text-primary/70 font-medium">
                        {detectedLabel}
                      </span>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {perf.specific_impulse_s != null && (
                    <MetricCell
                      label={<><ISp /> (vac, theor.)</>}
                      value={`${perf.specific_impulse_s.toFixed(0)} s`}
                      badgeLabel={ispTag?.label ?? (isPhysicsComputed ? "CEA-based" : undefined)}
                      badgeColor={ispTag?.color ?? (isPhysicsComputed ? "green" : undefined)}
                      tooltip="Theoretical vacuum Isp from CEA equilibrium flow — assumes perfect combustion, isentropic expansion, and no nozzle losses"
                      warn={warnIsp}
                    />
                  )}
                  {isPhysicsComputed && physics.top_metrics?.isp_delivered_s != null && (() => {
                    const ispDel   = physics.top_metrics!.isp_delivered_s as number;
                    const ispTheor = physics.top_metrics?.specific_impulse_s as number | null | undefined;
                    const delta    = ispTheor != null ? ispDel - ispTheor : null;
                    return (
                      <MetricCell
                        label={<><ISp /> (delivered)</>}
                        value={`${ispDel.toFixed(0)} s${delta != null ? `  ·  Δ ${delta.toFixed(0)} s` : ""}`}
                        badgeLabel="Correction factors"
                        badgeColor="amber"
                        tooltip="Delivered Isp after applying non-equilibrium corrections: combustion efficiency, two-phase Al₂O₃ drag, nozzle divergence, and wall heat loss (Sutton RPE §3)"
                        warn={warnIsp}
                      />
                    );
                  })()}
                  {perf.c_star_m_s != null && (
                    <MetricCell
                      label={<><CStar /> (char. vel.)</>}
                      value={`${perf.c_star_m_s.toFixed(0)} m/s`}
                      badgeLabel={ispTag?.label ?? (isPhysicsComputed ? "CEA-based" : undefined)}
                      badgeColor={ispTag?.color ?? (isPhysicsComputed ? "green" : undefined)}
                      tooltip="Characteristic velocity — combustion performance independent of nozzle geometry; use for comparing propellant formulations"
                      warn={warnCStar}
                    />
                  )}
                  {perf.burning_rate_mm_s != null && (
                    <MetricCell
                      label={<><BurnRate /> burn rate</>}
                      value={`${perf.burning_rate_mm_s.toFixed(1)} mm/s`}
                      badgeLabel={burnTag?.label ?? (isPhysicsComputed ? "Vieille law" : undefined)}
                      badgeColor={burnTag?.color ?? (isPhysicsComputed ? "blue" : undefined)}
                    />
                  )}
                  {perf.reference_pressure_mpa != null && (
                    <MetricCell
                      label="Ref. pressure"
                      value={`${perf.reference_pressure_mpa.toFixed(1)} MPa`}
                    />
                  )}
                  {perf.pressure_exponent_n != null && (
                    <MetricCell
                      label="Pressure exp."
                      value={perf.pressure_exponent_n.toFixed(3)}
                      badgeLabel={burnTag?.label ?? (isPhysicsComputed ? "Vieille law" : undefined)}
                      badgeColor={burnTag?.color ?? (isPhysicsComputed ? "blue" : undefined)}
                    />
                  )}
                  {perf.flame_temperature_k != null && (
                    <MetricCell
                      label={<><Tf /> flame temp.</>}
                      value={`${perf.flame_temperature_k.toFixed(0)} K`}
                      badgeLabel={ispTag?.label ?? (isPhysicsComputed ? "CEA-based" : undefined)}
                      badgeColor={ispTag?.color ?? (isPhysicsComputed ? "green" : undefined)}
                      warn={warnTFlame}
                    />
                  )}
                  {perf.density_g_cm3 != null && (
                    <MetricCell
                      label={<><Density /> density</>}
                      value={`${perf.density_g_cm3.toFixed(3)} g/cm³`}
                      badgeLabel={ispTag?.label ?? (isPhysicsComputed ? "CEA-based" : undefined)}
                      badgeColor={ispTag?.color ?? (isPhysicsComputed ? "green" : undefined)}
                    />
                  )}
                  {perf.peak_chamber_pressure_mpa != null && (
                    <MetricCell
                      label={<><Pc /> peak pressure</>}
                      value={`${perf.peak_chamber_pressure_mpa.toFixed(1)} MPa`}
                      badgeLabel={ibTag?.label ?? (isPhysicsComputed ? "0-D IB" : undefined)}
                      badgeColor={ibTag?.color ?? (isPhysicsComputed ? "amber" : undefined)}
                    />
                  )}
                  {perf.muzzle_velocity_m_s != null && (
                    <MetricCell
                      label="Muzzle vel."
                      value={`${perf.muzzle_velocity_m_s.toFixed(0)} m/s`}
                      badgeLabel={ibTag?.label ?? (isPhysicsComputed ? "0-D IB" : undefined)}
                      badgeColor={ibTag?.color ?? (isPhysicsComputed ? "amber" : undefined)}
                    />
                  )}
                  {perf.burn_time_s != null && (
                    <MetricCell
                      label="Burn time"
                      value={`${perf.burn_time_s.toFixed(3)} s`}
                      badgeLabel={ibTag?.label ?? (isPhysicsComputed ? "0-D IB" : undefined)}
                      badgeColor={ibTag?.color ?? (isPhysicsComputed ? "amber" : undefined)}
                    />
                  )}
                  {perf.peak_thrust_n != null && (
                    <MetricCell
                      label="Peak thrust"
                      value={`${perf.peak_thrust_n.toFixed(0)} N`}
                      badgeLabel={isPhysicsComputed ? "0-D QSS" : undefined}
                      badgeColor={isPhysicsComputed ? "amber" : undefined}
                      tooltip="Peak vacuum thrust from quasi-steady solid rocket motor model (Vieille law)"
                    />
                  )}
                  {perf.total_impulse_ns != null && (() => {
                    const isRocket = ROCKET_PLATFORMS.has((platform ?? "").toLowerCase());
                    const nfpa = isRocket ? impulsToNfpaClass(perf.total_impulse_ns!) : null;
                    const rangeLabel = nfpa ? `${nfpa.minNs}–${nfpa.maxNs} N·s` : "";
                    return (
                      <MetricCell
                        label="Total impulse"
                        value={`${perf.total_impulse_ns.toFixed(0)} N·s`}
                        badgeLabel={isPhysicsComputed ? "0-D QSS" : undefined}
                        badgeColor={isPhysicsComputed ? "amber" : undefined}
                        tooltip="∫F dt over the full burn — determines ΔV capability"
                        valueExtra={nfpa ? (
                          <span
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-sky-500/10 border border-sky-500/30 rounded text-[13px] font-bold font-mono text-sky-700 dark:text-sky-400 cursor-default leading-none"
                            title={`NFPA 1125 / NAR Class ${nfpa.letter}: ${rangeLabel}. Each class doubles the previous: A = 0–1.26 N·s, B = 1.26–2.5 N·s … O = 10 240–20 480 N·s.`}
                          >
                            {nfpa.letter}
                          </span>
                        ) : undefined}
                      />
                    );
                  })()}
                </div>
                {/* Optimal O/F callout — visible when optimal_of differs from current_of by >10% */}
                {(() => {
                  const ispOf = physics?.isp_of_curve;
                  if (!ispOf?.optimal_of || !onApplyOptimalOf) return null;
                  const currentOf = ispOf.current_of;
                  if (currentOf == null) return null;
                  const pctDiff = Math.abs((ispOf.optimal_of - currentOf) / currentOf);
                  if (pctDiff <= 0.10) return null;
                  const ispGain = (ispOf.optimal_isp_s != null && ispOf.curve)
                    ? (() => {
                        const curIsp = ispOf.curve.find(p => Math.abs(p.of_ratio - currentOf) < 0.051)?.isp_s ?? null;
                        return curIsp != null ? ispOf.optimal_isp_s! - curIsp : null;
                      })()
                    : null;
                  return (
                    <div className="mt-2 flex items-center justify-between gap-3 px-3 py-2.5 rounded-md border border-amber-400/40 bg-amber-50/60 dark:bg-amber-900/15 dark:border-amber-500/30">
                      <div className="flex items-center gap-2 min-w-0">
                        <TrendingUp className="w-3.5 h-3.5 flex-shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                            Optimal O/F: <span className="font-mono">{ispOf.optimal_of.toFixed(2)}</span>
                          </span>
                          <span className="text-xs text-amber-700/70 dark:text-amber-400/60 ml-1.5">
                            ({Math.round(pctDiff * 100)}% from current {currentOf.toFixed(2)}
                            {ispGain != null ? `, +${ispGain.toFixed(0)} s Isp` : ""})
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => onApplyOptimalOf(ispOf.optimal_of!)}
                        className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded border bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25 hover:border-amber-500/60 transition-all whitespace-nowrap"
                      >
                        Apply
                      </button>
                    </div>
                  );
                })()}
                {/* Validation warnings — shown when CEA outputs deviate >15% from published ranges */}
                {isPhysicsComputed && (physics.details?.thermochem_validation_warnings ?? []).length > 0 && (
                  <div className="mt-2 rounded-md border border-amber-400/40 bg-amber-50/60 dark:bg-amber-900/15 dark:border-amber-500/30 p-2.5 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                      Out-of-range warnings
                    </div>
                    <ul className="space-y-1">
                      {(physics.details?.thermochem_validation_warnings ?? []).map((w, wi) => {
                        const humanised = w
                          .replace(/\bIsp_s\b/g, "Isp")
                          .replace(/\bc_star_m_s\b/g, "c*")
                          .replace(/\bT_flame_K\b/g, "T_flame");
                        return (
                          <li key={wi} className="flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300 leading-snug">
                            <AlertTriangle className="w-2.5 h-2.5 flex-shrink-0 mt-0.5" />
                            <span>{humanised}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="text-xs text-amber-600/70 dark:text-amber-400/60 leading-snug">
                      These metrics deviate &gt;15 % from published reference data. Check CEA card enthalpies and component formulas before using these results.
                    </p>
                  </div>
                )}
                {/* Action buttons: Copy summary + Download report */}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    onClick={handleCopy}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-all",
                      copied
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                        : "bg-muted/20 border-border/40 text-muted-foreground/70 hover:bg-muted/35 hover:border-border/60 hover:text-foreground/80",
                    )}
                    title="Copy simulation results to clipboard as formatted text"
                  >
                    {copied
                      ? <><Check className="w-3 h-3" /> Copied!</>
                      : <><Copy className="w-3 h-3" /> Copy summary</>
                    }
                  </button>
                  <input
                    type="text"
                    value={ballisticsDocRef}
                    onChange={e => setBallisticsDocRef(e.target.value)}
                    placeholder="Reference / Doc No. (optional)"
                    className="px-2 py-1.5 text-xs rounded-md border border-border/40 bg-background text-foreground/80 placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary/40 w-44"
                    title="Stamp a project reference onto the downloaded PDF"
                  />
                  <button
                    onClick={() => setShowFormulationPreview(true)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-all bg-muted/20 border-border/40 text-muted-foreground/70 hover:bg-muted/35 hover:border-border/60 hover:text-foreground/80"
                    title="Preview the formulation report before downloading"
                  >
                    <BookOpen className="w-3 h-3" /> Preview report
                  </button>
                  <div
                    className="relative"
                    onMouseEnter={() => setReportPopoverOpen(true)}
                    onMouseLeave={() => setReportPopoverOpen(false)}
                  >
                    <button
                      disabled={autoDownloadPreview}
                      onClick={() => {
                        setAutoDownloadPreview(true);
                        try {
                          downloadFormulationPDF({
                            formulation: f,
                            idx,
                            platform,
                            physics,
                            docReference: ballisticsDocRef || undefined,
                          });
                        } finally {
                          setAutoDownloadPreview(false);
                        }
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-all bg-muted/20 border-border/40 text-muted-foreground/70 hover:bg-primary/10 hover:border-primary/40 hover:text-primary/80 disabled:opacity-60 disabled:cursor-wait"
                      title="Download a formatted PDF report of this formulation"
                    >
                      <Download className="w-3 h-3" /> Download report
                    </button>
                    {/* Hover popover listing the saved file */}
                    <div
                      onMouseEnter={() => setReportPopoverOpen(true)}
                      onMouseLeave={() => setReportPopoverOpen(false)}
                      className={cn(
                        "absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 transition-opacity duration-150",
                        reportPopoverOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
                      )}
                    >
                      <div className="bg-popover border border-border/50 rounded-md shadow-lg px-2.5 py-2 text-[12px] whitespace-nowrap">
                        <p className="font-semibold text-foreground/70 mb-1 leading-none">Saves 1 file:</p>
                        <ul className="space-y-0.5">
                          <li className="flex items-center gap-1.5 text-foreground/60">
                            <span className="inline-block w-1.5 h-1.5 rounded-sm bg-blue-400/70 flex-shrink-0" />
                            {reportFilename}
                          </li>
                        </ul>
                      </div>
                      {/* Caret */}
                      <div className="flex justify-center">
                        <div className="w-2 h-1 overflow-hidden">
                          <div className="w-2 h-2 bg-popover border-r border-b border-border/50 rotate-45 -translate-y-1/2 mx-auto" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Motor performance chart — rocket/missile platforms only */}
          {isPhysicsComputed && physics?.details?.rocket_time_series &&
           ROCKET_PLATFORMS.has((platform ?? "").toLowerCase()) && (
            <div className="border border-border/40 rounded-lg p-3">
              <MotorPerformanceChart
                ts={physics.details.rocket_time_series}
                perf={perf}
                grainGeometryType={physics?.grain_profile?.geometry_type}
                grainProfile={physics?.grain_profile}
                grainGeometry={
                  physics?.grain_profile &&
                  !physics.grain_profile.auto_sized &&
                  physics.grain_profile.outer_diameter_mm != null
                    ? {
                        geometry_type: physics.grain_profile.geometry_type,
                        outer_diameter_mm: physics.grain_profile.outer_diameter_mm,
                        port_diameter_mm: physics.grain_profile.port_diameter_mm ?? 25,
                        n_segments: physics.grain_profile.n_segments ?? 4,
                        n_fins: physics.grain_profile.n_fins ?? 6,
                        n_star_points: physics.grain_profile.n_star_points ?? 5,
                        propellant_mass_kg: physics.details?.charge_mass_g != null
                          ? physics.details.charge_mass_g / 1000
                          : 1.0,
                      }
                    : undefined
                }
              />
              {/* Quick-reference NFPA / NAR motor class table — collapsed by default */}
              <div className="mt-3">
                <NfpaClassReferencePanel
                  totalImpulseNs={
                    physics.details.rocket_time_series.total_impulse_ns
                    ?? perf?.total_impulse_ns
                  }
                />
              </div>

              {/* Compare Geometries — show thrust curves for all 5 grain types side by side */}
              <div className="mt-3 border-t border-border/30 pt-3">
                {!geomCompareOpen ? (
                  <button
                    onClick={handleCompareGeometries}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all border-primary/30 bg-primary/5 text-primary/70 hover:bg-primary/10 hover:border-primary/50 hover:text-primary"
                  >
                    <BarChart2 className="w-3.5 h-3.5" />
                    Compare grain geometries
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
                        Grain Geometry Comparison
                      </span>
                      <button
                        onClick={() => setGeomCompareOpen(false)}
                        className="text-xs text-muted-foreground/50 hover:text-muted-foreground/80 underline transition-colors"
                      >
                        close
                      </button>
                    </div>
                    {geomCompareLoading && (
                      <div className="flex items-center gap-2 py-3">
                        <Loader2 className="w-4 h-4 animate-spin text-primary/50" />
                        <span className="text-[13px] text-muted-foreground/60">Running 5 geometry configurations…</span>
                      </div>
                    )}
                    {geomCompareError && (
                      <p className="text-xs text-red-500/70">Error: {geomCompareError}</p>
                    )}
                    {geomCompareData && !geomCompareLoading && (
                      <CompareGeometriesChart curves={geomCompareData} />
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Gun/mortar pressure-time + velocity-position mini-charts — gun, artillery, mortar platforms only */}
          {isPhysicsComputed && physics?.details?.ib_time_series &&
           IB_PLATFORMS.has((platform ?? "").toLowerCase()) && (
            <div className="border border-border/40 rounded-lg p-3 space-y-0">
              <GunPressureChart ts={physics.details.ib_time_series} />
              <GunVelocityPositionChart ts={physics.details.ib_time_series} />
            </div>
          )}

          {/* Safety Screening Card — shown whenever sensitivity data is available (physics or LLM) */}
          {(() => {
            const hasSensData = (
              f.sensitivity?.impact_j != null ||
              f.sensitivity?.friction_n != null ||
              f.sensitivity?.esd_mj != null
            );
            const effectiveSensTag: ProvenanceTag | undefined = isPhysicsComputed
              ? sensTag
              : hasSensData
                ? { metric: "sensitivity", source: "llm", label: "LLM estimate", color: "blue" }
                : undefined;
            return (
              <SafetyScreeningCard
                formSensitivity={f.sensitivity ?? undefined}
                physicsSensitivity={physics?.sensitivity}
                physicsAgeing={physics?.ageing}
                sensTag={effectiveSensTag}
                storageKey={formulationCompositionHash(f.composition)}
                storageConditions={f.stability?.storage_conditions}
                degradationNotes={f.stability?.degradation_notes}
                formulationLabel={f.label ?? `Candidate_${String.fromCharCode(65 + idx)}`}
              />
            );
          })()}
          {/* Analyst sensitivity notes (preserved below the card) */}
          {(f.sensitivity?.notes || (isPhysicsComputed && physics?.sensitivity?.note)) && (
            <div className="space-y-0.5">
              {f.sensitivity?.notes && (
                <p className="text-xs text-muted-foreground/60 leading-snug">{f.sensitivity.notes}</p>
              )}
              {isPhysicsComputed && physics?.sensitivity?.note && (
                <p className="text-xs text-amber-600/70 dark:text-amber-400/60 leading-snug">{physics.sensitivity.note}</p>
              )}
            </div>
          )}

          {/* Stability — only shown in pure-LLM mode when SafetyScreeningCard has no data to display.
               When physics is computed, DSC onset and shelf life appear in SafetyScreeningCard.
               When LLM sensitivity values exist, SafetyScreeningCard is visible and covers this block. */}
          {!isPhysicsComputed &&
           f.sensitivity?.impact_j == null &&
           f.sensitivity?.friction_n == null &&
           f.sensitivity?.esd_mj == null &&
           f.stability && (f.stability.thermal_onset_c != null || f.stability.shelf_life_years != null || f.stability.storage_conditions) && (
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">Stability</div>
                <ProvenanceBadge label="LLM estimate" color="amber" />
              </div>
              <div className="flex flex-wrap gap-2 mb-1.5">
                {f.stability.thermal_onset_c != null && (
                  <div className="px-2.5 py-1.5 bg-muted/15 border border-border/40 rounded text-xs font-mono">
                    DSC onset: <strong>{f.stability.thermal_onset_c} °C</strong>
                  </div>
                )}
                {f.stability.shelf_life_years != null && (
                  <div className="px-2.5 py-1.5 bg-muted/15 border border-border/40 rounded text-xs font-mono">
                    Shelf life: <strong>~{f.stability.shelf_life_years} yr</strong>
                  </div>
                )}
              </div>
              {f.stability.storage_conditions && (
                <p className="text-xs text-muted-foreground/65">Storage: {f.stability.storage_conditions}</p>
              )}
              {f.stability.degradation_notes && (
                <p className="text-xs text-amber-700/80 dark:text-amber-400/80 mt-0.5">{f.stability.degradation_notes}</p>
              )}
            </div>
          )}

          {/* Manufacturing + regulatory */}
          {f.manufacturing_considerations && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60 mb-1">Manufacturing</div>
              <p className="text-[13px] text-foreground/70 leading-relaxed">{f.manufacturing_considerations}</p>
            </div>
          )}
          {f.regulatory_notes && (
            <div className="flex items-start gap-2 px-3 py-2 bg-red-500/8 border border-red-500/25 rounded-md">
              <ShieldAlert className="w-3.5 h-3.5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-[13px] text-red-700 dark:text-red-400 leading-relaxed">{f.regulatory_notes}</p>
            </div>
          )}

          {/* Physics Details drawer (first formulation only, if physics data available) */}
          {isPhysicsComputed
            ? <DetailsDrawer physics={physics} platform={platform} onApplyOptimalOf={onApplyOptimalOf} composition={f.composition} formulationName={f.label ?? `Candidate ${String.fromCharCode(65 + idx)}`} />
            : idx === 0 && (
              <div className="flex items-start gap-1.5 px-2.5 py-2 bg-muted/10 border border-border/30 rounded text-xs text-muted-foreground/50 leading-snug">
                <Info className="w-3 h-3 flex-shrink-0 mt-0.5 opacity-60" />
                <span>Detailed physics modeling not available for this query — results are based on literature estimates.</span>
              </div>
            )
          }

          {/* Literature */}
          {f.literature_basis && (f.literature_basis.key_references?.length ?? 0) > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60 mb-1.5">Literature Basis</div>
              <div className="space-y-1.5">
                {f.literature_basis.key_references!.map((r, i) => (
                  <div key={i} className="px-3 py-2 bg-muted/12 border border-border/40 rounded-md">
                    <p className="text-xs font-medium text-foreground">{r.citation}</p>
                    {r.relevance && <p className="text-xs text-muted-foreground/75 mt-0.5">{r.relevance}</p>}
                    {r.doi && (
                      <a
                        href={`https://doi.org/${r.doi}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary/70 hover:text-primary transition-colors font-mono"
                      >
                        doi:{r.doi}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {showFormulationPreview && (
        <FormulationReportPreviewModal
          formulation={f}
          idx={idx}
          platform={platform}
          physics={physics}
          docReference={ballisticsDocRef || undefined}
          autoDownload={autoDownloadPreview}
          onClose={() => { setShowFormulationPreview(false); setAutoDownloadPreview(false); }}
        />
      )}
    </div>
  );
}

// ── Safety Overview Helpers ───────────────────────────────────────────────────────

function computeRecommendedIdx(
  formulations: Formulation[],
  physicsPerFormulation?: (PhysicsData | null)[],
  physics?: PhysicsData,
): number | null {
  if (formulations.length < 2) return null;
  const sevOrd: Record<string, number> = { green: 0, amber: 1, red: 2, unknown: 3 };
  const candidates = formulations
    .map((f, i) => {
      const phys = physicsPerFormulation?.[i] ?? (i === 0 ? physics : undefined);
      const merged: Partial<Record<SensMetric, number>> = {};
      const impact   = phys?.sensitivity?.impact_j   ?? f.sensitivity?.impact_j;
      const friction = phys?.sensitivity?.friction_n  ?? f.sensitivity?.friction_n;
      const esd      = phys?.sensitivity?.esd_mj      ?? f.sensitivity?.esd_mj;
      if (impact   != null) merged.impact_j   = impact;
      if (friction != null) merged.friction_n = friction;
      if (esd      != null) merged.esd_mj     = esd;
      if (phys?.sensitivity?.dsc_onset_c      != null) merged.dsc_onset_c      = phys.sensitivity.dsc_onset_c;
      if (phys?.sensitivity?.shelf_life_years != null) merged.shelf_life_years = phys.sensitivity.shelf_life_years;
      const entries = Object.entries(merged) as [SensMetric, number][];
      if (entries.length === 0) return null;
      const sevs = entries.map(([k, v]) => getSeverity(k, v));
      const overallSev = sevs.reduce(
        (w, s) => sevOrd[s] > sevOrd[w] ? s : w,
        "green" as "green" | "amber" | "red",
      );
      const greenCount = sevs.filter(s => s === "green").length;
      const relWorst = entries.reduce(
        (w, [k, v]) => {
          const rel = v / SENSITIVITY_THRESHOLDS[k].green;
          return rel < w ? rel : w;
        },
        Infinity,
      );
      return { idx: i, overallSevOrder: sevOrd[overallSev], greenCount, relWorst };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);
  if (candidates.length < 2) return null;
  candidates.sort((a, b) => {
    if (a.overallSevOrder !== b.overallSevOrder) return a.overallSevOrder - b.overallSevOrder;
    if (a.greenCount !== b.greenCount) return b.greenCount - a.greenCount;
    return b.relWorst - a.relWorst;
  });
  return candidates[0].idx;
}

// ── Safety Overview Table ─────────────────────────────────────────────────────────

function SafetyOverviewTable({
  formulations,
  physicsPerFormulation,
  physics,
  onSelectCard,
  recommendedIdx,
}: {
  formulations: Formulation[];
  physicsPerFormulation?: (PhysicsData | null)[];
  physics?: PhysicsData;
  onSelectCard: (idx: number) => void;
  recommendedIdx?: number | null;
}) {
  const [gridOpen, setGridOpen] = React.useState(false);

  if (formulations.length < 2) return null;

  const rows = formulations.map((f, i) => {
    const phys = physicsPerFormulation?.[i] ?? (i === 0 ? physics : undefined);
    const merged: Partial<Record<SensMetric, number>> = {};
    const impact   = phys?.sensitivity?.impact_j   ?? f.sensitivity?.impact_j;
    const friction = phys?.sensitivity?.friction_n  ?? f.sensitivity?.friction_n;
    const esd      = phys?.sensitivity?.esd_mj      ?? f.sensitivity?.esd_mj;
    if (impact   != null) merged.impact_j   = impact;
    if (friction != null) merged.friction_n = friction;
    if (esd      != null) merged.esd_mj     = esd;
    if (phys?.sensitivity?.dsc_onset_c      != null) merged.dsc_onset_c      = phys.sensitivity.dsc_onset_c;
    if (phys?.sensitivity?.shelf_life_years != null) merged.shelf_life_years = phys.sensitivity.shelf_life_years;

    const entries = Object.entries(merged) as [SensMetric, number][];
    const hasSafety = entries.length > 0;

    let overallSev: "green" | "amber" | "red" = "green";
    let worstMetric: { key: SensMetric; value: number } | null = null;

    if (hasSafety) {
      const sevs = entries.map(([k, v]) => ({ key: k, value: v, sev: getSeverity(k, v) }));
      const sevOrder: Record<string, number> = { red: 2, amber: 1, green: 0 };
      overallSev = sevs.reduce(
        (worst, s) => (sevOrder[s.sev] > sevOrder[worst] ? s.sev : worst),
        "green" as "green" | "amber" | "red",
      );
      const worstSevEntries = sevs.filter(s => s.sev === overallSev);
      worstMetric = worstSevEntries.reduce(
        (worst, s) => {
          const relScore  = s.value / SENSITIVITY_THRESHOLDS[s.key].green;
          const worstScore = worst ? worst.value / SENSITIVITY_THRESHOLDS[worst.key].green : Infinity;
          return relScore < worstScore ? { key: s.key, value: s.value } : worst;
        },
        null as { key: SensMetric; value: number } | null,
      );
    }

    return {
      idx: i,
      label: String.fromCharCode(65 + i),
      overallSev: hasSafety ? overallSev : ("unknown" as const),
      worstMetric,
      hasSafety,
      merged,
    };
  });

  const sevBadgeCls = {
    green:   "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
    amber:   "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
    red:     "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
    unknown: "bg-muted/30 text-muted-foreground/60 border-border/40",
  };
  const sevLabel = { green: "Low Risk", amber: "Moderate Risk", red: "Elevated Risk", unknown: "Unknown" };

  const allMetrics = Object.keys(SENSITIVITY_THRESHOLDS) as SensMetric[];
  const rowsWithSafety = rows.filter(r => r.hasSafety);
  const showGridToggle = rowsWithSafety.length >= 2;

  return (
    <div className="border border-border/50 rounded-xl overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2.5 bg-muted/15 border-b border-border/40">
        <ShieldAlert className="w-3.5 h-3.5 text-muted-foreground/50" />
        <span className="text-xs font-bold uppercase tracking-wider text-foreground">
          Safety Overview
        </span>
        <span className="text-xs text-muted-foreground/40 ml-1">— click a row to expand that candidate</span>
        {showGridToggle && (
          <button
            onClick={() => setGridOpen(o => !o)}
            className="ml-auto flex items-center gap-1 text-xs font-semibold text-muted-foreground/60 hover:text-foreground/70 transition-colors"
          >
            <LayoutGrid className="w-3 h-3" />
            Full grid
            <ChevronDown className={cn("w-3 h-3 transition-transform", gridOpen && "rotate-180")} />
          </button>
        )}
      </div>
      <div className="divide-y divide-border/30">
        {rows.map(row => {
          let worstText = "No safety data";
          if (row.hasSafety && row.worstMetric) {
            const t = SENSITIVITY_THRESHOLDS[row.worstMetric.key];
            const sev = getSeverity(row.worstMetric.key, row.worstMetric.value);
            const label = sev === "green" ? t.greenLabel : sev === "amber" ? t.amberLabel : t.redLabel;
            const displayVal = Number.isInteger(row.worstMetric.value)
              ? row.worstMetric.value
              : row.worstMetric.value.toFixed(1);
            worstText = `${t.label}: ${displayVal} ${t.unit} — ${label}`;
          }

          const isRec = recommendedIdx === row.idx;
          return (
            <button
              key={row.idx}
              onClick={() => onSelectCard(row.idx)}
              className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-muted/10 transition-colors text-left"
            >
              <div className="w-6 h-6 rounded-md flex items-center justify-center bg-muted/30 text-xs font-bold text-foreground/70 flex-shrink-0">
                {row.label}
              </div>
              <span className={cn("text-xs font-semibold px-1.5 py-0.5 rounded border leading-none flex-shrink-0 whitespace-nowrap", sevBadgeCls[row.overallSev])}>
                {sevLabel[row.overallSev]}
              </span>
              {isRec && (
                <span className="text-xs font-semibold px-1.5 py-0.5 rounded border bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 flex-shrink-0 flex items-center gap-1 leading-none whitespace-nowrap">
                  <Trophy className="w-2.5 h-2.5" />
                  Recommended
                </span>
              )}
              <span className="text-xs text-muted-foreground/60 flex-1 min-w-0 truncate">
                {row.hasSafety ? worstText : "No safety data"}
              </span>
              <ChevronDown className="w-3 h-3 text-muted-foreground/40 flex-shrink-0 -rotate-90" />
            </button>
          );
        })}
      </div>

      {showGridToggle && gridOpen && (
        <div className="border-t border-border/40 overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-muted/20">
                <th className="text-left px-3 py-2 font-semibold text-foreground whitespace-nowrap border-r border-border/30">
                  Metric
                </th>
                {rows.map(row => (
                  <th key={row.idx} className="px-3 py-2 font-bold text-foreground/70 text-center whitespace-nowrap border-r border-border/20 last:border-r-0">
                    {row.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20">
              {allMetrics.map(metric => {
                const t = SENSITIVITY_THRESHOLDS[metric];
                const anyHasMetric = rows.some(r => r.merged[metric] != null);
                if (!anyHasMetric) return null;
                return (
                  <tr key={metric} className="hover:bg-muted/5">
                    <td className="px-3 py-2 font-medium text-foreground whitespace-nowrap border-r border-border/30">
                      {t.label}
                      <span className="ml-1 text-foreground/60">({t.unit})</span>
                    </td>
                    {rows.map(row => {
                      const val = row.merged[metric];
                      if (val == null) {
                        return (
                          <td key={row.idx} className="px-3 py-2 text-center border-r border-border/20 last:border-r-0">
                            <span className="text-muted-foreground/30">—</span>
                          </td>
                        );
                      }
                      const sev = getSeverity(metric, val);
                      const cellCls = {
                        green: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
                        amber: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
                        red:   "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
                      }[sev];
                      const sevText = sev === "green" ? t.greenLabel : sev === "amber" ? t.amberLabel : t.redLabel;
                      const displayVal = Number.isInteger(val) ? val : val.toFixed(1);
                      return (
                        <td key={row.idx} className="px-3 py-2 text-center border-r border-border/20 last:border-r-0">
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="font-mono font-semibold text-foreground/80">{displayVal}</span>
                            <span className={cn("text-[13px] font-semibold px-1 py-0.5 rounded border leading-none whitespace-nowrap", cellCls)}>
                              {sevText}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Solver Flags ─────────────────────────────────────────────────────────────────

type SolverFlag = "physics" | "heuristic" | "not_run";

interface SolverFlags {
  rocket: SolverFlag;
  ib: SolverFlag;
  detonation: SolverFlag;
  ageing: SolverFlag;
  sensitivity: SolverFlag;
}

function computeSolverFlags(
  physicsArr: (PhysicsData | null)[] | undefined,
  physics: PhysicsData | undefined,
): SolverFlags {
  const all = [...(physicsArr ?? []), physics].filter((p): p is PhysicsData => p != null);
  if (all.length === 0) return { rocket: "not_run", ib: "not_run", detonation: "not_run", ageing: "not_run", sensitivity: "not_run" };

  const firstWithBlocks = all.find(p => p.solverBlocks != null);
  if (firstWithBlocks?.solverBlocks) {
    const sb = firstWithBlocks.solverBlocks;
    return {
      rocket:      sb.rocketPerformance.provenance as SolverFlag,
      ib:          sb.interiorBallistics.provenance as SolverFlag,
      detonation:  sb.detonation.provenance as SolverFlag,
      ageing:      sb.stability.provenance as SolverFlag,
      sensitivity: sb.sensitivity.provenance as SolverFlag,
    };
  }

  const hasRocketMetrics = all.some(p => p.isp_of_curve != null || p.top_metrics?.specific_impulse_s != null);
  const hasIbTimeSeries  = all.some(p => p.details?.rocket_time_series != null || p.details?.ib_time_series != null);
  const hasAgeingData    = all.some(p => p.ageing != null);
  const hasSensData      = all.some(p => p.sensitivity != null);
  return {
    rocket:      hasRocketMetrics ? "physics"   : "heuristic",
    ib:          hasIbTimeSeries  ? "physics"   : "heuristic",
    detonation:  "not_run",
    ageing:      hasAgeingData    ? "heuristic" : "not_run",
    sensitivity: hasSensData      ? "heuristic" : "not_run",
  };
}

function SolverStatusPill({ flags }: { flags: SolverFlags }) {
  const items: { key: string; flag: SolverFlag }[] = [
    { key: "Rocket", flag: flags.rocket },
    { key: "IB",     flag: flags.ib },
    { key: "Detn",   flag: flags.detonation },
    { key: "Ageing", flag: flags.ageing },
    { key: "Sens",   flag: flags.sensitivity },
  ];
  const symbol = (f: SolverFlag) => f === "physics" ? "✓" : f === "heuristic" ? "Δ" : "–";
  const cls    = (f: SolverFlag) =>
    f === "physics"   ? "text-emerald-300" :
    f === "heuristic" ? "text-blue-300" :
    "text-muted-foreground/35";
  return (
    <span
      className="text-xs font-mono font-semibold px-1.5 py-0.5 rounded border bg-muted/20 border-border/40 text-muted-foreground/60 cursor-default whitespace-nowrap hidden sm:inline-flex items-center gap-0"
      title="Solvers: ✓ fully physics-based · Δ heuristic/partial · – not run for this scenario"
    >
      <span className="text-muted-foreground/50 mr-0.5">Solvers:</span>
      {items.map((item, i) => (
        <React.Fragment key={item.key}>
          {i > 0 && <span className="text-muted-foreground/25 mx-0.5">·</span>}
          <span className={cls(item.flag)}>{item.key} {symbol(item.flag)}</span>
        </React.Fragment>
      ))}
    </span>
  );
}

function CandidatePicker({
  formulations,
  selectedIdx,
  onSelect,
  onRename,
}: {
  formulations: Formulation[];
  selectedIdx: number;
  onSelect: (i: number) => void;
  onRename?: (idx: number, newLabel: string) => void;
}) {
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editValue, setEditValue]   = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const startEdit = (i: number) => {
    setEditValue(formulations[i]?.label ?? `Candidate ${String.fromCharCode(65 + i)}`);
    setEditingIdx(i);
  };

  useEffect(() => {
    if (editingIdx !== null) inputRef.current?.focus();
  }, [editingIdx]);

  const commitEdit = () => {
    if (editingIdx === null) return;
    const trimmed = editValue.trim();
    if (trimmed) onRename?.(editingIdx, trimmed);
    setEditingIdx(null);
  };

  const cancelEdit = () => setEditingIdx(null);

  if (formulations.length < 2) return null;
  return (
    <div className="flex items-center gap-1.5 mb-3 flex-wrap">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/50 mr-1">Candidate:</span>
      {formulations.map((f, i) => {
        const defaultLabel = `Candidate ${String.fromCharCode(65 + i)}`;
        const displayLabel = f.label ?? defaultLabel;
        const isSelected   = selectedIdx === i;
        const isEditing    = editingIdx === i;

        if (isEditing) {
          return (
            <div key={i} className="flex items-center gap-1">
              <input
                ref={inputRef}
                value={editValue}
                onChange={e => setEditValue(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter")  { e.preventDefault(); commitEdit(); }
                  if (e.key === "Escape") { e.preventDefault(); cancelEdit(); }
                }}
                className="h-6 px-1.5 text-xs rounded border border-primary/40 bg-background text-foreground outline-none focus:ring-1 focus:ring-primary/40 w-36"
                placeholder={defaultLabel}
              />
              <button
                onClick={commitEdit}
                title="Confirm rename"
                className="w-5 h-5 flex items-center justify-center rounded text-emerald-600 hover:bg-emerald-500/10 transition-colors"
              >
                <Check className="w-3 h-3" />
              </button>
              <button
                onClick={cancelEdit}
                title="Cancel"
                className="w-5 h-5 flex items-center justify-center rounded text-muted-foreground/40 hover:bg-muted/20 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        }

        return (
          <div key={i} className="relative group/candtip">
            <div
              className={cn(
                "flex items-center rounded-md overflow-hidden border transition-colors",
                isSelected
                  ? "border-primary/40 bg-primary/10"
                  : "border-border/40 bg-muted/20 hover:bg-muted/35",
              )}
            >
              <button
                onClick={() => onSelect(i)}
                className={cn(
                  "w-6 h-6 text-xs font-bold transition-colors",
                  isSelected ? "text-primary" : "text-muted-foreground/60",
                )}
              >
                {String.fromCharCode(65 + i)}
              </button>
              {isSelected && (
                <>
                  <span
                    className="text-xs text-muted-foreground/70 px-1 max-w-[140px] truncate leading-none"
                    title={displayLabel}
                  >
                    {displayLabel}
                  </span>
                  {onRename && (
                    <button
                      onClick={() => startEdit(i)}
                      title="Rename this candidate"
                      className="w-5 h-full flex items-center justify-center text-muted-foreground/30 hover:text-primary/60 transition-colors pr-0.5"
                    >
                      <Pencil className="w-2.5 h-2.5" />
                    </button>
                  )}
                </>
              )}
            </div>
            {!isSelected && (
              <div
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 opacity-0 group-hover/candtip:opacity-100 transition-opacity duration-150 whitespace-nowrap"
              >
                <div className="bg-popover text-popover-foreground text-xs px-2 py-1 rounded shadow-md border border-border/40">
                  {displayLabel}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ModelSectionHeader({
  title,
  subtitle,
  flag,
}: {
  title: string;
  subtitle?: string;
  flag?: SolverFlag;
}) {
  const flagCls =
    flag === "physics"   ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30" :
    flag === "heuristic" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30" :
    "bg-muted/20 text-muted-foreground/40 border-border/40";
  const flagLabel = flag === "physics" ? "physics" : flag === "heuristic" ? "heuristic" : "not run";
  return (
    <div className="mb-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-bold text-foreground">{title}</span>
        {flag && (
          <span className={cn("text-xs font-semibold px-1.5 py-0.5 rounded border", flagCls)}>{flagLabel}</span>
        )}
      </div>
      {subtitle && (
        <p className="text-xs text-muted-foreground/75 mt-0.5 leading-snug">{subtitle}</p>
      )}
    </div>
  );
}

// ── Station Parametric Sweep ──────────────────────────────────────────────────
const N_SWEEP_PTS = 15;

function logRange(lo: number, hi: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => lo * Math.pow(hi / lo, i / (n - 1)));
}

interface StationSweepPoint {
  x: number;
  isp: number | null;
  cstar: number | null;
  T_flame: number | null;
}

interface StationSweepCardProps {
  components: Array<{ component: string; role: string; mass_fraction: number; cas?: string | null; notes?: string | null }>;
  propellantClass: string;
  platform: string;
  formName: string;
  currentPc: number;
  currentEps: number;
}

function StationSweepCard({ components, propellantClass, platform, formName, currentPc, currentEps }: StationSweepCardProps) {
  const [axis, setAxis] = React.useState<"pc" | "eps">("eps");
  const [sweepPoints, setSweepPoints] = React.useState<StationSweepPoint[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const chartRef = React.useRef<HTMLDivElement>(null);

  // Stable key that changes whenever sweep inputs change — used by the
  // re-run effect so the chart updates automatically on candidate switch.
  const sweepKey = React.useMemo(() => {
    const compKey = components.map(c => `${c.component}:${c.mass_fraction}`).sort().join(",");
    return `${compKey}|${propellantClass}|${platform}|${currentPc}|${currentEps}`;
  }, [components, propellantClass, platform, currentPc, currentEps]);

  // axisRef lets the sweep-key effect always use the current axis value
  // without needing axis in its deps (axis changes are handled by handleAxisChange).
  const axisRef = React.useRef(axis);
  axisRef.current = axis;

  const doSweep = async (sweepAxis: "pc" | "eps", signal: AbortSignal) => {
    setSweepPoints([]);
    setProgress(0);

    const body = {
      name: formName,
      platform,
      objective: "performance",
      propellant_class: propellantClass,
      components: components.map(c => ({ component: c.component, role: c.role, mass_fraction: c.mass_fraction })),
      chamber_pressure_mpa: currentPc,
      nozzle_expansion_ratio: currentEps,
      sweep_axis: sweepAxis,
      n_points: N_SWEEP_PTS,
    };

    let res: Response;
    try {
      res = await fetch("/api/ballistics/evaluate/sweep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
      });
    } catch (e: unknown) {
      if (signal.aborted) return;
      setError((e as Error).message ?? "Sweep request failed");
      return;
    }

    if (!res.ok || !res.body) {
      setError(`HTTP ${res.status}`);
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    const pts: StationSweepPoint[] = [];

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done || signal.aborted) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          let event: Record<string, unknown>;
          try { event = JSON.parse(line.slice(6)) as Record<string, unknown>; } catch { continue; }
          if (event.type === "point") {
            pts.push({
              x:       event.x        as number,
              isp:     (event.isp_delivered_s    as number | null) ?? null,
              cstar:   (event.c_star_m_s         as number | null) ?? null,
              T_flame: (event.flame_temperature_k as number | null) ?? null,
            });
            setSweepPoints([...pts]);
            setProgress(Math.round(((event.index as number) + 1) / (event.total as number) * 100));
          } else if (event.type === "error") {
            setError((event.message as string) ?? "Sweep error");
            return;
          } else if (event.type === "done") {
            setProgress(100);
          }
        }
      }
    } finally {
      reader.cancel().catch(() => undefined);
    }
  };

  const startSweep = (sweepAxis: "pc" | "eps") => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    doSweep(sweepAxis, ctrl.signal).finally(() => {
      if (!ctrl.signal.aborted) setLoading(false);
    });
  };

  // Re-run whenever the formulation composition, Pc, or ε changes —
  // keeps the chart in sync when the user switches candidates.
  React.useEffect(() => {
    startSweep(axisRef.current);
    return () => abortRef.current?.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sweepKey]);

  const handleAxisChange = (newAxis: "pc" | "eps") => {
    setAxis(newAxis);
    startSweep(newAxis);
  };

  const axisProps = {
    tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };
  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };
  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  const currentX = axis === "pc" ? currentPc : currentEps;
  // Find the sweep point closest to the current operating value
  const closestPt = sweepPoints.length > 0
    ? sweepPoints.reduce((best, p) => Math.abs(p.x - currentX) < Math.abs(best.x - currentX) ? p : best)
    : null;
  const currentIsp = closestPt?.isp ?? null;

  const handleDownloadCSV = () => {
    if (sweepPoints.length === 0) return;
    const header = axis === "pc"
      ? "chamber_pressure_mpa,isp_delivered_s,characteristic_velocity_m_s,flame_temperature_K"
      : "expansion_ratio,isp_delivered_s,characteristic_velocity_m_s,flame_temperature_K";
    const rows = sweepPoints.map(p => `${p.x.toFixed(4)},${p.isp ?? ""},${p.cstar ?? ""},${p.T_flame ?? ""}`);
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `station_sweep_${axis}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  const chartData = React.useMemo(
    () => sweepPoints.filter(p => p.isp != null).map(p => ({ x: p.x, isp: p.isp! })),
    [sweepPoints],
  );

  return (
    <div className="rounded-md border border-border/30 bg-background/30 p-3 space-y-2.5">
      {/* Header + toggle */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <p className="text-xs font-bold text-foreground uppercase tracking-wide">Parametric Sweep</p>
          <p className="text-[13px] text-muted-foreground/40 leading-tight mt-0.5">Vary one parameter — see <ISp />, <CStar />, <Tf /></p>
        </div>
        <div className="flex items-center gap-px rounded border border-border/30 overflow-hidden text-xs">
          {(["eps", "pc"] as const).map(a => (
            <button
              key={a}
              onClick={() => handleAxisChange(a)}
              disabled={loading}
              className={cn(
                "px-2.5 py-1 transition-colors font-semibold whitespace-nowrap",
                axis === a
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground/70 hover:bg-muted/30 disabled:opacity-40",
              )}
            >
              {a === "eps" ? "Sweep ε" : "Sweep P\u2080"}
            </button>
          ))}
        </div>
      </div>

      {/* Progress bar */}
      {loading && (
        <div className="w-full h-1 bg-muted/20 rounded-full overflow-hidden">
          <div
            className="h-full bg-primary/60 transition-all duration-200 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {error && !loading && (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      )}

      {/* Empty loading state */}
      {sweepPoints.length === 0 && loading && (
        <div className="h-32 flex items-center justify-center">
          <span className="text-[13px] text-muted-foreground/40 animate-pulse">Computing sweep points… ({progress}%)</span>
        </div>
      )}

      {/* Chart */}
      {chartData.length > 0 && (
        <div>
          {/* Current-point legend */}
          <div className="flex items-center justify-between mb-1 flex-wrap gap-1">
            {currentIsp != null && (
              <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 font-mono">
                <span className="inline-block w-2 h-2 rounded-full bg-amber-500 flex-shrink-0" />
                Current {axis === "pc" ? `P_c = ${currentPc.toFixed(1)} MPa` : `ε = ${currentEps.toFixed(1)}`}
                {" "}({currentIsp.toFixed(0)} s)
              </span>
            )}
            {loading && <span className="text-[13px] text-muted-foreground/40 font-mono">{progress}%</span>}
          </div>

          <div className="h-96 w-full px-16" ref={chartRef}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart margin={{ top: 6, right: 24, bottom: 28, left: 20 }}>
                <CartesianGrid {...gridProps} />
                <XAxis
                  dataKey="x"
                  type="number"
                  domain={["dataMin", "dataMax"]}
                  label={{
                    value: axis === "pc" ? "Chamber pressure P_c (MPa)" : "Expansion ratio ε = Ae/At",
                    position: "insideBottom",
                    offset: -14,
                    fontSize: 17,
                    fontWeight: 700,
                    fill: "hsl(var(--foreground))",
                  }}
                  tickFormatter={(v: number) => v >= 10 ? v.toFixed(0) : v.toFixed(1)}
                  {...axisProps}
                />
                <YAxis
                  type="number"
                  domain={["auto", "auto"]}
                  tickCount={5}
                  tickFormatter={(v: number) => v.toFixed(1)}
                  label={<IspSvgAxisLabel prefix="del." />}
                  width={76}
                  {...axisProps}
                />
                <ReTooltip
                  content={
                    <IspTooltipContent
                      labelFormatter={(l: number) =>
                        axis === "pc"
                          ? `P_c = ${Number(l).toFixed(2)} MPa`
                          : `ε = ${Number(l).toFixed(1)}`
                      }
                      seriesColor={CHART_COLORS.isp}
                    />
                  }
                />
                <Line
                  data={chartData}
                  type="monotone"
                  dataKey="isp"
                  stroke={CHART_COLORS.isp}
                  strokeWidth={2.2}
                  dot={false}
                  isAnimationActive={false}
                  name="Isp delivered"
                />
                {currentIsp != null && (
                  <ReferenceDot
                    x={currentX}
                    y={currentIsp}
                    r={5}
                    fill={CHART_COLORS.tf}
                    stroke="white"
                    strokeWidth={2.2}
                  />
                )}
                <ReferenceLine
                  x={currentX}
                  stroke={CHART_COLORS.tf + "80"}
                  strokeDasharray="4 3"
                  strokeWidth={1}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* c* / T_flame at closest point to current operating value */}
          {closestPt && (closestPt.cstar != null || closestPt.T_flame != null) && (
            <div className="flex gap-2 mt-2 flex-wrap">
              {closestPt.cstar != null && (
                <div className="px-2 py-1.5 bg-muted/10 border border-border/30 rounded text-center min-w-[90px]">
                  <div className="text-[12px] text-muted-foreground/50 uppercase tracking-wide"><CStar /> (at current)</div>
                  <div className="text-[13px] font-mono font-bold text-foreground/80">
                    {closestPt.cstar.toFixed(1)} <span className="font-normal text-[12px]">m/s</span>
                  </div>
                </div>
              )}
              {closestPt.T_flame != null && (
                <div className="px-2 py-1.5 bg-muted/10 border border-border/30 rounded text-center min-w-[90px]">
                  <div className="text-[12px] text-muted-foreground/50 uppercase tracking-wide"><Tf /> (at current)</div>
                  <div className="text-[13px] font-mono font-bold text-foreground/80">
                    {closestPt.T_flame.toFixed(0)} <span className="font-normal text-[12px]">K</span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 mt-2">
            <ExportButton onClick={handleDownloadCSV} label="Download CSV" />
            <ExportButton
              onClick={() => chartRef.current && downloadSvgAsPng(chartRef.current, `station_sweep_${axis}.png`)}
              label="Download PNG"
            />
          </div>
        </div>
      )}

      <p className="text-[13px] text-muted-foreground/35 leading-snug">
        {N_SWEEP_PTS} points on a logarithmic scale
        {axis === "pc" ? " · P_c 0.5–20 MPa · fixed ε" : " · ε 2–200 · fixed P_c"}.
        Each point runs the full thermochemistry + nozzle-correction pipeline.
      </p>
    </div>
  );
}

function StationMultiPicker({
  formulations,
  selectedIndices,
  onToggle,
  availableIndices,
}: {
  formulations: Formulation[];
  selectedIndices: number[];
  onToggle: (i: number) => void;
  availableIndices: number[];
}) {
  if (availableIndices.length < 2) return null;
  return (
    <div className="flex items-center gap-1.5 mb-3 flex-wrap">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/50 mr-1">Compare:</span>
      {availableIndices.map(i => {
        const f = formulations[i];
        const defaultLabel = `Candidate ${String.fromCharCode(65 + i)}`;
        const displayLabel = f?.label ?? defaultLabel;
        const isSelected = selectedIndices.includes(i);
        const shortExtra = displayLabel !== defaultLabel ? ` · ${displayLabel}` : "";
        return (
          <button
            key={i}
            onClick={() => onToggle(i)}
            title={displayLabel}
            className={cn(
              "flex items-center gap-1 px-2 h-6 text-xs font-bold rounded-md border transition-colors",
              isSelected
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border/40 bg-muted/20 text-muted-foreground/60 hover:bg-muted/35",
            )}
          >
            {String.fromCharCode(65 + i)}
            {isSelected && shortExtra && (
              <span className="text-[13px] font-normal text-muted-foreground/70 truncate max-w-[120px]">{shortExtra}</span>
            )}
          </button>
        );
      })}
      {selectedIndices.length === 0 && (
        <span className="text-[13px] text-muted-foreground/40 ml-1">Select candidates to compare</span>
      )}
    </div>
  );
}

const STATION_PROP_ROWS: { label: string; key: keyof NozzleStation; dec?: number; unit?: string }[] = [
  { label: "P",             key: "P_MPa",        dec: 4, unit: "MPa"      },
  { label: "T",             key: "T_K",          dec: 1, unit: "K"        },
  { label: "ρ",             key: "rho_kg_m3",    dec: 3, unit: "kg/m³"   },
  { label: "h",             key: "h_kJ_kg",      dec: 1, unit: "kJ/kg"   },
  { label: "u",             key: "u_kJ_kg",      dec: 1, unit: "kJ/kg"   },
  { label: "g",             key: "g_kJ_kg",      dec: 0, unit: "kJ/kg"   },
  { label: "s",             key: "s_kJ_kgK",     dec: 4, unit: "kJ/kg·K" },
  { label: "MW",            key: "MW",           dec: 3, unit: "g/mol"   },
  { label: "Cp",            key: "Cp_kJ_kgK",    dec: 4, unit: "kJ/kg·K" },
  { label: "γ",             key: "gamma",        dec: 4                  },
  { label: "Sonic vel",     key: "sonic_vel_m_s",dec: 1, unit: "m/s"     },
  { label: "Mach",          key: "mach",         dec: 3                  },
  { label: "μ",             key: "mu_Pa_s",      dec: 6, unit: "Pa·s"    },
  { label: "k",             key: "k_W_mK",       dec: 4, unit: "W/m·K"  },
  { label: "Pr",            key: "Pr",           dec: 4                  },
  { label: "(∂lnV/∂lnP)ₜ", key: "dlnV_dlnP",    dec: 5                  },
  { label: "(∂lnV/∂lnT)ₚ", key: "dlnV_dlnT",    dec: 5                  },
];

const NOZZLE_STATIONS_ORDER: { key: "chamber" | "throat" | "exit"; label: string }[] = [
  { key: "chamber", label: "Chamber" },
  { key: "throat",  label: "Throat"  },
  { key: "exit",    label: "Exit"    },
];

function NozzleStationsComparePanel({
  candidates,
}: {
  candidates: Array<{ ns: NozzleStations; label: string; caseName?: string }>;
}) {
  const [mfExpanded, setMfExpanded] = React.useState(false);

  if (candidates.length === 1) {
    return <NozzleStationsPanel ns={candidates[0].ns} caseName={candidates[0].caseName} />;
  }

  const DELTA_THRESHOLD = 0.5;
  const showDelta = candidates.length === 2;
  const fv = (v: number | null | undefined, dec = 4) => v != null ? v.toFixed(dec) : "—";
  const pctDiff = (a: number | null | undefined, b: number | null | undefined): number | null => {
    if (a == null || b == null || a === 0) return null;
    return ((b - a) / Math.abs(a)) * 100;
  };

  const colsPerStation = candidates.length + (showDelta ? 1 : 0);
  const anyReport = candidates.some(c => c.ns.report_text);

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="text-xs font-bold uppercase tracking-wider text-foreground">
          Station Properties — {candidates.length} candidates
          {showDelta && (
            <span className="ml-2 text-[13px] font-normal text-muted-foreground/40">
              · Δ% highlighted when |diff| &gt; {DELTA_THRESHOLD}%
            </span>
          )}
        </div>
        {anyReport && (
          <div className="flex gap-1.5 flex-wrap">
            {candidates.filter(c => c.ns.report_text).map((c, ci) => (
              <button
                key={ci}
                onClick={() => {
                  const blob = new Blob([c.ns.report_text!], { type: "text/plain" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `${(c.caseName || c.label || "cea").replace(/\s+/g, "_")}_cea_report.txt`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded border bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-400 hover:bg-sky-500/20 transition-all whitespace-nowrap"
              >
                ↓ CEA: {c.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {/* Comparison table */}
      <div className="overflow-x-auto rounded-md border border-border/30">
        <table className="w-full text-xs font-mono">
          <thead>
            <tr className="bg-muted/30 border-b border-border/20">
              <th
                rowSpan={2}
                className="text-left px-2 py-1.5 font-bold text-foreground w-40 font-sans border-r border-border/30 align-middle"
              >
                Property
              </th>
              {NOZZLE_STATIONS_ORDER.map(({ key, label }) => (
                <th
                  key={key}
                  colSpan={colsPerStation}
                  className="text-center px-2 py-1 font-bold text-foreground border-r border-border/30 last:border-r-0 font-sans"
                >
                  {label}
                </th>
              ))}
            </tr>
            <tr className="bg-muted/20 border-b border-border/30">
              {NOZZLE_STATIONS_ORDER.map(({ key: sKey }) => (
                <React.Fragment key={sKey}>
                  {candidates.map((c, ci) => (
                    <th
                      key={ci}
                      className="text-right px-2 py-1 font-semibold text-foreground whitespace-nowrap text-[13px] font-sans"
                    >
                      {c.label}
                    </th>
                  ))}
                  {showDelta && (
                    <th className="text-center px-1 py-1 text-foreground whitespace-nowrap text-[13px] font-sans border-r border-border/20 last:border-r-0 font-normal">
                      Δ%
                    </th>
                  )}
                </React.Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {STATION_PROP_ROWS.map(({ label, key, dec = 4, unit }, ri) => {
              const anyHasData = candidates.some(c =>
                NOZZLE_STATIONS_ORDER.some(s => c.ns[s.key][key] != null)
              );
              if (!anyHasData) return null;
              return (
                <tr key={key} className={ri % 2 === 0 ? "bg-background/40" : "bg-muted/10"}>
                  <td className="px-2 py-1 text-foreground font-sans text-xs whitespace-nowrap border-r border-border/30">
                    {label}
                    {unit && <span className="text-foreground ml-0.5">({unit})</span>}
                  </td>
                  {NOZZLE_STATIONS_ORDER.map(({ key: sKey }) => (
                    <React.Fragment key={sKey}>
                      {candidates.map((c, ci) => (
                        <td key={ci} className="px-2 py-1 text-right tabular-nums text-foreground/80">
                          {fv(c.ns[sKey][key] as number | null, dec)}
                        </td>
                      ))}
                      {showDelta && (() => {
                        const a = candidates[0].ns[sKey][key] as number | null | undefined;
                        const b = candidates[1].ns[sKey][key] as number | null | undefined;
                        const diff = pctDiff(a, b);
                        const isLarge = diff != null && Math.abs(diff) > DELTA_THRESHOLD;
                        return (
                          <td
                            className={cn(
                              "px-1 py-1 text-center tabular-nums text-[13px] border-r border-border/20 last:border-r-0",
                              diff == null
                                ? "text-muted-foreground/30"
                                : isLarge
                                ? "font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10"
                                : "text-muted-foreground/50",
                            )}
                          >
                            {diff == null ? "—" : `${diff > 0 ? "+" : ""}${diff.toFixed(1)}`}
                          </td>
                        );
                      })()}
                    </React.Fragment>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Performance mini-cards per candidate */}
      <div className="space-y-2">
        {candidates.map((c, ci) => {
          const pf = c.ns.performance;
          const hasAny = pf.c_star_m_s != null || pf.CF_vac != null || pf.Pc_over_Pe != null || pf.ve_vac_m_s != null;
          if (!hasAny) return null;
          return (
            <div key={ci}>
              <div className="text-[13px] font-semibold text-foreground uppercase tracking-wide mb-1">
                {c.label}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {pf.c_star_m_s != null && (
                  <div className="px-2 py-1.5 bg-muted/10 border border-border/30 rounded text-center">
                    <div className="text-[13px] text-foreground uppercase tracking-wide">c*</div>
                    <div className="text-[13px] font-mono font-bold text-foreground/80">
                      {pf.c_star_m_s.toFixed(1)} <span className="font-normal">m/s</span>
                    </div>
                  </div>
                )}
                {pf.CF_vac != null && (
                  <div className="px-2 py-1.5 bg-muted/10 border border-border/30 rounded text-center">
                    <div className="text-[13px] text-foreground uppercase tracking-wide">C_F (vac)</div>
                    <div className="text-[13px] font-mono font-bold text-foreground/80">{pf.CF_vac.toFixed(4)}</div>
                  </div>
                )}
                {pf.Pc_over_Pe != null && (
                  <div className="px-2 py-1.5 bg-muted/10 border border-border/30 rounded text-center">
                    <div className="text-[13px] text-foreground uppercase tracking-wide">Pc / Pe</div>
                    <div className="text-[13px] font-mono font-bold text-foreground/80">{pf.Pc_over_Pe.toFixed(2)}</div>
                  </div>
                )}
                {pf.ve_vac_m_s != null && (
                  <div className="px-2 py-1.5 bg-muted/10 border border-border/30 rounded text-center">
                    <div className="text-[13px] text-foreground uppercase tracking-wide">v_e (vac)</div>
                    <div className="text-[13px] font-mono font-bold text-foreground/80">
                      {pf.ve_vac_m_s.toFixed(0)} <span className="font-normal">m/s</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {/* Mole fractions per candidate */}
      {candidates.some(c => Object.keys(c.ns.mole_fractions ?? {}).length > 0) && (
        <div className="rounded-md border border-border/30">
          <button
            onClick={() => setMfExpanded(x => !x)}
            className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-foreground hover:text-foreground/80 transition-colors"
          >
            <span>Mole Fractions</span>
            <span>{mfExpanded ? "▲" : "▼"}</span>
          </button>
          {mfExpanded && (
            <div className="border-t border-border/20 divide-y divide-border/10">
              {candidates.map((c, ci) => {
                const mf = c.ns.mole_fractions ?? {};
                if (Object.keys(mf).length === 0) return null;
                return (
                  <div key={ci} className="px-3 py-2">
                    <div className="text-[13px] font-semibold text-foreground uppercase tracking-wide mb-1">
                      {c.label}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-0.5">
                      {Object.entries(mf)
                        .sort((a, b) => b[1] - a[1])
                        .map(([sp, frac]) => (
                          <div key={sp} className="flex justify-between text-xs font-mono py-0.5">
                            <span className="text-foreground/70">{sp}</span>
                            <span className="text-muted-foreground/60">{frac.toFixed(5)}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {candidates.some(c => c.ns.note) && (
        <div className="space-y-0.5">
          {candidates.map((c, ci) =>
            c.ns.note ? (
              <p key={ci} className="text-xs text-amber-700 dark:text-amber-400 italic">
                {c.label}: {c.ns.note}
              </p>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}

function NozzleStationsPanel({ ns, caseName }: { ns: NozzleStations; caseName?: string }) {
  const [mfExpanded, setMfExpanded] = React.useState(false);
  const pf = ns.performance;
  const isCEA = ns.provenance === "rocketcea";
  const cols: { label: string; stn: NozzleStation }[] = [
    { label: "Chamber", stn: ns.chamber },
    { label: "Throat",  stn: ns.throat  },
    { label: "Exit",    stn: ns.exit    },
  ];
  const fv = (v: number | null | undefined, dec = 4) =>
    v != null ? v.toFixed(dec) : "—";
  type PropRow = { label: string; key: keyof NozzleStation; dec?: number; unit?: string };
  const rows: PropRow[] = [
    { label: "P",                key: "P_MPa",        dec: 4, unit: "MPa"      },
    { label: "T",                key: "T_K",          dec: 1, unit: "K"        },
    { label: "ρ",                key: "rho_kg_m3",    dec: 3, unit: "kg/m³"   },
    { label: "h",                key: "h_kJ_kg",      dec: 1, unit: "kJ/kg"   },
    { label: "u",                key: "u_kJ_kg",      dec: 1, unit: "kJ/kg"   },
    { label: "g",                key: "g_kJ_kg",      dec: 0, unit: "kJ/kg"   },
    { label: "s",                key: "s_kJ_kgK",     dec: 4, unit: "kJ/kg·K" },
    { label: "MW",               key: "MW",           dec: 3, unit: "g/mol"   },
    { label: "Cp",               key: "Cp_kJ_kgK",    dec: 4, unit: "kJ/kg·K" },
    { label: "γ",                key: "gamma",        dec: 4                  },
    { label: "Sonic vel",        key: "sonic_vel_m_s",dec: 1, unit: "m/s"     },
    { label: "Mach",             key: "mach",         dec: 3                  },
    { label: "μ",                key: "mu_Pa_s",      dec: 6, unit: "Pa·s"    },
    { label: "k",                key: "k_W_mK",       dec: 4, unit: "W/m·K"  },
    { label: "Pr",               key: "Pr",           dec: 4                  },
    { label: "(∂lnV/∂lnP)ₜ",    key: "dlnV_dlnP",    dec: 5                  },
    { label: "(∂lnV/∂lnT)ₚ",    key: "dlnV_dlnT",    dec: 5                  },
  ];
  const mf = ns.mole_fractions ?? {};

  return (
    <div className="space-y-3">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div className="text-xs font-bold uppercase tracking-wider text-foreground">
          Station Properties&nbsp;
          <span className={`px-1 py-px rounded text-[13px] font-bold ${isCEA ? "bg-green-500/15 text-green-700 dark:text-green-400" : "bg-amber-500/15 text-amber-700 dark:text-amber-400"}`}>
            {isCEA ? "RocketCEA equilibrium" : "Isentropic estimate"}
          </span>
        </div>
        {ns.report_text && (
          <button
            onClick={() => {
              const blob = new Blob([ns.report_text!], { type: "text/plain" });
              const url  = URL.createObjectURL(blob);
              const a    = document.createElement("a");
              a.href     = url;
              a.download = `${(caseName || "cea_report").replace(/\s+/g, "_")}_cea_report.txt`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded border bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-400 hover:bg-sky-500/20 transition-all whitespace-nowrap"
          >
            ↓ Export CEA Report
          </button>
        )}
      </div>
      {/* Station table */}
      <div className="overflow-x-auto rounded-md border border-border/30">
        <table className="w-full text-xs font-mono">
          <thead>
            <tr className="bg-muted/20 border-b border-border/30">
              <th className="text-left px-2 py-1.5 font-semibold text-muted-foreground/70 w-40 font-sans">Property</th>
              {cols.map(({ label }) => (
                <th key={label} className="text-right px-2 py-1.5 font-semibold text-muted-foreground/80">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, key, dec = 4, unit }, ri) => {
              const vals = cols.map(({ stn }) => stn[key]);
              if (vals.every(v => v == null)) return null;
              return (
                <tr key={key} className={ri % 2 === 0 ? "bg-background/40" : "bg-muted/10"}>
                  <td className="px-2 py-1 text-muted-foreground/70 font-sans text-xs whitespace-nowrap">
                    {label}{unit ? <span className="text-muted-foreground/40 ml-0.5">({unit})</span> : ""}
                  </td>
                  {cols.map(({ label: cl, stn }) => (
                    <td key={cl} className="px-2 py-1 text-right tabular-nums text-foreground/80">
                      {fv(stn[key] as number | null, dec)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Performance mini-cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {pf.c_star_m_s  != null && (
          <div className="px-2 py-1.5 bg-muted/10 border border-border/30 rounded text-center">
            <div className="text-[13px] text-foreground uppercase tracking-wide">c*</div>
            <div className="text-[13px] font-mono font-bold text-foreground/80">{pf.c_star_m_s.toFixed(1)} <span className="text-[13px] font-normal">m/s</span></div>
          </div>
        )}
        {pf.CF_vac != null && (
          <div className="px-2 py-1.5 bg-muted/10 border border-border/30 rounded text-center">
            <div className="text-[13px] text-foreground uppercase tracking-wide">C_F (vac)</div>
            <div className="text-[13px] font-mono font-bold text-foreground/80">{pf.CF_vac.toFixed(4)}</div>
          </div>
        )}
        {pf.Pc_over_Pe != null && (
          <div className="px-2 py-1.5 bg-muted/10 border border-border/30 rounded text-center">
            <div className="text-[13px] text-foreground uppercase tracking-wide">Pc / Pe</div>
            <div className="text-[13px] font-mono font-bold text-foreground/80">{pf.Pc_over_Pe.toFixed(2)}</div>
          </div>
        )}
        {pf.ve_vac_m_s != null && (
          <div className="px-2 py-1.5 bg-muted/10 border border-border/30 rounded text-center">
            <div className="text-[13px] text-foreground uppercase tracking-wide">v_e (vac)</div>
            <div className="text-[13px] font-mono font-bold text-foreground/80">{pf.ve_vac_m_s.toFixed(0)} <span className="text-[13px] font-normal">m/s</span></div>
          </div>
        )}
      </div>
      {/* Mole fractions collapsible */}
      {Object.keys(mf).length > 0 && (
        <div className="rounded-md border border-border/30">
          <button
            onClick={() => setMfExpanded(x => !x)}
            className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-foreground hover:text-foreground/80 transition-colors"
          >
            <span>Mole Fractions — {Object.keys(mf).length} species</span>
            <span className="text-xs">{mfExpanded ? "▲" : "▼"}</span>
          </button>
          {mfExpanded && (
            <div className="px-3 pb-2 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-0.5 border-t border-border/20">
              {Object.entries(mf).sort((a, b) => b[1] - a[1]).map(([sp, frac]) => (
                <div key={sp} className="flex justify-between text-xs font-mono py-0.5">
                  <span className="text-foreground/70">{sp}</span>
                  <span className="text-muted-foreground/60">{frac.toFixed(5)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {ns.note && (
        <p className="text-xs text-amber-700 dark:text-amber-400 italic">{ns.note}</p>
      )}
    </div>
  );
}

function SolverProvenanceBanner({ block }: { block: SolverBlock | undefined }) {
  if (!block || block.provenance === "physics") return null;
  if (block.provenance === "not_run") return (
    <div className="flex items-start gap-2 px-3 py-2.5 bg-muted/8 border border-border/30 rounded-lg mb-1">
      <Info className="w-3.5 h-3.5 text-muted-foreground/40 flex-shrink-0 mt-0.5" />
      <p className="text-xs text-muted-foreground/50 leading-relaxed">
        {block.notRunReason ?? "This solver was not run for the current scenario."}
      </p>
    </div>
  );
  return (
    <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-500/8 border border-amber-400/30 rounded-lg mb-1">
      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
      <div className="space-y-0.5">
        <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Screening estimate — heuristic mode</p>
        <p className="text-xs text-amber-700/70 dark:text-amber-400/60 leading-relaxed">
          Not all inputs are fully supported by the validated solver database. Results are open-literature estimates; validate with experimental testing before use.
          {(block.validityNotes?.length ?? 0) > 0 && (
            <span> ({block.validityNotes!.join("; ")})</span>
          )}
        </p>
      </div>
    </div>
  );
}

type ModalTab = "overview" | "rocket" | "ib" | "detonation" | "stability" | "sensitivity" | "analysis";

const MODAL_TABS: { id: ModalTab; label: string }[] = [
  { id: "overview",    label: "Overview" },
  { id: "rocket",      label: "Rocket Performance" },
  { id: "ib",          label: "Interior Ballistics" },
  { id: "detonation",  label: "Detonation" },
  { id: "stability",   label: "Stability & Shelf-Life" },
  { id: "sensitivity", label: "Sensitivity" },
  { id: "analysis",   label: "Analysis" },
];

// ── Results Modal ────────────────────────────────────────────────────────────────

function ResultsModal({
  result,
  physics,
  physicsPerFormulation,
  onClose,
  onApplyOptimalOf,
  jwlCoverageThreshold = "75",
  onJwlCoverageThresholdChange,
  onRenameFormulation,
}: {
  result: BallisticResult;
  physics?: PhysicsData;
  physicsPerFormulation?: (PhysicsData | null)[];
  onClose: () => void;
  onApplyOptimalOf?: (optimalOf: number) => void;
  jwlCoverageThreshold?: string;
  onJwlCoverageThresholdChange?: (v: string) => void;
  onRenameFormulation?: (idx: number, newLabel: string) => void;
}) {
  const [openCardSeq, setOpenCardSeq] = useState<{ idx: number; seq: number } | null>(null);
  const [activeTab, setActiveTab] = useState<ModalTab>("overview");
  const [rocketSubTab, setRocketSubTab] = useState<"thermo" | "stations">("thermo");
  const [tabCandidateIdx, setTabCandidateIdx] = useState(0);
  const [compareIndices, setCompareIndices] = useState<number[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [stationCompareIndices, setStationCompareIndices] = useState<number[]>([]);

  const recommendedIdx = useMemo(
    () => computeRecommendedIdx(result.formulations ?? [], physicsPerFormulation, physics),
    [result.formulations, physicsPerFormulation, physics],
  );

  useEffect(() => {
    if (recommendedIdx != null) setTabCandidateIdx(recommendedIdx);
  }, [recommendedIdx]);

  const solverFlags = useMemo(
    () => computeSolverFlags(physicsPerFormulation, physics),
    [physicsPerFormulation, physics],
  );

  const { topOffset } = useShell();

  const scrollRef = useRef<HTMLDivElement>(null);
  const formulations = result.formulations ?? [];
  const platform = result.platform ?? "";

  const indicesWithStations = useMemo(
    () =>
      formulations.map((_, i) => i).filter(i => {
        const phys = physicsPerFormulation?.[i] ?? (i === 0 ? physics : null);
        return phys?.nozzle_stations != null;
      }),
    [formulations, physicsPerFormulation, physics],
  );

  const effectiveStationIndices = useMemo(
    () => (stationCompareIndices.length > 0 ? stationCompareIndices : indicesWithStations),
    [stationCompareIndices, indicesWithStations],
  );

  const tabPhysics = physicsPerFormulation?.[tabCandidateIdx] ?? (tabCandidateIdx === 0 ? physics : undefined);
  const tabFormulation = formulations[tabCandidateIdx];
  const tabPerf = tabFormulation?.predicted_performance;

  const tabAvailability = useMemo<Record<ModalTab, boolean>>(() => {
    const sb = tabPhysics?.solverBlocks;
    return {
      overview:    true,
      rocket:      sb ? sb.rocketPerformance.available : (tabPhysics != null),
      ib:          sb ? sb.interiorBallistics.available : (tabPhysics?.details?.rocket_time_series != null || tabPhysics?.details?.ib_time_series != null),
      detonation:  true,
      stability:   sb ? sb.stability.available : (tabPhysics?.ageing != null),
      sensitivity: sb ? sb.sensitivity.available : (tabFormulation?.sensitivity != null || tabPhysics?.sensitivity != null),
      analysis:    true,
    };
  }, [tabPhysics, tabFormulation]);

  function handleSelectCard(idx: number) {
    setOpenCardSeq(prev => ({ idx, seq: (prev?.seq ?? 0) + 1 }));
    setTimeout(() => {
      const el = document.getElementById(`formulation-card-${idx}`);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  function switchTab(tab: ModalTab) {
    setActiveTab(tab);
    scrollRef.current?.scrollTo({ top: 0 });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-start justify-center" style={{ paddingTop: `${topOffset}px` }}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="ballistics-results relative z-10 w-full bg-background border-t border-border/40 rounded-t-2xl sm:rounded-none shadow-2xl flex flex-col max-h-[90vh] sm:max-h-none" style={{ height: `calc(100vh - ${topOffset}px)` }}>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/40 flex-shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Crosshair className="w-4 h-4 text-primary/70 flex-shrink-0" />
            <h2 className="text-base font-bold text-foreground">Ballistics Design Results</h2>
            {result.platform && (
              <span className="text-xs font-semibold px-1.5 py-0.5 rounded border bg-primary/8 text-primary/70 border-primary/20">
                {PLATFORMS.find(p => p.id === result.platform)?.label ?? result.platform.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
              </span>
            )}
            {formulations.length > 0 && (
              <span className="text-xs font-mono text-muted-foreground/80 bg-muted/30 px-1.5 py-0.5 rounded border border-border/40">
                {formulations.length} candidate{formulations.length !== 1 ? "s" : ""}
              </span>
            )}
            <SolverStatusPill flags={solverFlags} />
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground/60 hover:text-foreground hover:bg-muted/20 transition-colors flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Body: left sidebar + right content ─────────────────────────── */}
        <div className="flex flex-1 min-h-0 overflow-hidden">

          {/* ── Left sidebar: section nav + candidate picker ────────────── */}
          <div className="w-56 flex-shrink-0 border-r border-border/40 overflow-y-auto bg-muted/5 flex flex-col">

            {/* Vertical tab navigation */}
            <nav className="p-2 space-y-0.5 flex-shrink-0">
              {MODAL_TABS.map(tab => {
                const available = tabAvailability[tab.id];
                return (
                  <div key={tab.id} className="relative group/tabtip">
                    <button
                      onClick={() => available ? switchTab(tab.id) : undefined}
                      className={cn(
                        "w-full text-left px-3 py-2 text-sm font-bold rounded-lg transition-colors",
                        !available
                          ? "opacity-35 cursor-not-allowed text-muted-foreground/50"
                          : activeTab === tab.id
                            ? "bg-primary/10 text-foreground font-bold"
                            : "text-foreground hover:bg-muted/20",
                      )}
                    >
                      {tab.label}
                    </button>
                    {!available && (
                      <div
                        role="tooltip"
                        className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 z-50 opacity-0 group-hover/tabtip:opacity-100 transition-opacity duration-150 whitespace-nowrap"
                      >
                        <div className="bg-popover text-popover-foreground text-xs px-2 py-1 rounded shadow-md border border-border/40">
                          Not computed for this scenario
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            {/* Candidate picker — for any detail tab with multiple formulations */}
            {activeTab !== "overview" && formulations.length >= 2 && (
              <div className="px-3 py-3 border-t border-border/40 flex-shrink-0">
                <p className="text-[12px] font-bold uppercase tracking-wider text-muted-foreground/50 mb-2">Candidate</p>
                <div className="flex flex-wrap gap-1.5">
                  {formulations.map((f, i) => (
                    <button
                      key={i}
                      onClick={() => { setTabCandidateIdx(i); scrollRef.current?.scrollTo({ top: 0 }); }}
                      title={f.label ?? `Candidate ${String.fromCharCode(65 + i)}`}
                      className={cn(
                        "w-8 h-8 rounded-lg text-xs font-bold transition-colors border",
                        tabCandidateIdx === i
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-muted/20 text-muted-foreground/70 hover:bg-muted/40 border-border/40",
                      )}
                    >
                      {String.fromCharCode(65 + i)}
                    </button>
                  ))}
                </div>
                {formulations[tabCandidateIdx]?.label && (
                  <p className="text-[13px] text-muted-foreground/60 mt-1.5 truncate leading-tight">
                    {formulations[tabCandidateIdx].label}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ── Right: scrollable tab content ───────────────────────────── */}
          <div ref={scrollRef} className="overflow-y-auto flex-1 px-6 py-5 space-y-5 bg-background">

          {/* ── Overview tab ─────────────────────────────────────────────── */}
          {activeTab === "overview" && (
            <>
              {result.design_summary && (
                <div className="flex items-start gap-3 px-4 py-3 bg-primary/5 border border-primary/20 rounded-xl">
                  <Info className="w-4 h-4 text-primary/60 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-foreground/80 leading-relaxed">{result.design_summary}</p>
                </div>
              )}

              {formulations.length >= 2 && (
                <SafetyOverviewTable
                  formulations={formulations}
                  physicsPerFormulation={physicsPerFormulation}
                  physics={physics}
                  onSelectCard={handleSelectCard}
                  recommendedIdx={recommendedIdx}
                />
              )}

              <div>
                <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
                  <h3 className="text-sm font-bold text-foreground">Candidate Formulations</h3>
                  {formulations.length >= 2 && (
                    <div className="flex items-center gap-2">
                      {compareIndices.length === 2 ? (
                        <button
                          onClick={() => setShowCompareModal(true)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 transition-colors"
                        >
                          <Columns2 className="w-3.5 h-3.5" />
                          Compare {String.fromCharCode(65 + compareIndices[0])} vs {String.fromCharCode(65 + compareIndices[1])}
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground/50">
                          {compareIndices.length === 0
                            ? "Select 2 candidates to compare"
                            : `Select 1 more to compare`}
                        </span>
                      )}
                      {compareIndices.length > 0 && (
                        <button
                          onClick={() => setCompareIndices([])}
                          className="text-xs text-muted-foreground/50 hover:text-muted-foreground/80 transition-colors"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <div className="space-y-3">
                  {formulations.map((f, i) => (
                    <FormulationCard
                      key={i}
                      f={f}
                      idx={i}
                      physics={physicsPerFormulation?.[i] ?? (i === 0 ? physics : undefined)}
                      platform={result.platform}
                      onApplyOptimalOf={onApplyOptimalOf}
                      cardId={`formulation-card-${i}`}
                      forceOpenKey={openCardSeq?.idx === i ? openCardSeq.seq : undefined}
                      isRecommended={recommendedIdx === i}
                      isSelectedForCompare={formulations.length >= 2 && compareIndices.includes(i)}
                      onToggleCompare={formulations.length >= 2 ? () => {
                        setCompareIndices(prev => {
                          if (prev.includes(i)) return prev.filter(x => x !== i);
                          if (prev.length >= 2) return [prev[1], i];
                          return [...prev, i];
                        });
                      } : undefined}
                    />
                  ))}
                </div>
              </div>

              {showCompareModal && compareIndices.length === 2 && (
                <FormulationCompareModal
                  formulations={[formulations[compareIndices[0]], formulations[compareIndices[1]]]}
                  indices={[compareIndices[0], compareIndices[1]]}
                  physicsArr={[
                    physicsPerFormulation?.[compareIndices[0]] ?? (compareIndices[0] === 0 ? physics : undefined),
                    physicsPerFormulation?.[compareIndices[1]] ?? (compareIndices[1] === 0 ? physics : undefined),
                  ]}
                  platform={result.platform}
                  onClose={() => setShowCompareModal(false)}
                />
              )}

              {(result.next_steps?.length ?? 0) > 0 && (
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-foreground mb-2">Recommended Next Steps</div>
                  <div className="space-y-1.5">
                    {result.next_steps!.map((step, i) => (
                      <div key={i} className="flex items-start gap-2.5 px-3 py-2 bg-muted/15 border border-border/40 rounded-md">
                        <div className="w-5 h-5 rounded-full bg-muted/40 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <span className="text-xs font-bold text-muted-foreground/70">{i + 1}</span>
                        </div>
                        <p className="text-xs text-foreground/80 leading-relaxed">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(result.safety_warnings?.length ?? 0) > 0 && (
                <div className="border border-red-500/30 bg-red-500/5 rounded-xl overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2.5 border-b border-red-500/20">
                    <ShieldAlert className="w-5 h-5 text-red-600" />
                    <span className="text-xs font-semibold text-red-700 dark:text-red-400 uppercase tracking-wider">Safety Warnings</span>
                  </div>
                  <div className="px-4 py-3 space-y-1.5">
                    {result.safety_warnings!.map((w, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-red-700/90 dark:text-red-300/90">
                        <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-0.5 text-red-600" />
                        {w}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(result.recommended_characterisation?.length ?? 0) > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <BookOpen className="w-3.5 h-3.5 text-muted-foreground/50" />
                    <div className="text-xs font-bold uppercase tracking-wider text-foreground">Recommended Characterisation</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.recommended_characterisation!.map((c, i) => (
                      <span key={i} className="text-xs font-mono font-medium px-2.5 py-1 bg-primary/8 border border-primary/20 rounded text-primary/80">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2 px-3 py-2.5 bg-muted/8 border border-border/30 rounded-lg">
                <CheckCircle2 className="w-3.5 h-3.5 text-muted-foreground/30 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground/40 leading-relaxed">
                  {physics?.physics_confidence != null && physics.physics_confidence > 0
                    ? `${Math.round(physics.physics_confidence * 100)}% of numeric metrics are physics-derived (thermochem, Vieille regression, 0-D IB solver). `
                    : ""}
                  Sensitivity values are open-literature screening estimates.
                  Always validate with experimental testing (strand burner, closed bomb, DSC, BAM impact/friction) before use.
                </p>
              </div>
            </>
          )}

          {/* ── Rocket Performance tab ───────────────────────────────────── */}
          {activeTab === "rocket" && (
            <>
              <ModelSectionHeader
                title="Equilibrium Thermochemistry & Rocket Performance (CEA-based)"
                subtitle="Validity: single-phase equilibrium flow, P_c 0.1–20 MPa, O/F 0.5–12. Non-equilibrium delivered-Isp corrections applied separately (combustion efficiency, two-phase Al₂O₃ drag, nozzle divergence, wall heat loss — Sutton RPE §3)."
                flag={solverFlags.rocket}
              />
              <SolverProvenanceBanner block={tabPhysics?.solverBlocks?.rocketPerformance} />


              {indicesWithStations.length > 0 && (
                <div className="flex items-center border-b border-border/30 mt-1">
                  {(["thermo", "stations"] as const).map(st => (
                    <button
                      key={st}
                      onClick={() => setRocketSubTab(st)}
                      className={cn(
                        "px-3 py-2 text-xs font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap",
                        rocketSubTab === st
                          ? "border-primary text-primary"
                          : "border-transparent text-muted-foreground/60 hover:text-foreground/80 hover:border-border/40"
                      )}
                    >
                      {st === "thermo" ? "Thermochemistry" : "Station Properties"}
                    </button>
                  ))}
                </div>
              )}

              {rocketSubTab === "stations" ? (
                <div className="space-y-4">
                  <StationMultiPicker
                    formulations={formulations}
                    selectedIndices={effectiveStationIndices}
                    onToggle={(i) => {
                      setStationCompareIndices(prev => {
                        const current = prev.length > 0 ? prev : indicesWithStations;
                        return current.includes(i)
                          ? current.filter(x => x !== i)
                          : [...current, i];
                      });
                    }}
                    availableIndices={indicesWithStations}
                  />
                  {effectiveStationIndices.length > 0 ? (
                    <NozzleStationsComparePanel
                      candidates={effectiveStationIndices
                        .filter(i => {
                          const phys = physicsPerFormulation?.[i] ?? (i === 0 ? physics : null);
                          return phys?.nozzle_stations != null;
                        })
                        .map(i => {
                          const phys = physicsPerFormulation?.[i] ?? (i === 0 ? physics : null);
                          const f = formulations[i];
                          const defaultLabel = `Candidate ${String.fromCharCode(65 + i)}`;
                          return {
                            ns: phys!.nozzle_stations!,
                            label: f?.label ?? defaultLabel,
                            caseName: phys?.name ?? undefined,
                          };
                        })}
                    />
                  ) : (
                    <div className="flex items-start gap-2 px-3 py-3 bg-muted/10 border border-border/30 rounded-lg">
                      <Info className="w-4 h-4 text-muted-foreground/40 flex-shrink-0 mt-0.5" />
                      <p className="text-[13px] text-muted-foreground/60 leading-relaxed">
                        Select at least one candidate above to view station properties.
                      </p>
                    </div>
                  )}
                  {tabPhysics?.nozzle_stations && tabFormulation?.composition && tabFormulation.composition.length > 0 && (
                    <StationSweepCard
                      components={tabFormulation.composition}
                      propellantClass={tabPhysics.propellant_class ?? "composite"}
                      platform={platform}
                      formName={tabFormulation.label ?? "Candidate"}
                      currentPc={tabPhysics.details?.chamber_pressure_mpa ?? 7.0}
                      currentEps={
                        tabPhysics.details?.correction_breakdown?.nozzle_expansion_ratio
                        ?? tabPhysics.nozzle_stations.performance.expansion_ratio
                        ?? 10.0
                      }
                    />
                  )}
                </div>
              ) : tabPhysics ? (
                <div className="space-y-4">
                  {tabPerf && (() => {
                    const validationWarnings = tabPhysics.details?.thermochem_validation_warnings ?? [];
                    const warnIsp    = validationWarnings.some(w => /\bIsp_s\b/.test(w));
                    const warnCStar  = validationWarnings.some(w => /\bc_star_m_s\b/.test(w));
                    const warnTFlame = validationWarnings.some(w => /\bT_flame_K\b/.test(w));
                    const tags = tabPhysics.provenance_tags ?? [];
                    const ispTag = tags.find(t => t.metric.toLowerCase().includes("isp"));
                    return (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {tabPerf.specific_impulse_s != null && (
                            <MetricCell
                              label={<><ISp /> (vac, theor.)</>}
                              value={`${tabPerf.specific_impulse_s.toFixed(0)} s`}
                              badgeLabel={ispTag?.label ?? "CEA-based"}
                              badgeColor={ispTag?.color ?? "green"}
                              tooltip="Theoretical vacuum Isp from CEA equilibrium flow — assumes perfect combustion, isentropic expansion, no nozzle losses"
                              warn={warnIsp}
                            />
                          )}
                          {tabPhysics.top_metrics?.isp_delivered_s != null && (() => {
                            const ispDel   = tabPhysics.top_metrics!.isp_delivered_s as number;
                            const ispTheor = tabPerf.specific_impulse_s;
                            const delta    = ispTheor != null ? ispDel - ispTheor : null;
                            return (
                              <MetricCell
                                label={<><ISp /> (delivered)</>}
                                value={`${ispDel.toFixed(0)} s${delta != null ? `  ·  Δ ${delta.toFixed(0)} s` : ""}`}
                                badgeLabel="Correction factors"
                                badgeColor="amber"
                                tooltip="Delivered Isp after non-equilibrium corrections: combustion efficiency, two-phase Al₂O₃ drag, nozzle divergence, wall heat loss"
                                warn={warnIsp}
                              />
                            );
                          })()}
                          {(tabPhysics.top_metrics?.isp_sl_s as number | null | undefined) != null && (
                            <MetricCell
                              label={<><ISp /> (sea-level)</>}
                              value={`${(tabPhysics.top_metrics!.isp_sl_s as number).toFixed(0)} s`}
                              badgeLabel="Ambient expansion"
                              badgeColor="amber"
                              tooltip="Sea-level Isp accounting for ambient back-pressure on nozzle exit"
                            />
                          )}
                          {tabPerf.c_star_m_s != null && (
                            <MetricCell
                              label={<><CStar /> (char. vel.)</>}
                              value={`${tabPerf.c_star_m_s.toFixed(0)} m/s`}
                              badgeLabel={ispTag?.label ?? "CEA-based"}
                              badgeColor={ispTag?.color ?? "green"}
                              tooltip="Characteristic velocity — combustion performance independent of nozzle geometry; use for comparing formulations"
                              warn={warnCStar}
                            />
                          )}
                          {tabPerf.flame_temperature_k != null && (
                            <MetricCell
                              label={<><Tf /> flame temp.</>}
                              value={`${tabPerf.flame_temperature_k.toFixed(0)} K`}
                              badgeLabel={ispTag?.label ?? "CEA-based"}
                              badgeColor={ispTag?.color ?? "green"}
                              tooltip="Adiabatic flame temperature at chamber conditions (equilibrium)"
                              warn={warnTFlame}
                            />
                          )}
                          {tabPerf.density_g_cm3 != null && (
                            <MetricCell
                              label={<><Density /> density</>}
                              value={`${tabPerf.density_g_cm3.toFixed(3)} g/cm³`}
                              badgeLabel={ispTag?.label ?? "CEA-based"}
                              badgeColor={ispTag?.color ?? "green"}
                            />
                          )}
                          {tabPerf.total_impulse_ns != null && (() => {
                            const isRocket = ROCKET_PLATFORMS.has(platform.toLowerCase());
                            const nfpa = isRocket ? impulsToNfpaClass(tabPerf.total_impulse_ns!) : null;
                            return (
                              <MetricCell
                                label="Total impulse"
                                value={`${tabPerf.total_impulse_ns.toFixed(0)} N·s`}
                                badgeLabel="0-D QSS"
                                badgeColor="amber"
                                tooltip="∫F dt over the full burn — determines ΔV capability"
                                valueExtra={nfpa ? (
                                  <span
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-sky-500/10 border border-sky-500/30 rounded text-[13px] font-bold font-mono text-sky-700 dark:text-sky-400 cursor-default leading-none"
                                    title={`NFPA 1125 / NAR Class ${nfpa.letter}: ${nfpa.minNs}–${nfpa.maxNs} N·s`}
                                  >
                                    {nfpa.letter}
                                  </span>
                                ) : undefined}
                              />
                            );
                          })()}
                        </div>
                        {validationWarnings.length > 0 && (
                          <div className="rounded-md border border-amber-400/40 bg-amber-50/60 dark:bg-amber-900/15 dark:border-amber-500/30 p-2.5 space-y-1">
                            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                              <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                              Out-of-range warnings
                            </div>
                            {validationWarnings.map((w, wi) => (
                              <div key={wi} className="text-xs text-amber-800 dark:text-amber-300 leading-snug pl-4">
                                {w.replace(/\bIsp_s\b/g, "Isp").replace(/\bc_star_m_s\b/g, "c*").replace(/\bT_flame_K\b/g, "T_flame")}
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {/* Combustion products — real CEA species when available, estimated fallback */}
                  {tabFormulation?.composition && tabFormulation.composition.length > 0 && (() => {
                    const ns = tabPhysics?.nozzle_stations;
                    const mf =
                      tabPhysics?.products_mole_fractions ??
                      ns?.mole_fractions;
                    const hasCea = mf != null && Object.keys(mf).length > 0;
                    return hasCea
                      ? <CeaProductsPanel
                          mole_fractions={mf}
                          mole_fractions_chamber={ns?.mole_fractions_chamber}
                          mole_fractions_throat={ns?.mole_fractions_throat}
                          mole_fractions_exit={ns?.mole_fractions_exit}
                        />
                      : <EstimatedProductsPanel
                          composition={tabFormulation.composition}
                          ingredients={_allDbComponentsCache ?? PROPELLANT_INGREDIENTS}
                        />;
                  })()}

                  {/* EXPLO5-style combustion product distribution table */}
                  {tabPhysics?.combustion_products && tabPhysics.combustion_products.length > 0 && (
                    <ProductTable
                      entries={tabPhysics.combustion_products}
                      excludedSpecies={tabPhysics.combustion_excluded_products ?? []}
                      title="Combustion Products (Chamber)"
                      showMolPerMol={true}
                    />
                  )}

                  {/* Optimal O/F callout */}
                  {(() => {
                    const ispOf = tabPhysics.isp_of_curve;
                    if (!ispOf?.optimal_of || !onApplyOptimalOf) return null;
                    const currentOf = ispOf.current_of;
                    if (currentOf == null) return null;
                    const pctDiff = Math.abs((ispOf.optimal_of - currentOf) / currentOf);
                    if (pctDiff <= 0.10) return null;
                    return (
                      <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-md border border-amber-400/40 bg-amber-50/60 dark:bg-amber-900/15 dark:border-amber-500/30">
                        <div className="flex items-center gap-2 min-w-0">
                          <TrendingUp className="w-3.5 h-3.5 flex-shrink-0 text-amber-600 dark:text-amber-400" />
                          <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                            Optimal O/F: <span className="font-mono">{ispOf.optimal_of.toFixed(2)}</span>
                            <span className="text-amber-700/70 dark:text-amber-400/60 ml-1.5 font-normal">
                              ({Math.round(pctDiff * 100)}% from current {currentOf.toFixed(2)})
                            </span>
                          </span>
                        </div>
                        <button
                          onClick={() => onApplyOptimalOf(ispOf.optimal_of!)}
                          className="flex-shrink-0 px-2.5 py-1 text-xs font-semibold rounded border bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25 transition-all whitespace-nowrap"
                        >
                          Apply
                        </button>
                      </div>
                    );
                  })()}

                  {/* Isp vs O/F sweep */}
                  {tabPhysics.isp_of_curve && tabPhysics.isp_of_curve.curve.length > 0 && (
                    <IspVsOfChart ispOfCurve={tabPhysics.isp_of_curve} onApplyOptimalOf={onApplyOptimalOf} />
                  )}

                  {/* Isp vs ε sweep (rocket/missile) */}
                  {(platform === "rocket" || platform === "missile") && tabPhysics.isp_eps_sweep && tabPhysics.isp_eps_sweep.curve.length > 0 && (
                    <IspVsEpsChart ispEpsSweep={tabPhysics.isp_eps_sweep} />
                  )}

                  {/* NFPA motor class panel */}
                  {tabPerf?.total_impulse_ns != null && ROCKET_PLATFORMS.has(platform.toLowerCase()) && (
                    <NfpaClassReferencePanel totalImpulseNs={tabPerf.total_impulse_ns} />
                  )}

                  {/* Non-equilibrium correction breakdown */}
                  {tabPhysics.details?.correction_breakdown && (() => {
                    const cb = tabPhysics.details.correction_breakdown!;
                    return (
                      <div className="px-3 py-2.5 bg-muted/10 border border-border/30 rounded-lg space-y-1">
                        <div className="text-xs font-semibold uppercase tracking-wider text-foreground mb-1.5">
                          Non-equilibrium Correction Breakdown (Sutton RPE §3)
                        </div>
                        {cb.combustion_efficiency_loss_pct != null && (
                          <div className="flex justify-between text-xs">
                            <span className="text-foreground">Combustion efficiency loss</span>
                            <span className="font-mono text-foreground/70">{cb.combustion_efficiency_loss_pct.toFixed(1)} %</span>
                          </div>
                        )}
                        {cb.two_phase_drag_loss_pct != null && (
                          <div className="flex justify-between text-xs">
                            <span className="text-foreground">Two-phase drag (Al₂O₃)</span>
                            <span className="font-mono text-foreground/70">{cb.two_phase_drag_loss_pct.toFixed(1)} %</span>
                          </div>
                        )}
                        {cb.divergence_loss_pct != null && (
                          <div className="flex justify-between text-xs">
                            <span className="text-foreground">Nozzle divergence loss</span>
                            <span className="font-mono text-foreground/70">{cb.divergence_loss_pct.toFixed(1)} %</span>
                          </div>
                        )}
                        {cb.heat_loss_pct != null && (
                          <div className="flex justify-between text-xs">
                            <span className="text-foreground">Wall heat loss</span>
                            <span className="font-mono text-foreground/70">{cb.heat_loss_pct.toFixed(1)} %</span>
                          </div>
                        )}
                        {cb.total_loss_pct != null && (
                          <div className="flex justify-between text-xs border-t border-border/30 pt-1 mt-1">
                            <span className="text-foreground font-bold">Total loss</span>
                            <span className="font-mono font-bold text-foreground/80">{cb.total_loss_pct.toFixed(1)} %</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                </div>
              ) : (
                <div className="flex items-start gap-2 px-3 py-3 bg-muted/10 border border-border/30 rounded-lg">
                  <Info className="w-4 h-4 text-muted-foreground/40 flex-shrink-0 mt-0.5" />
                  <p className="text-[13px] text-muted-foreground/60 leading-relaxed">
                    Physics engine data not available for this candidate. Generate results with the ballistics engine to see CEA thermochemistry metrics here.
                  </p>
                </div>
              )}
            </>
          )}

          {/* ── Interior Ballistics tab ──────────────────────────────────── */}
          {activeTab === "ib" && (
            <>
              <ModelSectionHeader
                title="Interior Ballistics (Noble–Abel EOS · Vieille Regression)"
                subtitle="Quasi-steady 0-D model. Valid for steady-state burn; does not capture ignition transient, erosive burning > ~15 %, or combustion instability. Validate with closed-bomb and strand-burner tests before use."
                flag={solverFlags.ib}
              />
              <SolverProvenanceBanner block={tabPhysics?.solverBlocks?.interiorBallistics} />


              {tabPhysics ? (
                <div className="space-y-4">
                  {/* Key IB metrics */}
                  {tabPerf && (() => {
                    const tags = tabPhysics.provenance_tags ?? [];
                    const ibTag   = tags.find(t => t.metric.toLowerCase().includes("peak pressure"));
                    const burnTag = tags.find(t => t.metric.toLowerCase().includes("burn rate"));
                    return (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {tabPerf.burning_rate_mm_s != null && (
                          <MetricCell label={<><BurnRate /> burn rate</>} value={`${tabPerf.burning_rate_mm_s.toFixed(1)} mm/s`}
                            badgeLabel={burnTag?.label ?? "Vieille law"} badgeColor={burnTag?.color ?? "blue"} />
                        )}
                        {tabPerf.pressure_exponent_n != null && (
                          <MetricCell label="Pressure exp. (n)" value={tabPerf.pressure_exponent_n.toFixed(3)}
                            badgeLabel={burnTag?.label ?? "Vieille law"} badgeColor={burnTag?.color ?? "blue"}
                            tooltip="Exponent in Vieille law r = a·P^n; n < 0.4 preferred for pressure stability" />
                        )}
                        {tabPerf.peak_chamber_pressure_mpa != null && (
                          <MetricCell label={<><Pc /> peak pressure</>} value={`${tabPerf.peak_chamber_pressure_mpa.toFixed(1)} MPa`}
                            badgeLabel={ibTag?.label ?? "0-D IB"} badgeColor={ibTag?.color ?? "amber"} />
                        )}
                        {tabPerf.burn_time_s != null && (
                          <MetricCell label="Burn time" value={`${tabPerf.burn_time_s.toFixed(3)} s`}
                            badgeLabel={ibTag?.label ?? "0-D IB"} badgeColor={ibTag?.color ?? "amber"} />
                        )}
                        {tabPerf.peak_thrust_n != null && (
                          <MetricCell label="Peak thrust" value={`${tabPerf.peak_thrust_n.toFixed(0)} N`}
                            badgeLabel="0-D QSS" badgeColor="amber"
                            tooltip="Peak vacuum thrust from quasi-steady solid motor model (Vieille law)" />
                        )}
                        {tabPerf.total_impulse_ns != null && (
                          <MetricCell label="Total impulse" value={`${tabPerf.total_impulse_ns.toFixed(0)} N·s`}
                            badgeLabel="0-D QSS" badgeColor="amber" tooltip="∫F dt over the full burn" />
                        )}
                        {tabPerf.muzzle_velocity_m_s != null && (
                          <MetricCell label="Muzzle vel." value={`${tabPerf.muzzle_velocity_m_s.toFixed(0)} m/s`}
                            badgeLabel={ibTag?.label ?? "0-D IB"} badgeColor={ibTag?.color ?? "amber"} />
                        )}
                      </div>
                    );
                  })()}

                  {/* Rocket time-series */}
                  {tabPhysics.details?.rocket_time_series && ROCKET_PLATFORMS.has(platform.toLowerCase()) && (
                    <div className="border border-border/40 rounded-lg p-3">
                      <MotorPerformanceChart
                        ts={tabPhysics.details.rocket_time_series}
                        perf={tabPerf}
                        grainGeometryType={tabPhysics.grain_profile?.geometry_type}
                        grainProfile={tabPhysics.grain_profile}
                        grainGeometry={
                          tabPhysics.grain_profile &&
                          !tabPhysics.grain_profile.auto_sized &&
                          tabPhysics.grain_profile.outer_diameter_mm != null
                            ? {
                                geometry_type: tabPhysics.grain_profile.geometry_type,
                                outer_diameter_mm: tabPhysics.grain_profile.outer_diameter_mm,
                                port_diameter_mm: tabPhysics.grain_profile.port_diameter_mm ?? 25,
                                n_segments: tabPhysics.grain_profile.n_segments ?? 4,
                                n_fins: tabPhysics.grain_profile.n_fins ?? 6,
                                n_star_points: tabPhysics.grain_profile.n_star_points ?? 5,
                                propellant_mass_kg: tabPhysics.details?.charge_mass_g != null
                                  ? tabPhysics.details.charge_mass_g / 1000
                                  : 1.0,
                              }
                            : undefined
                        }
                      />
                    </div>
                  )}

                  {/* Gun IB charts */}
                  {tabPhysics.details?.ib_time_series && IB_PLATFORMS.has(platform.toLowerCase()) && (
                    <div className="border border-border/40 rounded-lg p-3 space-y-0">
                      <GunPressureChart ts={tabPhysics.details.ib_time_series} />
                      <GunVelocityPositionChart ts={tabPhysics.details.ib_time_series} />
                    </div>
                  )}

                  {/* Grain burn-back profile */}
                  {tabPhysics.grain_profile && tabPhysics.grain_profile.points.length > 0 && (
                    <AbVsWebChart grainProfile={tabPhysics.grain_profile} />
                  )}

                  {/* Vieille law coefficients */}
                  {tabPhysics.details?.regression_coefficients && (() => {
                    const reg = tabPhysics.details.regression_coefficients!;
                    return (
                      <div className="px-3 py-2.5 bg-sky-500/5 border border-sky-500/20 rounded-lg">
                        <div className="text-xs font-semibold uppercase tracking-wider text-foreground mb-1.5">Vieille Burn-Rate Law: <span className="normal-case">r = a · P^n</span></div>
                        <div className="flex flex-wrap gap-2">
                          {reg.a != null && <div className="px-2 py-1 bg-sky-500/8 border border-sky-500/20 rounded text-xs font-mono">a = <strong>{reg.a}</strong></div>}
                          {reg.n != null && <div className="px-2 py-1 bg-sky-500/8 border border-sky-500/20 rounded text-xs font-mono">n = <strong>{reg.n}</strong></div>}
                          {reg.r2 != null && <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-xs font-mono">R² = <strong>{reg.r2.toFixed(3)}</strong></div>}
                          {reg.law_form && <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-xs font-mono text-muted-foreground/60">{reg.law_form}</div>}
                        </div>
                        {reg.reference && <p className="text-xs text-muted-foreground/50 mt-1.5 leading-snug">{reg.reference}</p>}
                      </div>
                    );
                  })()}

                  {/* Burn-rate overlay chart */}
                  {tabPhysics.details?.regression_coefficients?.a != null &&
                   tabPhysics.details.regression_coefficients.n != null && (
                    <BurnRateCurveChart
                      reg={tabPhysics.details.regression_coefficients}
                      referenceLaw={tabPhysics.reference_law}
                      provenanceTags={tabPhysics.provenance_tags}
                      chamberPressureMpa={tabPhysics.details.chamber_pressure_mpa}
                      platform={platform}
                    />
                  )}

                  {/* NFPA motor class */}
                  {tabPhysics.details?.rocket_time_series && ROCKET_PLATFORMS.has(platform.toLowerCase()) && (
                    <NfpaClassReferencePanel
                      totalImpulseNs={tabPhysics.details.rocket_time_series.total_impulse_ns ?? tabPerf?.total_impulse_ns}
                    />
                  )}
                </div>
              ) : (
                <div className="flex items-start gap-2 px-3 py-3 bg-muted/10 border border-border/30 rounded-lg">
                  <Info className="w-4 h-4 text-muted-foreground/40 flex-shrink-0 mt-0.5" />
                  <p className="text-[13px] text-muted-foreground/60 leading-relaxed">
                    Interior ballistics data not available for this candidate. Generate results with the ballistics engine to see thrust and pressure profiles here.
                  </p>
                </div>
              )}
            </>
          )}

          {/* ── Detonation tab ───────────────────────────────────────────── */}
          {activeTab === "detonation" && (
            <>
              <ModelSectionHeader
                title="Chapman–Jouguet Detonation Model"
                subtitle="Kamlet-Jacobs empirical equations for CJ detonation velocity and pressure. Engages automatically when the formulation contains a high-energy filler (RDX, HMX, CL-20, PETN, TATB, NTO, FOX-7, DNAN, NQ). Mixing rule: mass-fraction-weighted N·M^0.5·Q^0.5 blend parameter."
                flag={solverFlags.detonation}
              />
              <SolverProvenanceBanner block={tabPhysics?.solverBlocks?.detonation} />


              {tabPhysics?.detonation ? (() => {
                const det = tabPhysics.detonation;
                const D_km_s = (det.D_m_per_s / 1000).toFixed(3);
                const tntColor = det.tnt_equiv_pct >= 100 ? "text-rose-600 dark:text-rose-400" : det.tnt_equiv_pct >= 60 ? "text-amber-600 dark:text-amber-400" : "text-sky-600 dark:text-sky-400";
                // Detect AP in blend via ingredient_coverage (includes non-detonating components since task-191)
                const blendContainsAP = det.jwl?.ingredient_coverage?.some(
                  ic => /\bap\b|ammonium.?perchlorate/i.test(ic.name),
                ) ?? false;
                return (
                  <div className="space-y-4">
                    {/* Primary metrics row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {([
                        { label: "CJ Velocity", value: D_km_s, unit: "km/s", hint: "Chapman-Jouguet detonation front velocity" },
                        { label: "CJ Pressure", value: det.P_GPa.toFixed(2), unit: "GPa", hint: "Chapman-Jouguet pressure at detonation front" },
                        { label: "CJ Temperature", value: det.t_cj_k != null ? det.t_cj_k.toFixed(0) : "—", unit: "K", hint: "Chapman-Jouguet temperature from Gibbs equilibrium energy balance" },
                        { label: "TNT Equiv.", value: det.tnt_equiv_pct.toFixed(1), unit: "%", hint: "Pressure-basis TNT equivalence (P_CJ / P_CJ,TNT × 100). TNT ref: 21.0 GPa" },
                        { label: "Charge Density", value: det.rho_charge_g_cm3.toFixed(3), unit: "g/cm³", hint: "Harmonic-mean theoretical maximum density of blend" },
                      ] as const).map(({ label, value, unit, hint }) => (
                        <div key={label} className="flex flex-col gap-0.5 px-3 py-2.5 bg-muted/10 border border-border/40 rounded-xl" title={hint}>
                          <span className="text-xs font-semibold uppercase tracking-wider text-foreground">{label}</span>
                          <span className={cn("text-xl font-bold font-mono", label === "TNT Equiv." ? tntColor : "text-foreground/80")}>{value}</span>
                          <span className="text-xs text-muted-foreground/50">{unit}</span>
                        </div>
                      ))}
                    </div>
                    {/* Reactant input echo */}
                    {(det.brutto_formula || det.molar_mass_g_mol != null || det.hf_kJ_kg != null) && (
                      <div className="border border-border/30 rounded-xl overflow-hidden">
                        <div className="px-3 py-1.5 bg-muted/15 border-b border-border/20">
                          <p className="text-xs font-semibold uppercase tracking-wider text-foreground">Composition of Reactant</p>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-[13px] font-mono border-collapse">
                            <thead>
                              <tr className="border-b border-border/20">
                                <th className="text-left px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60">Parameter</th>
                                <th className="text-right px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60">Value</th>
                                <th className="text-left px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60 hidden sm:table-cell">Unit</th>
                              </tr>
                            </thead>
                            <tbody>
                              {det.brutto_formula && (
                                <tr className="border-b border-border/10 hover:bg-muted/8">
                                  <td className="px-3 py-1.5 text-foreground/70">Brutto formula</td>
                                  <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400">{det.brutto_formula}</td>
                                  <td className="px-3 py-1.5 text-muted-foreground/40 hidden sm:table-cell">—</td>
                                </tr>
                              )}
                              {det.molar_mass_g_mol != null && (
                                <tr className="border-b border-border/10 hover:bg-muted/8">
                                  <td className="px-3 py-1.5 text-foreground/70">Molar mass</td>
                                  <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400">{det.molar_mass_g_mol.toFixed(2)}</td>
                                  <td className="px-3 py-1.5 text-muted-foreground/40 hidden sm:table-cell">g/mol</td>
                                </tr>
                              )}
                              {det.hf_kJ_kg != null && (
                                <tr className="border-b border-border/10 hover:bg-muted/8">
                                  <td className="px-3 py-1.5 text-foreground/70">Heat of formation Hf</td>
                                  <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400">{det.hf_kJ_kg.toFixed(1)}</td>
                                  <td className="px-3 py-1.5 text-muted-foreground/40 hidden sm:table-cell">kJ/kg</td>
                                </tr>
                              )}
                              {det.ef_kJ_kg != null && (
                                <tr className="border-b border-border/10 hover:bg-muted/8">
                                  <td className="px-3 py-1.5 text-foreground/70">Energy of formation Ef</td>
                                  <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400">{det.ef_kJ_kg.toFixed(1)}</td>
                                  <td className="px-3 py-1.5 text-muted-foreground/40 hidden sm:table-cell">kJ/kg</td>
                                </tr>
                              )}
                              {det.oxygen_balance_pct != null && (
                                <tr className="border-b border-border/10 hover:bg-muted/8">
                                  <td className="px-3 py-1.5 text-foreground/70">Oxygen balance (OB%)</td>
                                  <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400">{det.oxygen_balance_pct.toFixed(2)}</td>
                                  <td className="px-3 py-1.5 text-muted-foreground/40 hidden sm:table-cell">%</td>
                                </tr>
                              )}
                              <tr className="border-b border-border/10 hover:bg-muted/8">
                                <td className="px-3 py-1.5 text-foreground/70">Charge density ρ₀</td>
                                <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400">{det.rho_charge_g_cm3.toFixed(3)}</td>
                                <td className="px-3 py-1.5 text-muted-foreground/40 hidden sm:table-cell">g/cm³</td>
                              </tr>
                              <tr className="border-b border-border/10 hover:bg-muted/8">
                                <td className="px-3 py-1.5 text-foreground/70">HE mass fraction</td>
                                <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400">{(det.explosive_mass_frac * 100).toFixed(1)}</td>
                                <td className="px-3 py-1.5 text-muted-foreground/40 hidden sm:table-cell">wt%</td>
                              </tr>
                              {det.Q_blend_cal_g != null && (
                                <tr className="border-b border-border/10 hover:bg-muted/8">
                                  <td className="px-3 py-1.5 text-foreground/70">Heat of explosion Q</td>
                                  <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400">{det.Q_blend_cal_g.toFixed(0)}</td>
                                  <td className="px-3 py-1.5 text-muted-foreground/40 hidden sm:table-cell">cal/g</td>
                                </tr>
                              )}
                              {det.phi != null && (
                                <tr className="hover:bg-muted/8">
                                  <td className="px-3 py-1.5 text-foreground/70">K-J φ parameter</td>
                                  <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400">{det.phi.toFixed(4)}</td>
                                  <td className="px-3 py-1.5 text-muted-foreground/40 hidden sm:table-cell">—</td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Full CJ parameter table */}
                    <div className="border border-border/30 rounded-xl overflow-hidden">
                      <div className="px-3 py-1.5 bg-muted/15 border-b border-border/20">
                        <p className="text-xs font-semibold uppercase tracking-wider text-foreground">Chapman-Jouguet State — All Parameters</p>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-[13px] font-mono border-collapse">
                          <thead>
                            <tr className="border-b border-border/20">
                              <th className="text-left px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60">Parameter</th>
                              <th className="text-right px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60">Value</th>
                              <th className="text-left px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60 hidden sm:table-cell">Unit</th>
                              <th className="text-left px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60 hidden md:table-cell">Description</th>
                            </tr>
                          </thead>
                          <tbody>
                            {([
                              { label: "D",     value: (det.D_m_per_s / 1000).toFixed(3),  unit: "km/s",      desc: "Chapman-Jouguet detonation velocity",             bold: true },
                              { label: "P_CJ",  value: det.P_GPa.toFixed(2),               unit: "GPa",       desc: "Chapman-Jouguet pressure",                       bold: true },
                              { label: "T_CJ",  value: det.t_cj_k != null ? det.t_cj_k.toFixed(0) : "—",    unit: "K",     desc: "CJ temperature (Gibbs equilibrium)" },
                              { label: "ρ₀",    value: det.rho_charge_g_cm3.toFixed(3),    unit: "g/cm³",     desc: "Charge density (initial)" },
                              { label: "ρ_CJ",  value: det.rho_products_g_cm3 != null ? det.rho_products_g_cm3.toFixed(3) : "—", unit: "g/cm³", desc: "Density of detonation products at CJ" },
                              { label: "V_CJ",  value: det.V_products_cm3_g != null ? det.V_products_cm3_g.toFixed(4) : "—",   unit: "cm³/g", desc: "Specific volume of products at CJ" },
                              { label: "U_p",   value: det.u_p_m_per_s != null ? det.u_p_m_per_s.toFixed(0) : "—",            unit: "m/s",   desc: "Particle velocity at CJ (R-H momentum)" },
                              { label: "C_J",   value: det.c_J_m_per_s != null ? det.c_J_m_per_s.toFixed(0) : "—",            unit: "m/s",   desc: "Sound velocity in products at CJ  (C_J = D − U_p)" },
                              { label: "γ_CJ",  value: det.gamma_CJ != null ? det.gamma_CJ.toFixed(3) : "—",                   unit: "—",     desc: "Adiabatic exponent γ = C_J²·ρ_CJ / P_CJ" },
                              { label: "V_gas,STP", value: det.gas_volume_STP_dm3_kg != null ? det.gas_volume_STP_dm3_kg.toFixed(0) : "—", unit: "dm³/kg", desc: "Volume of gas products at STP" },
                              { label: "n_gas", value: det.moles_gas_mol_mol_em != null ? det.moles_gas_mol_mol_em.toFixed(3) : "—", unit: "mol/mol EM", desc: "Moles of gaseous products per mol of EM" },
                              { label: "n_cond",value: det.moles_condensed_mol_mol_em != null ? det.moles_condensed_mol_mol_em.toFixed(3) : "—", unit: "mol/mol EM", desc: "Moles of condensed products per mol of EM" },
                              { label: "M_gas", value: det.mean_mw_gas_g_mol != null ? det.mean_mw_gas_g_mol.toFixed(2) : "—", unit: "g/mol", desc: "Mean molecular weight of gas products" },
                              { label: "M_cond",value: det.mean_mw_condensed_g_mol != null ? det.mean_mw_condensed_g_mol.toFixed(3) : "—", unit: "g/mol", desc: "Mean molecular weight of condensed products" },
                              { label: "M_all", value: det.mean_mw_all_g_mol != null ? det.mean_mw_all_g_mol.toFixed(2) : "—", unit: "g/mol", desc: "Mean molecular weight of all products" },
                              { label: "Q_det", value: det.heat_of_detonation_kJ_kg != null ? det.heat_of_detonation_kJ_kg.toFixed(0) : "—", unit: "kJ/kg", desc: "Heat of detonation (KJ Q estimate)" },
                              { label: "E_c",   value: det.compression_energy_kJ_kg != null ? det.compression_energy_kJ_kg.toFixed(0) : "—", unit: "kJ/kg", desc: "Compression energy Ec = ½·P·(V₀ − V_CJ)" },
                              { label: "E_int", value: det.internal_energy_kJ_kg != null ? det.internal_energy_kJ_kg.toFixed(0) : "—", unit: "kJ/kg", desc: "Internal energy of detonation E_int = Q_det + E_c" },
                              { label: "S",     value: det.entropy_kJ_kg_K != null ? det.entropy_kJ_kg_K.toFixed(3) : "—",     unit: "kJ/(kg·K)", desc: "Entropy of products at CJ (absolute, ideal gas)" },
                              { label: "TNT eq.",value: det.tnt_equiv_pct.toFixed(1),       unit: "%",         desc: "Pressure-basis TNT equivalence (P_CJ / 21.0 GPa × 100)" },
                            ] as const).map(({ label, value, unit, desc, ...rest }, i, arr) => (
                              <tr key={label} className={`${i < arr.length - 1 ? "border-b border-border/10" : ""} hover:bg-muted/8 transition-colors`}>
                                <td className={`px-3 py-1.5 ${"bold" in rest && rest.bold ? "font-bold text-foreground/80" : "text-foreground/70"}`}>{label}</td>
                                <td className="px-3 py-1.5 text-right text-sky-700 dark:text-sky-400 tabular-nums">{value}</td>
                                <td className="px-3 py-1.5 text-muted-foreground/40 hidden sm:table-cell">{unit}</td>
                                <td className="px-3 py-1.5 text-muted-foreground/40 hidden md:table-cell text-[12px]">{desc}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    {/* Notes */}
                    {det.notes && (() => {
                      const isApAliasNote = /AP grade alias/i.test(det.notes!);
                      return (
                        <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-500/8 border border-amber-500/20 rounded-lg">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600/80 flex-shrink-0 mt-0.5" />
                          <p className="text-[13px] text-amber-700/80 dark:text-amber-400/70 leading-snug">
                            {det.notes}
                            {isApAliasNote && (
                              <span className="inline-flex items-center gap-1 ml-1.5 align-middle">
                                <Info
                                  className="w-3 h-3 text-amber-600/60 dark:text-amber-400/50 flex-shrink-0"
                                />
                                <span className="text-[12px] text-amber-600/60 dark:text-amber-400/50 italic">
                                  Use canonical name: <em className="not-italic font-medium">ammonium perchlorate</em>
                                </span>
                              </span>
                            )}
                          </p>
                        </div>
                      );
                    })()}
                    {/* AP upper-bound footnote */}
                    {det.provenance === "kamlet_jacobs_empirical" && blendContainsAP && (
                      <div className="flex items-start gap-2 px-3 py-2.5 bg-sky-500/8 border border-sky-500/20 rounded-lg">
                        <Info className="w-3.5 h-3.5 text-sky-600/80 dark:text-sky-400/70 flex-shrink-0 mt-0.5" />
                        <p className="text-[13px] text-sky-700/80 dark:text-sky-400/70 leading-snug">
                          <strong>AP blend — detonation-initiation scenario.</strong>{" "}
                          The CJ velocity and pressure are Kamlet-Jacobs upper-bound estimates computed assuming the
                          ammonium perchlorate content contributes fully to the detonation wave.
                          In normal service, AP-composite propellants <em>deflagrate</em> rather than detonate;
                          these figures apply only to accidental initiation / sympathetic detonation hazard assessments.{" "}
                          <a
                            href="#jwl-ap-advisory"
                            className="underline underline-offset-2 hover:text-sky-600 dark:hover:text-sky-300 transition-colors"
                          >
                            See the AP deflagration advisory below.
                          </a>
                        </p>
                      </div>
                    )}
                    {/* JWL EOS parameters */}
                    {det.jwl && (() => {
                      const j = det.jwl;
                      const coveragePct = (j.jwl_coverage_frac * 100).toFixed(0);
                      const threshFrac = Math.min(0.95, Math.max(0.50, (parseFloat(jwlCoverageThreshold) || 75) / 100));
                      const threshPct = Math.round(threshFrac * 100);
                      const coverageFull = j.jwl_coverage_frac >= 0.95;
                      const coveragePartial = j.jwl_coverage_frac >= threshFrac && j.jwl_coverage_frac < 0.95;
                      const coverageLow = j.jwl_coverage_frac < threshFrac;
                      const _AP_NAMES = new Set(["ammonium perchlorate", "ap", "nh4clo4"]);
                      const blendContainsAP = j.ingredient_coverage?.some(
                        (ic) => _AP_NAMES.has(ic.name.toLowerCase())
                      ) ?? false;
                      const badgeLabel = coverageFull ? "Full" : coveragePartial ? "Partial" : "Low";
                      const badgeClass = coverageFull
                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
                        : coveragePartial
                        ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25"
                        : "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/25";
                      const tooltipText = `JWL coverage fraction: ${coveragePct}% of the blend's HE mass has published JWL equation-of-state parameters in the database. ≥95% = Full (green), ${threshPct}–95% = Partial (amber), <${threshPct}% = Low (red). Components without JWL data are excluded from the blend fit; lower coverage reduces EOS accuracy.`;
                      return (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
                              JWL Equation of State — Hydrocode Input (AUTODYN / LS-DYNA)
                            </p>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {onJwlCoverageThresholdChange && (
                                <div className="flex items-center gap-1 text-[11px] text-muted-foreground/50" title="Minimum coverage % for the Partial band. Adjust to update all badges instantly.">
                                  <span>Threshold</span>
                                  <input
                                    type="number"
                                    min="50"
                                    max="95"
                                    step="5"
                                    value={jwlCoverageThreshold}
                                    onChange={e => onJwlCoverageThresholdChange(e.target.value)}
                                    onBlur={e => {
                                      const t = Math.min(95, Math.max(50, parseFloat(e.target.value) || 75));
                                      onJwlCoverageThresholdChange(String(t));
                                    }}
                                    className="w-10 px-1 py-px rounded border border-border/40 bg-muted/10 text-[11px] font-mono text-center text-foreground focus:outline-none focus:ring-1 focus:ring-primary/30"
                                  />
                                  <span>%</span>
                                </div>
                              )}
                              {j.source === "user" && (
                                <span
                                  title="One or more JWL parameters came from user-supplied overrides. These have not been independently validated — verify against experimental Hugoniot data before use."
                                  className="text-[12px] font-mono px-1.5 py-0.5 rounded border cursor-help bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25"
                                >
                                  ⚠ User-supplied, not validated
                                </span>
                              )}
                              <span
                                title={tooltipText}
                                className={`text-[12px] font-mono px-1.5 py-0.5 rounded border cursor-help ${badgeClass}`}
                              >
                                JWL Coverage: {badgeLabel} ({coveragePct}%)
                              </span>
                            </div>
                          </div>
                          {coverageLow && (
                            <JWLLowCoverageWarning
                              coveragePct={coveragePct}
                              threshold={threshPct}
                              formulationKey={(j.ingredient_coverage ?? [])
                                .slice()
                                .sort((a, b) => a.name.localeCompare(b.name))
                                .map((ic) => `${ic.name}:${ic.mass_fraction.toFixed(4)}`)
                                .join("|")}
                            />
                          )}
                          {blendContainsAP && (
                            <JWLAPDeflagrationWarning
                              formulationKey={`${tabCandidateIdx}:${(j.ingredient_coverage ?? [])
                                .slice()
                                .sort((a, b) => a.name.localeCompare(b.name))
                                .map((ic) => `${ic.name}:${ic.mass_fraction.toFixed(4)}`)
                                .join("|")}`}
                            />
                          )}
                          <JWLExportButtons
                            jwl={j}
                            detVelKmS={det.D_m_per_s / 1000}
                            detPressureGPa={det.P_GPa}
                            lowCoverage={coverageLow}
                            formulationName={tabFormulation?.label ?? `Candidate_${String.fromCharCode(65 + tabCandidateIdx)}`}
                            containsAP={blendContainsAP}
                          />
                          <div className="overflow-x-auto">
                            <table className="w-full text-[13px] font-mono border-collapse">
                              <thead>
                                <tr className="border-b border-border/30">
                                  <th className="text-left px-2 py-1.5 text-foreground font-semibold uppercase tracking-wide text-[12px]">Parameter</th>
                                  <th className="text-right px-2 py-1.5 text-foreground font-semibold uppercase tracking-wide text-[12px]">Value</th>
                                  <th className="text-left px-2 py-1.5 text-foreground font-semibold uppercase tracking-wide text-[12px]">Unit</th>
                                  <th className="text-left px-2 py-1.5 text-foreground font-semibold uppercase tracking-wide text-[12px] hidden sm:table-cell">Description</th>
                                </tr>
                              </thead>
                              <tbody>
                                {([
                                  { param: "A",    value: j.A.toFixed(2),       unit: "GPa",   desc: "Exponential pressure coefficient A" },
                                  { param: "B",    value: j.B.toFixed(4),       unit: "GPa",   desc: "Exponential pressure coefficient B" },
                                  { param: "R1",   value: j.R1.toFixed(4),      unit: "—",     desc: "Exponential decay parameter R₁" },
                                  { param: "R2",   value: j.R2.toFixed(4),      unit: "—",     desc: "Exponential decay parameter R₂" },
                                  { param: "ω",    value: j.omega.toFixed(4),   unit: "—",     desc: "Grüneisen parameter ω" },
                                  { param: "E₀",   value: j.E0.toFixed(4),      unit: "GJ/m³", desc: "Initial specific internal energy" },
                                  { param: "ρ₀",   value: j.rho0.toFixed(4),    unit: "g/cm³", desc: "Reference density" },
                                ] as const).map(({ param, value, unit, desc }) => (
                                  <tr key={param} className="border-b border-border/15 hover:bg-muted/10 transition-colors">
                                    <td className="px-2 py-1.5 font-bold text-foreground/80">{param}</td>
                                    <td className="px-2 py-1.5 text-right text-sky-700 dark:text-sky-400 tabular-nums">{value}</td>
                                    <td className="px-2 py-1.5 text-muted-foreground/50">{unit}</td>
                                    <td className="px-2 py-1.5 text-muted-foreground/50 hidden sm:table-cell">{desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {!coverageFull && (
                            <p className={`text-[12px] leading-snug ${coveragePartial ? "text-amber-700/70 dark:text-amber-400/60" : "text-red-700/70 dark:text-red-400/60"}`}>
                              ⚠ {coveragePct}% of HE mass covered by JWL database. Components without literature JWL data were excluded from the blend; verify parameters before hydrocode use.
                            </p>
                          )}
                          {j.ingredient_coverage && j.ingredient_coverage.length > 0 && (
                            <BlendCoverageDetails ingredientCoverage={j.ingredient_coverage} />
                          )}
                          <p className="text-[12px] text-muted-foreground/40 leading-snug">
                            P(V) = A(1 − ω/R₁V)·e<sup>−R₁V</sup> + B(1 − ω/R₂V)·e<sup>−R₂V</sup> + ωE₀/V, V = v/v₀.
                            Mass-fraction-weighted blend (Lee, Hornig &amp; Kury 1968; LLNL UCRL-50422).
                            Uncertainty ±15–25% on A, B; validate with experimental Hugoniot data before production use.
                          </p>
                        </div>
                      );
                    })()}
                    {/* Detonation product distribution table (EXPLO5-style) */}
                    {det.detonation_products && det.detonation_products.length > 0 && (
                      <ProductTable
                        entries={det.detonation_products}
                        excludedSpecies={det.excluded_products ?? []}
                        title="Detonation Products"
                        showMolPerMol={true}
                        method={det.t_cj_k != null ? "gibbs" : "sr"}
                      />
                    )}
                    {/* Calculation Notes (EXPLO5-style EOS echo) */}
                    <CalcNotesPanel eosNotes={det.eos_notes} />
                    {/* Method + references */}
                    <div className="px-3 py-2.5 bg-muted/8 border border-border/30 rounded-lg space-y-1.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-foreground">Method</p>
                      <p className="text-[13px] text-muted-foreground/60 leading-relaxed">
                        Kamlet-Jacobs (1968) empirical equations: D (km/s) = 1.01 × φ<sup>0.5</sup> × (1 + 1.30ρ₀),
                        P<sub>CJ</sub> (GPa) = ρ₀D²/4. Blend mixing: mass-fraction-weighted N, Q; mole-weighted M.
                        Inert components dilute Q. Aluminium included via empirical afterburning correction (Urbelis 2001).
                        Uncertainty: ±5 % on D, ±10 % on P<sub>CJ</sub>.
                      </p>
                      {(det.references ?? []).length > 0 && (
                        <div className="space-y-0.5 pt-1">
                          {(det.references ?? []).map((ref, i) => (
                            <p key={i} className="text-xs text-muted-foreground/40 leading-snug">• {ref}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })() : (
                <div className="flex items-start gap-3 px-4 py-4 bg-muted/8 border border-border/30 rounded-xl">
                  <Info className="w-4 h-4 text-muted-foreground/40 flex-shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm text-muted-foreground/70 font-medium">No high-energy filler detected in this formulation.</p>
                    <p className="text-[13px] text-muted-foreground/50 leading-relaxed">
                      The Chapman–Jouguet solver engages automatically when the composition contains a recognised
                      high-energy filler (RDX, HMX, CL-20, PETN, TATB, NTO, FOX-7, DNAN, or nitroguanidine) with role
                      "high_energy_filler". Add one of these components and re-run the evaluation to see CJ detonation outputs.
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── Stability & Shelf-Life tab ───────────────────────────────── */}
          {activeTab === "stability" && (
            <>
              <ModelSectionHeader
                title="Stability & Shelf-Life (Arrhenius / Eyring–van't Hoff Kinetics)"
                subtitle="First-order Arrhenius depletion model for stabiliser concentration. Uncertainty ±30 % typical for extrapolation beyond calibration data. Validate with isothermal storage trials or accelerated ageing per NATO STANAG 4527 / AOP-48."
                flag={solverFlags.ageing}
              />
              <SolverProvenanceBanner block={tabPhysics?.solverBlocks?.stability} />


              {tabPhysics?.ageing ? (
                <div className="space-y-4">
                  {tabPhysics.ageing.mission_profile_service_life_years != null && (() => {
                    const rawYr = tabPhysics.ageing.mission_profile_service_life_years;
                    const CALIB_CAP = 30;
                    const displayYr = Math.min(rawYr, CALIB_CAP);
                    const isExtrapolated = rawYr > CALIB_CAP;
                    return (
                      <div className="flex items-center justify-between px-4 py-3 bg-emerald-500/8 border border-emerald-500/25 rounded-xl">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400/80">
                            Field mission profile service life
                            {tabPhysics.ageing.stabiliser_name && (
                              <span className="ml-1.5 font-normal normal-case text-emerald-600/70 dark:text-emerald-400/60">
                                ({tabPhysics.ageing.stabiliser_name})
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground/75 mt-0.5">Temperate climate · Arrhenius weighted mean temperature · calibration range ≤ 30 yr</p>
                        </div>
                        <span
                          className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400"
                          title={isExtrapolated
                            ? `Computed value ${rawYr.toFixed(1)} yr — displayed as >${CALIB_CAP} yr because Arrhenius kinetics are calibrated to ${CALIB_CAP} years. Validate with accelerated ageing trials before relying on this figure.`
                            : undefined}
                        >
                          {isExtrapolated ? `>${CALIB_CAP}` : displayYr.toFixed(1)} yr
                        </span>
                      </div>
                    );
                  })()}
                  <ShelfLifePanel ageing={tabPhysics.ageing} formulationName={tabFormulation?.label ?? `Candidate ${String.fromCharCode(65 + tabCandidateIdx)}`} />
                </div>
              ) : (
                <div className="flex items-start gap-2 px-3 py-3 bg-muted/10 border border-border/30 rounded-lg">
                  <Info className="w-4 h-4 text-muted-foreground/40 flex-shrink-0 mt-0.5" />
                  <p className="text-[13px] text-muted-foreground/60 leading-relaxed">
                    Stability & shelf-life results not available for this candidate. Run the ballistics engine with a stabiliser-containing composition to see Arrhenius ageing curves and mission profile service life here.
                  </p>
                </div>
              )}
            </>
          )}

          {/* ── Sensitivity tab ──────────────────────────────────────────── */}
          {activeTab === "sensitivity" && (
            <>
              <ModelSectionHeader
                title="Sensitivity Screening (Literature Component Correlations)"
                subtitle="Screening model: open literature component class sensitivity correlations (LLNL Dobratz LLNL-PD, Meyer–Köhler–Homburg, UN GHS). Not a substitute for BAM drop-hammer, BAM friction, ESD spark, or DSC onset measurements. Mandatory lab testing required before any experimental work."
                flag={solverFlags.sensitivity}
              />
              <SolverProvenanceBanner block={tabPhysics?.solverBlocks?.sensitivity} />


              {tabFormulation ? (() => {
                const hasSensData = (
                  tabFormulation.sensitivity?.impact_j    != null ||
                  tabFormulation.sensitivity?.friction_n  != null ||
                  tabFormulation.sensitivity?.esd_mj      != null ||
                  tabPhysics?.sensitivity != null
                );
                if (!hasSensData) return (
                  <div className="flex items-start gap-2 px-3 py-3 bg-muted/10 border border-border/30 rounded-lg">
                    <Info className="w-4 h-4 text-muted-foreground/40 flex-shrink-0 mt-0.5" />
                    <p className="text-[13px] text-muted-foreground/60 leading-relaxed">No sensitivity screening data available for this candidate.</p>
                  </div>
                );
                const sensTag = tabPhysics?.provenance_tags?.find(t => t.metric.toLowerCase().includes("impact"));
                const effectiveSensTag: ProvenanceTag | undefined = tabPhysics
                  ? sensTag
                  : { metric: "sensitivity", source: "llm", label: "LLM estimate", color: "blue" };
                return (
                  <SafetyScreeningCard
                    formSensitivity={tabFormulation.sensitivity ?? undefined}
                    physicsSensitivity={tabPhysics?.sensitivity}
                    physicsAgeing={tabPhysics?.ageing}
                    sensTag={effectiveSensTag}
                    storageKey={formulationCompositionHash(tabFormulation.composition)}
                    storageConditions={tabFormulation.stability?.storage_conditions}
                    degradationNotes={tabFormulation.stability?.degradation_notes}
                    formulationLabel={tabFormulation.label ?? `Candidate_${String.fromCharCode(65 + tabCandidateIdx)}`}
                  />
                );
              })() : null}
            </>
          )}

          {activeTab === "analysis" && (
            <AiAnalysisPanel
              embedded
              simulationResult={tabPhysics as unknown as Record<string, unknown> | undefined}
            />
          )}

          </div>{/* end right scrollable content */}
        </div>{/* end two-column body */}

      </div>
    </div>
  );
}

// ── Calibrate Burn-Rate Law Panel ────────────────────────────────────────────────

const PROPELLANT_CLASSES = [
  { id: "composite",      label: "Composite (AP/fuel/binder)" },
  { id: "double_base",    label: "Double-Base (NC/NG)" },
  { id: "single_base",    label: "Single-Base (NC only)" },
  { id: "triple_base",    label: "Triple-Base (NC/NG/NQ)" },
  { id: "hmx_rdx",        label: "HMX/RDX-based" },
  { id: "nitroguanidine", label: "Nitroguanidine" },
  { id: "other",          label: "Other / Unknown" },
];

interface DataPointRow { pressure_mpa: string; burn_rate_mm_s: string }

interface CalibrationPrefill {
  name: string;
  propellant_class: string;
  reference: string;
  data_points?: { pressure_mpa: number; burn_rate_mm_s: number }[];
  existingR2?: number | null;
}

interface RegressionResult {
  a: number;
  n: number;
  r2: number;
  law_form: string;
  reference?: string;
  provenance?: string;
}

interface FitRegressionResponse {
  propellant_id?: number | null;
  name: string;
  regression: RegressionResult;
  message: string;
}

function CalibrateBurnRatePanel({
  platform,
  onSaved,
  prefill,
  onPrefillConsumed,
}: {
  platform: string;
  onSaved?: (name: string, a: number, n: number) => void;
  prefill?: CalibrationPrefill | null;
  onPrefillConsumed?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [propellantClass, setPropellantClass] = useState("composite");
  const [reference, setReference] = useState("");
  const [rows, setRows] = useState<DataPointRow[]>([
    { pressure_mpa: "", burn_rate_mm_s: "" },
    { pressure_mpa: "", burn_rate_mm_s: "" },
    { pressure_mpa: "", burn_rate_mm_s: "" },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fitResult, setFitResult] = useState<FitRegressionResponse | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [existingR2, setExistingR2] = useState<number | null>(null);
  const [pendingFitResult, setPendingFitResult] = useState<FitRegressionResponse | null>(null);
  const [showR2Warning, setShowR2Warning] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    setName(prefill.name);
    setPropellantClass(prefill.propellant_class);
    setReference(prefill.reference ?? "");
    if (prefill.data_points && prefill.data_points.length > 0) {
      setRows(prefill.data_points.map(dp => ({
        pressure_mpa: String(dp.pressure_mpa),
        burn_rate_mm_s: String(dp.burn_rate_mm_s),
      })));
    } else {
      setRows([
        { pressure_mpa: "", burn_rate_mm_s: "" },
        { pressure_mpa: "", burn_rate_mm_s: "" },
        { pressure_mpa: "", burn_rate_mm_s: "" },
      ]);
    }
    setFitResult(null);
    setError(null);
    setIsEditMode(true);
    setExistingR2(prefill.existingR2 ?? null);
    setPendingFitResult(null);
    setShowR2Warning(false);
    setOpen(true);
    onPrefillConsumed?.();
  }, [prefill]);

  function addRow() {
    setRows(r => [...r, { pressure_mpa: "", burn_rate_mm_s: "" }]);
    setFitResult(null);
  }

  function removeRow(i: number) {
    setRows(r => r.filter((_, j) => j !== i));
    setFitResult(null);
  }

  function updateRow(i: number, field: keyof DataPointRow, value: string) {
    setRows(r => r.map((row, j) => j === i ? { ...row, [field]: value } : row));
    setFitResult(null);
  }

  function handleNameChange(v: string) { setName(v); setFitResult(null); }
  function handleClassChange(v: string) { setPropellantClass(v); setFitResult(null); }

  const validPoints = rows.filter(
    r => r.pressure_mpa.trim() !== "" && r.burn_rate_mm_s.trim() !== "" &&
         parseFloat(r.pressure_mpa) > 0 && parseFloat(r.burn_rate_mm_s) > 0
  );

  const canFit = name.trim() !== "" && validPoints.length >= 2;

  async function callFitApi(dryRun: boolean): Promise<FitRegressionResponse> {
    const body = {
      name: name.trim(),
      propellant_class: propellantClass,
      platform: platform || "small_arms",
      reference: reference.trim() || undefined,
      data_points: validPoints.map(r => ({
        pressure_mpa: parseFloat(r.pressure_mpa),
        burn_rate_mm_s: parseFloat(r.burn_rate_mm_s),
      })),
      dry_run: dryRun,
    };
    const res = await fetch("/api/ballistics/fit-regression", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message ?? data.detail ?? `HTTP ${res.status}`);
    return data as FitRegressionResponse;
  }

  async function handleFit() {
    if (!canFit) return;
    setLoading(true);
    setError(null);
    setFitResult(null);
    setPendingFitResult(null);
    setShowR2Warning(false);
    try {
      if (isEditMode && existingR2 != null) {
        const dryResult = await callFitApi(true);
        if (dryResult.regression.r2 < existingR2) {
          setPendingFitResult(dryResult);
          setShowR2Warning(true);
          return;
        }
      }
      const data = await callFitApi(false);
      setFitResult(data);
      setIsEditMode(false);
      if (data.propellant_id != null) {
        onSaved?.(data.name, data.regression.a, data.regression.n);
      }
    } catch (e: any) {
      setError(e.message ?? "Request failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmSave() {
    if (!pendingFitResult) return;
    setLoading(true);
    setError(null);
    setShowR2Warning(false);
    try {
      const data = await callFitApi(false);
      setFitResult(data);
      setIsEditMode(false);
      setPendingFitResult(null);
      if (data.propellant_id != null) {
        onSaved?.(data.name, data.regression.a, data.regression.n);
      }
    } catch (e: any) {
      setError(e.message ?? "Request failed");
    } finally {
      setLoading(false);
    }
  }

  function handleCancelSave() {
    setPendingFitResult(null);
    setShowR2Warning(false);
  }

  const chartData = useMemo(() => {
    if (!fitResult) return null;
    const { a, n } = fitResult.regression;
    const pts = validPoints.map(r => ({
      p: parseFloat(r.pressure_mpa),
      r: parseFloat(r.burn_rate_mm_s),
    }));
    const minP = Math.min(...pts.map(p => p.p));
    const maxP = Math.max(...pts.map(p => p.p));
    const steps = 60;
    const curvePoints = Array.from({ length: steps + 1 }, (_, i) => {
      const p = minP + (maxP - minP) * (i / steps);
      return { p: parseFloat(p.toFixed(4)), fitted: parseFloat((a * Math.pow(p, n)).toFixed(4)) };
    });
    const scatterPoints = pts.map(pt => ({ p: pt.p, measured: pt.r }));
    return { curvePoints, scatterPoints };
  }, [fitResult, validPoints]);

  const r2Color = fitResult
    ? fitResult.regression.r2 >= 0.99 ? "text-emerald-600 dark:text-emerald-400"
    : fitResult.regression.r2 >= 0.95 ? "text-sky-600 dark:text-sky-400"
    : fitResult.regression.r2 >= 0.90 ? "text-amber-600 dark:text-amber-400"
    : "text-red-600 dark:text-red-400"
    : "";

  return (
    <div className="border border-border/50 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 bg-muted/10 hover:bg-muted/15 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-foreground/80" />
          <span className="text-sm font-bold text-foreground">Calibrate Burn-Rate Law</span>
          <span className="text-xs text-muted-foreground/50 font-mono">(optional — fit r=aP^n from your own data)</span>
          {isEditMode && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded px-1.5 py-0.5 leading-none">
              <Pencil className="w-2.5 h-2.5" /> Editing existing
            </span>
          )}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground/50" /> : <ChevronDown className="w-4 h-4 text-muted-foreground/50" />}
      </button>

      {open && (
        <div className="px-4 pb-5 pt-3 space-y-4 border-t border-border/40">
          {isEditMode ? (
            <p className="text-[13px] text-amber-700 dark:text-amber-400 bg-amber-500/8 border border-amber-500/20 rounded-lg px-3 py-2">
              <span className="font-semibold">Re-running calibration for "{name}".</span>
              {" "}Enter new measurement data below and submit to overwrite the existing regression law. The name, class, and reference are pre-filled from the library — edit them if needed.
            </p>
          ) : (
            <p className="text-[13px] text-muted-foreground/60">
              Enter pressure / burn-rate pairs from strand-burner or closed-bomb measurements.
              The engine fits Vieille's law <span className="font-mono">r = a·P^n</span> and persists the calibration for use in future ballistic evaluations.
            </p>
          )}

          <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-3", showR2Warning && "pointer-events-none opacity-50")}>
            <div>
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Propellant Name *</label>
              <input
                value={name}
                onChange={e => handleNameChange(e.target.value)}
                placeholder="e.g. AP/HTPB 68/12"
                disabled={showR2Warning}
                className="mt-1 w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 placeholder:text-muted-foreground/40 disabled:cursor-not-allowed"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Propellant Class</label>
              <select
                value={propellantClass}
                onChange={e => handleClassChange(e.target.value)}
                disabled={showR2Warning}
                className="mt-1 w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 disabled:cursor-not-allowed"
              >
                {PROPELLANT_CLASSES.map(c => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">Reference / Source</label>
              <input
                value={reference}
                onChange={e => setReference(e.target.value)}
                placeholder="e.g. Internal test report TM-2024-05, strand-burner run #42"
                disabled={showR2Warning}
                className="mt-1 w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 placeholder:text-muted-foreground/40 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          <div className={cn(showR2Warning && "pointer-events-none opacity-50")}>
            <div className="flex items-center justify-between mb-2">
              <div>
                <label className="text-xs font-bold text-foreground uppercase tracking-wider">Measurement Data Points</label>
                <p className="text-xs text-muted-foreground/50 mt-0.5">Minimum 2 points; more points produce a more reliable fit</p>
              </div>
              <button
                onClick={addRow}
                disabled={showR2Warning}
                className="flex items-center gap-1 text-[13px] text-primary/70 hover:text-primary transition-colors font-medium px-2 py-1 rounded hover:bg-primary/8 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="w-3 h-3" />
                Add row
              </button>
            </div>
            <div className="border border-border/50 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-muted/20 border-b border-border/40">
                    <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground/60 uppercase">#</th>
                    <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground/60">
                      Pressure (MPa)
                    </th>
                    <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground/60">
                      Burn Rate (mm/s)
                    </th>
                    <th className="px-2 py-2 w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {rows.map((row, i) => {
                    const pVal = parseFloat(row.pressure_mpa);
                    const rVal = parseFloat(row.burn_rate_mm_s);
                    const valid = row.pressure_mpa.trim() && row.burn_rate_mm_s.trim() && pVal > 0 && rVal > 0;
                    return (
                      <tr key={i} className={cn(valid ? "" : "bg-muted/5")}>
                        <td className="px-3 py-1.5 text-muted-foreground/40 font-mono text-xs">{i + 1}</td>
                        <td className="px-3 py-1.5">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.pressure_mpa}
                            onChange={e => updateRow(i, "pressure_mpa", e.target.value)}
                            placeholder="e.g. 5.0"
                            disabled={showR2Warning}
                            className="w-full bg-transparent text-foreground focus:outline-none text-xs placeholder:text-muted-foreground/35 font-mono disabled:cursor-not-allowed"
                          />
                        </td>
                        <td className="px-3 py-1.5">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.burn_rate_mm_s}
                            onChange={e => updateRow(i, "burn_rate_mm_s", e.target.value)}
                            placeholder="e.g. 8.5"
                            disabled={showR2Warning}
                            className="w-full bg-transparent text-foreground focus:outline-none text-xs placeholder:text-muted-foreground/35 font-mono disabled:cursor-not-allowed"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          {rows.length > 2 && (
                            <button
                              onClick={() => removeRow(i)}
                              disabled={showR2Warning}
                              className="text-muted-foreground/30 hover:text-red-500 transition-colors disabled:cursor-not-allowed disabled:opacity-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground/40 mt-1.5">
              {validPoints.length} valid point{validPoints.length !== 1 ? "s" : ""} entered
              {validPoints.length > 0 && validPoints.length < 2 && (
                <span className="text-amber-600 dark:text-amber-400 ml-1">— need at least 2</span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleFit}
              disabled={!canFit || loading || showR2Warning}
              className={cn(
                "flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all",
                canFit && !loading && !showR2Warning
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                  : "bg-muted text-muted-foreground/40 cursor-not-allowed"
              )}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BarChart2 className="w-4 h-4" />}
              {loading ? "Fitting…" : "Fit Regression"}
            </button>
            {!canFit && !loading && (
              <span className="text-[13px] text-muted-foreground/45">
                {name.trim() === "" ? "Enter a propellant name" : "Enter at least 2 valid data points"}
              </span>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 px-3 py-2.5 bg-red-500/10 border border-red-500/30 rounded-lg">
              <AlertTriangle className="w-3.5 h-3.5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-red-700 dark:text-red-400">{error}</p>
            </div>
          )}

          {showR2Warning && pendingFitResult && (
            <div className="border border-amber-500/40 rounded-xl bg-amber-500/8 px-4 py-4 space-y-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Fit quality has decreased</p>
                  <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                    The new calibration produces a worse goodness-of-fit than the currently saved law. Overwriting will replace the stored regression with a less accurate model.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border/50 bg-background px-3 py-2 text-center">
                  <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">Current (saved) R²</p>
                  <p className={cn(
                    "text-lg font-bold font-mono mt-0.5",
                    existingR2 != null && existingR2 >= 0.99 ? "text-emerald-600 dark:text-emerald-400"
                      : existingR2 != null && existingR2 >= 0.95 ? "text-sky-600 dark:text-sky-400"
                      : existingR2 != null && existingR2 >= 0.90 ? "text-amber-600 dark:text-amber-400"
                      : "text-red-600 dark:text-red-400"
                  )}>
                    {existingR2 != null ? existingR2.toFixed(4) : "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-center">
                  <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">New fit R²</p>
                  <p className={cn(
                    "text-lg font-bold font-mono mt-0.5",
                    pendingFitResult.regression.r2 >= 0.99 ? "text-emerald-600 dark:text-emerald-400"
                      : pendingFitResult.regression.r2 >= 0.95 ? "text-sky-600 dark:text-sky-400"
                      : pendingFitResult.regression.r2 >= 0.90 ? "text-amber-600 dark:text-amber-400"
                      : "text-red-600 dark:text-red-400"
                  )}>
                    {pendingFitResult.regression.r2.toFixed(4)}
                  </p>
                  <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-0.5">
                    ▼ {(existingR2! - pendingFitResult.regression.r2).toFixed(4)} worse
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={handleConfirmSave}
                  disabled={loading}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-amber-600 hover:bg-amber-700 text-white transition-colors disabled:opacity-50"
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                  Save anyway
                </button>
                <button
                  onClick={handleCancelSave}
                  disabled={loading}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold border border-border/60 hover:bg-muted/20 text-foreground transition-colors disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
                <span className="text-xs text-muted-foreground/50 ml-1">
                  Cancel keeps the existing calibration intact.
                </span>
              </div>
            </div>
          )}

          {fitResult && (
            <div className="space-y-4 pt-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">{fitResult.message}</p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="border border-border/50 rounded-lg px-4 py-3 bg-muted/5 text-center">
                  <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">Coefficient a</p>
                  <p className="text-lg font-bold font-mono text-foreground mt-1">{fitResult.regression.a.toFixed(5)}</p>
                  <p className="text-xs text-muted-foreground/40">mm·s⁻¹·MPa⁻ⁿ</p>
                </div>
                <div className="border border-border/50 rounded-lg px-4 py-3 bg-muted/5 text-center">
                  <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">Exponent n</p>
                  <p className="text-lg font-bold font-mono text-foreground mt-1">{fitResult.regression.n.toFixed(5)}</p>
                  <p className="text-xs text-muted-foreground/40">pressure exponent</p>
                </div>
                <div className="border border-border/50 rounded-lg px-4 py-3 bg-muted/5 text-center">
                  <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">R²</p>
                  <p className={cn("text-lg font-bold font-mono mt-1", r2Color)}>{fitResult.regression.r2.toFixed(4)}</p>
                  <span className={cn(
                    "inline-block mt-1 px-1.5 py-px rounded text-xs font-semibold leading-tight tracking-wide",
                    fitResult.regression.r2 >= 0.99
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20"
                      : fitResult.regression.r2 >= 0.95
                      ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20"
                      : "bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20"
                  )}>
                    {fitResult.regression.r2 >= 0.99 ? "Excellent" : fitResult.regression.r2 >= 0.95 ? "Good" : "Poor"}
                  </span>
                </div>
              </div>

              <div className="border border-border/40 rounded-lg px-3 py-2 bg-muted/5 font-mono text-sm text-foreground/80 flex items-center gap-2">
                <TrendingUp className="w-3.5 h-3.5 text-primary/60 flex-shrink-0" />
                <span>
                  r = <strong>{fitResult.regression.a.toFixed(4)}</strong> × P
                  <sup><strong>{fitResult.regression.n.toFixed(4)}</strong></sup>
                  &nbsp;&nbsp;
                  <span className="text-muted-foreground/50 text-xs font-sans">(r in mm/s, P in MPa)</span>
                </span>
              </div>

              {fitResult.regression.r2 < 0.90 && (
                <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    R² = {fitResult.regression.r2.toFixed(3)} is relatively low. Consider adding more data points
                    or checking for outliers in your measurements.
                  </p>
                </div>
              )}

              {fitResult.propellant_id != null && (
                <div className="flex items-center gap-2 text-[13px] text-muted-foreground/60">
                  <Database className="w-3 h-3" />
                  <span>Saved to database as propellant #{fitResult.propellant_id} — will be used in future evaluate calls for {fitResult.name}.</span>
                </div>
              )}

              {chartData && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider mb-2">
                    Fitted Curve vs. Measured Data
                  </p>
                  <div className="h-96 w-full px-16">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart margin={{ top: 8, right: 24, bottom: 28, left: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border) / 0.4)" />
                        <XAxis
                          dataKey="p"
                          type="number"
                          domain={["auto", "auto"]}
                          label={{ value: "Pressure (MPa)", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
                          tick={{ fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
                          tickLine={false}
                          axisLine={{ stroke: "hsl(var(--border) / 0.5)" }}
                        />
                        <YAxis
                          type="number"
                          domain={["auto", "auto"]}
                          label={<BurnRateSvgAxisLabel dx={12} />}
                          tick={{ fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
                          tickLine={false}
                          axisLine={{ stroke: "hsl(var(--border) / 0.5)" }}
                          width={42}
                        />
                        <ReTooltip
                          contentStyle={{
                            background: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border) / 0.5)",
                            borderRadius: "6px",
                            fontSize: "11px",
                            color: "hsl(var(--foreground))",
                          }}
                          formatter={(v: number, name: string) => [
                            `${v.toFixed(3)} mm/s`,
                            name === "fitted" ? "Fitted curve" : "Measured",
                          ]}
                          labelFormatter={(p) => `P = ${Number(p).toFixed(3)} MPa`}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: "10px", paddingTop: "8px" }}
                          formatter={(v) => v === "fitted" ? "Fitted curve" : "Measured data"}
                        />
                        <Line
                          data={chartData.curvePoints}
                          type="monotone"
                          dataKey="fitted"
                          stroke="hsl(var(--primary))"
                          strokeWidth={2}
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Scatter
                          data={chartData.scatterPoints}
                          dataKey="measured"
                          fill="hsl(var(--primary) / 0.3)"
                          stroke="hsl(var(--primary))"
                          strokeWidth={2.2}
                          name="measured"
                          shape="circle"
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Calibration Library Panel ────────────────────────────────────────────────────

interface RegressionLawEntry {
  id: number;
  propellant_id: number;
  name: string;
  propellant_class: string;
  law_form: string;
  a: number;
  n: number;
  r2?: number | null;
  reference?: string | null;
  created_at: string;
}

interface CalibrationDataPoint {
  pressure_mpa: number;
  burn_rate_mm_s: number;
}

function CalibrationLibraryPanel({
  refreshKey,
  onEdit,
}: {
  refreshKey?: number;
  onEdit?: (entry: RegressionLawEntry) => void;
}) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<RegressionLawEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [highlight, setHighlight] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editReference, setEditReference] = useState("");
  const [savingId, setSavingId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [dataPointsCache, setDataPointsCache] = useState<Record<number, CalibrationDataPoint[]>>({});
  const [dataPointsLoadingIds, setDataPointsLoadingIds] = useState<Set<number>>(new Set());
  const [dataPointsError, setDataPointsError] = useState<Record<number, string>>({});

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ballistics/regression-laws");
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? data.detail ?? `HTTP ${res.status}`);
      setEntries((data as { items: RegressionLawEntry[]; total: number }).items ?? []);
    } catch (e: any) {
      setError(e.message ?? "Failed to load calibrations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) fetchEntries();
  }, [open, fetchEntries]);

  const prevRefreshKey = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (refreshKey == null) return;
    if (prevRefreshKey.current === refreshKey) return;
    prevRefreshKey.current = refreshKey;
    if (open) {
      fetchEntries();
    } else {
      setOpen(true);
    }
    setHighlight(true);
    const t = setTimeout(() => setHighlight(false), 2000);
    return () => clearTimeout(t);
  }, [refreshKey, open, fetchEntries]);

  async function handleDelete(id: number) {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/ballistics/regression-laws/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? data.detail ?? `HTTP ${res.status}`);
      setEntries(prev => prev.filter(e => e.id !== id));
    } catch (e: any) {
      setError(e.message ?? "Delete failed");
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  }

  function startEditing(entry: RegressionLawEntry) {
    setEditingId(entry.id);
    setEditName(entry.name);
    setEditReference(entry.reference ?? "");
    setConfirmDeleteId(null);
  }

  function cancelEditing() {
    setEditingId(null);
    setEditName("");
    setEditReference("");
  }

  async function handlePatch(id: number) {
    setSavingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/ballistics/regression-laws/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName.trim() || undefined, reference: editReference.trim() || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error((data as any).message ?? (data as any).detail ?? `HTTP ${res.status}`);
      setEntries(prev => prev.map(e =>
        e.id === id ? { ...e, name: (data as any).name, reference: (data as any).reference ?? null } : e
      ));
      cancelEditing();
    } catch (e: any) {
      setError(e.message ?? "Save failed");
    } finally {
      setSavingId(null);
    }
  }

  function formatDate(iso: string) {
    try {
      return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    } catch {
      return iso;
    }
  }

  function formatClass(cls: string) {
    return cls.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  }

  async function toggleDataPoints(id: number) {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    if (dataPointsCache[id] !== undefined) return;
    setDataPointsLoadingIds(prev => new Set(prev).add(id));
    setDataPointsError(prev => { const n = { ...prev }; delete n[id]; return n; });
    try {
      const res = await fetch(`/api/ballistics/regression-laws/${id}/data-points`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail ?? `HTTP ${res.status}`);
      setDataPointsCache(prev => ({ ...prev, [id]: (data.data_points ?? []) as CalibrationDataPoint[] }));
    } catch (e: any) {
      setDataPointsError(prev => ({ ...prev, [id]: e.message ?? "Failed to load data points" }));
    } finally {
      setDataPointsLoadingIds(prev => { const n = new Set(prev); n.delete(id); return n; });
    }
  }

  return (
    <div className={cn(
      "border rounded-xl overflow-hidden transition-all duration-500",
      highlight ? "border-primary/60 shadow-[0_0_0_2px_hsl(var(--primary)/0.2)]" : "border-border/50",
    )}>
      <button
        onClick={() => setOpen(v => !v)}
        className={cn(
          "w-full flex items-center justify-between px-4 py-3 transition-colors text-left",
          highlight ? "bg-primary/8 hover:bg-primary/12" : "bg-muted/10 hover:bg-muted/15",
        )}
      >
        <div className="flex items-center gap-2">
          <Library className={cn("w-5 h-5 transition-colors", highlight ? "text-primary/70" : "text-foreground/80")} />
          <span className="text-sm font-semibold text-foreground">Calibration Library</span>
          <span className="text-xs text-muted-foreground/50 font-mono">(browse & manage saved regression laws)</span>
          {highlight && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary/80 bg-primary/10 border border-primary/30 rounded px-1.5 py-0.5 leading-none">
              <CheckCircle2 className="w-2.5 h-2.5" /> Saved
            </span>
          )}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground/50" /> : <ChevronDown className="w-4 h-4 text-muted-foreground/50" />}
      </button>

      {open && (
        <div className="border-t border-border/40">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground/60">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">Loading calibrations…</span>
            </div>
          )}

          {error && !loading && (
            <div className="flex items-start gap-2 m-4 px-4 py-3 bg-red-500/10 border border-red-500/30 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-red-600/90">{error}</p>
            </div>
          )}

          {!loading && !error && entries.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-muted-foreground/50">
              <Database className="w-6 h-6" />
              <p className="text-sm">No saved calibrations yet.</p>
              <p className="text-[13px]">Use the Calibrate Burn-Rate Law panel above to fit and persist a law.</p>
            </div>
          )}

          {!loading && entries.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-muted/20 border-b border-border/40">
                    <th className="w-6 px-2 py-2" />
                    <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">Name</th>
                    <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">Class</th>
                    <th className="text-center px-3 py-2 text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">a</th>
                    <th className="text-center px-3 py-2 text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">n</th>
                    <th className="text-center px-3 py-2 text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">R²</th>
                    <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">Reference</th>
                    <th className="text-left px-3 py-2 text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider">Saved</th>
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {entries.map(entry => {
                    const isEditing = editingId === entry.id;
                    const isExpanded = expandedId === entry.id;
                    const isLoadingDp = dataPointsLoadingIds.has(entry.id);
                    const dpPoints = dataPointsCache[entry.id];
                    const dpError = dataPointsError[entry.id];
                    return (
                      <React.Fragment key={entry.id}>
                        <tr className={cn(
                          "transition-colors",
                          isExpanded ? "border-b-0" : "border-b border-border/30",
                          isEditing ? "bg-primary/5" : "hover:bg-muted/10",
                        )}>
                          <td className="px-2 py-2.5 text-center">
                            <button
                              onClick={() => toggleDataPoints(entry.id)}
                              className={cn(
                                "p-0.5 rounded transition-colors",
                                isExpanded
                                  ? "text-primary/70 bg-primary/10 hover:bg-primary/15"
                                  : "text-muted-foreground/40 hover:text-primary/60 hover:bg-muted/30"
                              )}
                              title={isExpanded ? "Hide data points" : "Show original data points"}
                            >
                              {isLoadingDp
                                ? <Loader2 className="w-3 h-3 animate-spin" />
                                : isExpanded
                                ? <ChevronUp className="w-3 h-3" />
                                : <ChevronDown className="w-3 h-3" />
                              }
                            </button>
                          </td>
                          <td className="px-3 py-2.5 font-medium text-foreground/80 max-w-[160px]">
                            {isEditing ? (
                              <input
                                className="w-full text-xs bg-background border border-primary/40 rounded px-1.5 py-0.5 focus:outline-none focus:border-primary/70 text-foreground"
                                value={editName}
                                onChange={e => setEditName(e.target.value)}
                                placeholder="Propellant name"
                                autoFocus
                              />
                            ) : (
                              <span className="truncate block" title={entry.name}>{entry.name}</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground/70 whitespace-nowrap">
                            {formatClass(entry.propellant_class)}
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono text-foreground/70">
                            {entry.a.toFixed(4)}
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono text-foreground/70">
                            {entry.n.toFixed(4)}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {entry.r2 != null ? (
                              <div className="inline-flex flex-col items-center gap-0.5">
                                <span className={cn(
                                  "font-mono text-xs",
                                  entry.r2 >= 0.99 ? "text-emerald-600 dark:text-emerald-400"
                                    : entry.r2 >= 0.95 ? "text-amber-600 dark:text-amber-400"
                                    : "text-red-600 dark:text-red-400"
                                )}>
                                  {entry.r2.toFixed(4)}
                                </span>
                                <span className={cn(
                                  "inline-block px-1.5 py-px rounded text-xs font-semibold leading-tight tracking-wide",
                                  entry.r2 >= 0.99
                                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20"
                                    : entry.r2 >= 0.95
                                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20"
                                    : "bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20"
                                )}>
                                  {entry.r2 >= 0.99 ? "Excellent" : entry.r2 >= 0.95 ? "Good" : "Poor"}
                                </span>
                              </div>
                            ) : (
                              <span className="text-muted-foreground/30">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground/60 max-w-[160px]">
                            {isEditing ? (
                              <input
                                className="w-full text-xs bg-background border border-primary/40 rounded px-1.5 py-0.5 focus:outline-none focus:border-primary/70 text-foreground"
                                value={editReference}
                                onChange={e => setEditReference(e.target.value)}
                                placeholder="Reference / citation"
                              />
                            ) : (
                              <span className="truncate block" title={entry.reference ?? ""}>
                                {entry.reference || <span className="text-muted-foreground/30 italic">none</span>}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground/60 whitespace-nowrap">
                            {formatDate(entry.created_at)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {isEditing ? (
                              <div className="flex items-center gap-1 justify-end">
                                <button
                                  onClick={() => handlePatch(entry.id)}
                                  disabled={savingId === entry.id || !editName.trim()}
                                  className="flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30 transition-colors font-medium disabled:opacity-50"
                                >
                                  {savingId === entry.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                                  Save
                                </button>
                                <button
                                  onClick={cancelEditing}
                                  disabled={savingId === entry.id}
                                  className="text-xs px-2 py-0.5 rounded bg-muted/30 text-muted-foreground/70 hover:bg-muted/50 border border-border/40 transition-colors"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : confirmDeleteId === entry.id ? (
                              <div className="flex items-center gap-1 justify-end">
                                <span className="text-xs text-red-500/80 mr-1">Delete?</span>
                                <button
                                  onClick={() => handleDelete(entry.id)}
                                  disabled={deletingId === entry.id}
                                  className="text-xs px-2 py-0.5 rounded bg-red-500/15 text-red-600 hover:bg-red-500/25 border border-red-500/30 transition-colors disabled:opacity-50"
                                >
                                  {deletingId === entry.id ? <Loader2 className="w-3 h-3 animate-spin inline" /> : "Yes"}
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-xs px-2 py-0.5 rounded bg-muted/30 text-muted-foreground/70 hover:bg-muted/50 border border-border/40 transition-colors"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 justify-end">
                                <button
                                  onClick={() => startEditing(entry)}
                                  className="flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-muted/20 text-muted-foreground/70 hover:bg-muted/40 hover:text-foreground border border-border/40 transition-colors font-medium"
                                  title="Rename or update reference"
                                >
                                  <Pencil className="w-2.5 h-2.5" />
                                  Rename
                                </button>
                                <button
                                  onClick={() => onEdit?.(entry)}
                                  className="flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-primary/8 text-primary/70 hover:bg-primary/15 hover:text-primary border border-primary/20 transition-colors font-medium"
                                  title="Edit or re-run this calibration with new data"
                                >
                                  Re-run
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteId(entry.id)}
                                  className="text-muted-foreground/30 hover:text-red-500 transition-colors p-1 rounded hover:bg-red-500/8"
                                  title="Delete this calibration"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr key={`${entry.id}-dp`} className="border-b border-border/30 bg-muted/5">
                            <td colSpan={9} className="px-4 py-3">
                              {isLoadingDp && (
                                <div className="flex items-center gap-2 text-muted-foreground/60 py-2">
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span className="text-xs">Loading data points…</span>
                                </div>
                              )}
                              {dpError && (
                                <div className="flex items-center gap-2 text-red-500/80 text-xs py-1">
                                  <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                                  {dpError}
                                </div>
                              )}
                              {!isLoadingDp && !dpError && dpPoints && dpPoints.length === 0 && (
                                <p className="text-xs text-muted-foreground/50 italic py-1">
                                  No data points stored for this calibration (entry predates data-point storage).
                                </p>
                              )}
                              {!isLoadingDp && !dpError && dpPoints && dpPoints.length > 0 && (
                                <div className="flex flex-col gap-3">
                                  <div className="flex items-center gap-2">
                                    <BarChart2 className="w-3.5 h-3.5 text-primary/60" />
                                    <span className="text-[13px] font-semibold text-foreground/70">
                                      Original calibration data — {dpPoints.length} point{dpPoints.length !== 1 ? "s" : ""}
                                    </span>
                                    <span className="text-xs text-muted-foreground/50 font-mono">ṙ = a·P^n</span>
                                  </div>
                                  <div className="flex gap-4 flex-wrap">
                                    {/* Mini scatter chart */}
                                    <div className="flex-1 min-w-[200px]" style={{ height: 160 }}>
                                      <ResponsiveContainer width="100%" height="100%">
                                        <ComposedChart
                                          margin={{ top: 8, right: 8, bottom: 20, left: 28 }}
                                          data={dpPoints.map(pt => ({
                                            pressure_mpa: pt.pressure_mpa,
                                            burn_rate_mm_s: pt.burn_rate_mm_s,
                                            fit: entry.a * Math.pow(pt.pressure_mpa, entry.n),
                                          }))}
                                        >
                                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border)/0.4)" />
                                          <XAxis
                                            dataKey="pressure_mpa"
                                            type="number"
                                            domain={["auto", "auto"]}
                                            tick={{ fontSize: 13, fontWeight: 700, fill: "hsl(var(--muted-foreground)/0.8)" }}
                                            label={{ value: "P (MPa)", position: "insideBottom", offset: -10, fontSize: 13, fontWeight: 700, fill: "hsl(var(--muted-foreground)/0.7)" }}
                                          />
                                          <YAxis
                                            tick={{ fontSize: 13, fontWeight: 700, fill: "hsl(var(--muted-foreground)/0.8)" }}
                                            label={<BurnRateSvgAxisLabel fontSize={13} dx={8} />}
                                          />
                                          <ReTooltip
                                            contentStyle={{ fontSize: 12, borderRadius: 6 }}
                                            formatter={(val: number, name: string) =>
                                              name === "fit"
                                                ? [`${val.toFixed(3)} mm/s`, "Fit ṙ"]
                                                : [`${val.toFixed(3)} mm/s`, "Measured ṙ"]
                                            }
                                            labelFormatter={(v: number) => `P = ${Number(v).toFixed(3)} MPa`}
                                          />
                                          <Scatter
                                            name="Measured"
                                            dataKey="burn_rate_mm_s"
                                            fill="hsl(var(--primary))"
                                            opacity={0.85}
                                            r={4}
                                          />
                                          <Line
                                            name="Fit"
                                            type="monotone"
                                            dataKey="fit"
                                            stroke="hsl(var(--primary)/0.45)"
                                            strokeWidth={2.2}
                                            dot={false}
                                            strokeDasharray="4 2"
                                          />
                                        </ComposedChart>
                                      </ResponsiveContainer>
                                    </div>
                                    {/* Mini data table */}
                                    <div className="flex-shrink-0 overflow-auto max-h-[160px]">
                                      <table className="text-xs border border-border/40 rounded-lg overflow-hidden">
                                        <thead>
                                          <tr className="bg-muted/30">
                                            <th className="px-2.5 py-1 font-semibold text-muted-foreground/60 text-right whitespace-nowrap"># </th>
                                            <th className="px-2.5 py-1 font-semibold text-muted-foreground/60 text-right whitespace-nowrap">P (MPa)</th>
                                            <th className="px-2.5 py-1 font-semibold text-muted-foreground/60 text-right whitespace-nowrap">ṙ (mm/s)</th>
                                            <th className="px-2.5 py-1 font-semibold text-muted-foreground/60 text-right whitespace-nowrap">ṙ_fit (mm/s)</th>
                                            <th className="px-2.5 py-1 font-semibold text-muted-foreground/60 text-right whitespace-nowrap">Δ%</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {dpPoints.map((pt, i) => {
                                            const rFit = entry.a * Math.pow(pt.pressure_mpa, entry.n);
                                            const deltaPct = ((pt.burn_rate_mm_s - rFit) / rFit) * 100;
                                            return (
                                              <tr key={i} className={i % 2 === 0 ? "bg-background" : "bg-muted/10"}>
                                                <td className="px-2.5 py-0.5 text-muted-foreground/50 text-right font-mono">{i + 1}</td>
                                                <td className="px-2.5 py-0.5 text-right font-mono text-foreground/70">{pt.pressure_mpa.toFixed(3)}</td>
                                                <td className="px-2.5 py-0.5 text-right font-mono text-foreground/70">{pt.burn_rate_mm_s.toFixed(3)}</td>
                                                <td className="px-2.5 py-0.5 text-right font-mono text-muted-foreground/60">{rFit.toFixed(3)}</td>
                                                <td className={cn(
                                                  "px-2.5 py-0.5 text-right font-mono",
                                                  Math.abs(deltaPct) <= 2 ? "text-emerald-600 dark:text-emerald-400"
                                                    : Math.abs(deltaPct) <= 5 ? "text-amber-600 dark:text-amber-400"
                                                    : "text-red-600 dark:text-red-400"
                                                )}>
                                                  {deltaPct > 0 ? "+" : ""}{deltaPct.toFixed(1)}%
                                                </td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
              <div className="px-4 py-2 border-t border-border/30 flex items-center justify-between">
                <span className="text-xs text-muted-foreground/50">{entries.length} calibration{entries.length !== 1 ? "s" : ""} stored</span>
                <button
                  onClick={fetchEntries}
                  className="text-xs text-primary/60 hover:text-primary transition-colors font-medium"
                >
                  Refresh
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Reference Burn-Rate Comparison Panel ─────────────────────────────────────────

// Composed from colour tokens so all palette management stays in one place.
// Indices 1 & 2 reuse CHART_ANNOTATION_COLORS tokens (exact value match);
// the remaining six are drawn from CHART_REF_CURVE_COLORS.
const REF_CURVE_COLORS = [
  CHART_REF_CURVE_COLORS.blue,        // hsl(217 91% 60%) — cornflower blue
  CHART_ANNOTATION_COLORS.optimal,    // hsl(142 71% 45%) — green
  CHART_ANNOTATION_COLORS.medium,     // hsl(38 92% 50%)  — amber
  CHART_REF_CURVE_COLORS.violet,      // hsl(270 90% 65%) — soft violet
  CHART_REF_CURVE_COLORS.red,         // hsl(0 84% 60%)   — vivid red
  CHART_REF_CURVE_COLORS.teal,        // hsl(180 60% 45%) — teal
  CHART_REF_CURVE_COLORS.orange,      // hsl(30 95% 55%)  — orange
  CHART_REF_CURVE_COLORS.pink,        // hsl(300 60% 55%) — pink/magenta
];

function ReferenceBurnRatePanel() {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<RegressionLawEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Record<number, boolean>>({});
  const [pMin, setPMin] = useState(1);
  const [pMax, setPMax] = useState(400);
  const [inputMin, setInputMin] = useState("1");
  const [inputMax, setInputMax] = useState("400");

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ballistics/regression-laws");
      const data = await res.json();
      if (!res.ok) throw new Error((data as any).message ?? (data as any).detail ?? `HTTP ${res.status}`);
      setEntries(((data as { items: RegressionLawEntry[]; total: number }).items ?? []).slice().reverse());
    } catch (e: any) {
      setError(e.message ?? "Failed to load reference formulations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) fetchEntries();
  }, [open, fetchEntries]);

  function toggleEntry(id: number) {
    setSelectedIds(prev => ({ ...prev, [id]: !prev[id] }));
  }

  function selectAll() {
    const all: Record<number, boolean> = {};
    entries.forEach(e => { all[e.id] = true; });
    setSelectedIds(all);
  }

  function clearAll() {
    setSelectedIds({});
  }

  const colorMap = useMemo<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    entries.forEach((e, i) => {
      map[e.id] = REF_CURVE_COLORS[i % REF_CURVE_COLORS.length];
    });
    return map;
  }, [entries]);

  const selectedEntries = useMemo(
    () => entries.filter(e => selectedIds[e.id]),
    [entries, selectedIds],
  );

  const applyRange = () => {
    const lo = parseFloat(inputMin);
    const hi = parseFloat(inputMax);
    if (!isNaN(lo) && !isNaN(hi) && lo >= 0.1 && hi > lo) {
      setPMin(lo);
      setPMax(hi);
    }
  };

  const NUM_POINTS = 80;

  const chartData = useMemo(() => {
    if (selectedEntries.length === 0) return [];
    const P_MIN = Math.max(0.1, pMin);
    const P_MAX = Math.max(P_MIN + 0.1, pMax);
    return Array.from({ length: NUM_POINTS }, (_, i) => {
      const P = P_MIN + (i * (P_MAX - P_MIN)) / (NUM_POINTS - 1);
      const pt: Record<string, number> = { p: +P.toFixed(2) };
      for (const entry of selectedEntries) {
        pt[`r_${entry.id}`] = +(entry.a * Math.pow(Math.max(P, 1e-9), entry.n)).toFixed(3);
      }
      return pt;
    });
  }, [selectedEntries, pMin, pMax]);

  const axisProps = {
    tick: { fontSize: 17, fill: "hsl(var(--foreground))", fontWeight: 700 },
    tickLine: false as const,
    tickMargin: 8,
    axisLine: { stroke: "hsl(var(--foreground) / 0.7)", strokeWidth: 2 },
  };
  const gridProps = { strokeDasharray: "3 3", stroke: "hsl(var(--border) / 0.6)" };
  const tooltipStyle = {
    backgroundColor: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border) / 0.6)",
    borderRadius: 6,
    fontSize: 14,
    color: "hsl(var(--foreground))",
    padding: "4px 8px",
  };

  function formatClass(cls: string) {
    return cls.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  }

  return (
    <div className="border border-border/50 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 bg-muted/10 hover:bg-muted/15 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-foreground/80" />
          <span className="text-sm font-semibold text-foreground">Reference Burn-Rate Library</span>
          <span className="text-xs text-muted-foreground/50 font-mono">(browse & compare all reference curves side by side)</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground/50" /> : <ChevronDown className="w-4 h-4 text-muted-foreground/50" />}
      </button>

      {open && (
        <div className="border-t border-border/40 px-4 py-4 space-y-4">
          <p className="text-[13px] text-muted-foreground/60 leading-snug">
            Select one or more reference formulations to plot their Vieille burn-rate curves (r = a·P<sup>n</sup>) side by side.
            No simulation run required.
          </p>

          {loading && (
            <div className="flex items-center gap-2 py-4 text-muted-foreground/60">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-xs">Loading formulations…</span>
            </div>
          )}

          {error && !loading && (
            <div className="flex items-start gap-2 px-3 py-2.5 bg-red-500/10 border border-red-500/30 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-red-600/90">{error}</p>
            </div>
          )}

          {!loading && !error && entries.length === 0 && (
            <div className="flex flex-col items-center gap-1.5 py-8 text-muted-foreground/50">
              <Database className="w-5 h-5" />
              <p className="text-xs">No reference formulations found.</p>
            </div>
          )}

          {!loading && entries.length > 0 && (
            <>
              {/* Formulation list */}
              <div className="space-y-1">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
                    {entries.length} formulation{entries.length !== 1 ? "s" : ""} · click to toggle on chart
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={selectAll}
                      className="text-xs text-primary/70 hover:text-primary font-medium transition-colors"
                    >
                      Select all
                    </button>
                    <span className="text-muted-foreground/30">·</span>
                    <button
                      onClick={clearAll}
                      className="text-xs text-muted-foreground/50 hover:text-foreground/70 font-medium transition-colors"
                    >
                      Clear
                    </button>
                    <button
                      onClick={fetchEntries}
                      className="text-xs text-muted-foreground/40 hover:text-primary/60 font-medium transition-colors"
                    >
                      Refresh
                    </button>
                  </div>
                </div>

                <div className="grid gap-1.5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
                  {entries.map(entry => {
                    const isSelected = !!selectedIds[entry.id];
                    const color = colorMap[entry.id];
                    const checkboxId = `ref-curve-${entry.id}`;
                    return (
                      <label
                        key={entry.id}
                        htmlFor={checkboxId}
                        className={cn(
                          "flex items-start gap-2.5 px-3 py-2 rounded-lg border cursor-pointer transition-all",
                          isSelected
                            ? "bg-primary/6 border-primary/30 shadow-sm"
                            : "bg-muted/10 border-border/40 hover:bg-muted/20 hover:border-border/60",
                        )}
                      >
                        <input
                          id={checkboxId}
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleEntry(entry.id)}
                          className="sr-only"
                          aria-label={entry.name}
                        />
                        <div
                          className="flex items-center justify-center w-4 h-4 mt-0.5 rounded border flex-shrink-0 transition-colors"
                          style={isSelected
                            ? { backgroundColor: color, borderColor: color }
                            : { backgroundColor: "transparent", borderColor: "hsl(var(--border) / 0.6)" }
                          }
                        >
                          {isSelected && (
                            <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 10 10" fill="currentColor">
                              <path d="M2 5.5 L4 8 L8 2.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[13px] font-semibold text-foreground/85 truncate">{entry.name}</span>
                            <span className="inline-block px-1.5 py-px rounded text-xs font-medium bg-muted/30 text-muted-foreground/60 border border-border/30 whitespace-nowrap">
                              {formatClass(entry.propellant_class)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs font-mono text-muted-foreground/60">
                              a = {entry.a.toFixed(4)}
                            </span>
                            <span className="text-xs font-mono text-muted-foreground/60">
                              n = {entry.n.toFixed(4)}
                            </span>
                            {entry.r2 != null && (
                              <span className="text-xs font-mono text-muted-foreground/50">
                                R² = {entry.r2.toFixed(3)}
                              </span>
                            )}
                          </div>
                          {entry.reference && (
                            <p className="text-xs text-muted-foreground/40 truncate mt-0.5 leading-tight" title={entry.reference}>
                              {entry.reference}
                            </p>
                          )}
                        </div>
                        {isSelected && (
                          <span
                            className="flex-shrink-0 w-3 h-3 rounded-full mt-1"
                            style={{ backgroundColor: color }}
                          />
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Chart area */}
              {selectedEntries.length > 0 ? (
                <div className="space-y-2 pt-1">
                  {/* Pressure range controls */}
                  <div className="flex items-center gap-1.5">
                    <Sliders className="w-3 h-3 text-muted-foreground/40 shrink-0" />
                    <span className="text-xs text-foreground shrink-0">Range:</span>
                    <input
                      type="number"
                      min={0.1}
                      step={1}
                      value={inputMin}
                      onChange={e => setInputMin(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && applyRange()}
                      className="w-16 px-1.5 py-0.5 text-xs font-mono bg-muted/20 border border-border/40 rounded focus:outline-none focus:border-primary/50 text-foreground/80"
                      placeholder="min"
                      aria-label="Minimum pressure (MPa)"
                    />
                    <span className="text-xs text-muted-foreground/40">–</span>
                    <input
                      type="number"
                      min={0.2}
                      step={1}
                      value={inputMax}
                      onChange={e => setInputMax(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && applyRange()}
                      className="w-16 px-1.5 py-0.5 text-xs font-mono bg-muted/20 border border-border/40 rounded focus:outline-none focus:border-primary/50 text-foreground/80"
                      placeholder="max"
                      aria-label="Maximum pressure (MPa)"
                    />
                    <span className="text-xs text-muted-foreground/40">MPa</span>
                    <button
                      onClick={applyRange}
                      className="px-1.5 py-0.5 text-xs font-medium bg-primary/10 hover:bg-primary/20 border border-primary/30 rounded transition-colors text-primary/80"
                    >
                      Apply
                    </button>
                  </div>

                  {/* Legend */}
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {selectedEntries.map(entry => (
                      <span key={entry.id} className="flex items-center gap-1 text-xs text-muted-foreground/70">
                        <span
                          className="inline-block w-5 h-0.5 rounded flex-shrink-0"
                          style={{ backgroundColor: colorMap[entry.id] }}
                        />
                        {entry.name}
                      </span>
                    ))}
                  </div>

                  <div className="h-96 w-full px-16">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={chartData} margin={{ top: 6, right: 24, bottom: 28, left: 20 }}>
                        <CartesianGrid {...gridProps} />
                        <XAxis
                          dataKey="p"
                          type="number"
                          domain={[pMin, pMax]}
                          label={{ value: "Pressure (MPa)", position: "insideBottom", offset: -14, fontSize: 17, fontWeight: 700, fill: "hsl(var(--foreground))" }}
                          {...axisProps}
                        />
                        <YAxis
                          type="number"
                          domain={[0, "auto"]}
                          tickCount={5}
                          label={<BurnRateSvgAxisLabel />}
                          width={58}
                          {...axisProps}
                        />
                        <ReTooltip
                          contentStyle={tooltipStyle}
                          content={({ active, payload, label }) => {
                            if (!active || !payload || payload.length === 0) return null;
                            return (
                              <div style={tooltipStyle}>
                                <p style={{ margin: "0 0 3px", fontWeight: 600 }}>
                                  {`P = ${Number(label).toFixed(2)} MPa`}
                                </p>
                                {payload.map((p, i) => {
                                  const entryId = Number(String(p.dataKey).replace("r_", ""));
                                  const entry = entries.find(e => e.id === entryId);
                                  return (
                                    <p key={i} style={{ margin: "1px 0", color: p.color as string }}>
                                      {`${Number(p.value).toFixed(2)} mm/s`}
                                      <span style={{ color: "hsl(var(--muted-foreground) / 0.6)", marginLeft: 5 }}>
                                        {entry?.name ?? String(p.dataKey)}
                                      </span>
                                    </p>
                                  );
                                })}
                              </div>
                            );
                          }}
                        />
                        {selectedEntries.map(entry => (
                          <Line
                            key={entry.id}
                            type="monotone"
                            dataKey={`r_${entry.id}`}
                            stroke={colorMap[entry.id]}
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                            name={entry.name}
                          />
                        ))}
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-xs text-muted-foreground/40 leading-snug">
                    {selectedEntries.length} curve{selectedEntries.length !== 1 ? "s" : ""} overlaid · Vieille law r = a·P<sup>n</sup> · pressure range {pMin}–{pMax} MPa
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-2 px-3 py-3 bg-muted/8 border border-border/30 rounded-lg text-[13px] text-muted-foreground/50">
                  <TrendingUp className="w-4 h-4 flex-shrink-0 opacity-50" />
                  Select one or more formulations above to plot their burn-rate curves here.
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Supported Ingredients Reference Panel ────────────────────────────────────────

const CATEGORY_COLORS: Record<string, string> = {
  "Oxidiser":                "bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-400",
  "Metal Fuel":              "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400",
  "Binder":                  "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400",
  "Plasticiser (energetic)": "bg-orange-500/10 border-orange-500/30 text-orange-700 dark:text-orange-400",
  "Plasticiser (inert)":     "bg-slate-500/10 border-slate-500/30 text-slate-600 dark:text-slate-400",
  "High-energy Filler":      "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400",
  "Burn-rate Modifier":      "bg-violet-500/10 border-violet-500/30 text-violet-700 dark:text-violet-400",
  "Stabiliser":              "bg-teal-500/10 border-teal-500/30 text-teal-700 dark:text-teal-400",
  "Bonding Agent":           "bg-pink-500/10 border-pink-500/30 text-pink-700 dark:text-pink-400",
  "Nanomaterial":            "bg-cyan-500/10 border-cyan-500/30 text-cyan-700 dark:text-cyan-400",
  "Primary Explosive":       "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-400",
  "Pyrotechnic":             "bg-yellow-500/10 border-yellow-500/30 text-yellow-700 dark:text-yellow-500",
  "Solvent":                 "bg-sky-500/10 border-sky-500/30 text-sky-700 dark:text-sky-400",
  "Curing Agent":            "bg-lime-500/10 border-lime-500/30 text-lime-700 dark:text-lime-400",
  "Gas Generator":           "bg-indigo-500/10 border-indigo-500/30 text-indigo-700 dark:text-indigo-400",
  "Specialty":               "bg-purple-500/10 border-purple-500/30 text-purple-700 dark:text-purple-400",
};

// Category display order — the 16 DB categories sorted by role importance
const CATEGORY_ORDER = [
  "Oxidiser", "High-energy Filler", "Metal Fuel", "Binder",
  "Plasticiser (energetic)", "Plasticiser (inert)", "Burn-rate Modifier",
  "Stabiliser", "Bonding Agent", "Curing Agent", "Nanomaterial",
  "Pyrotechnic", "Primary Explosive", "Gas Generator", "Solvent", "Specialty",
];

// Maps component-library category labels → YAML reactant database class values
const CATEGORY_TO_CLASS: Record<string, string> = {
  "Oxidiser":                  "oxidiser",
  "High-energy Filler":        "HE_secondary",
  "Metal Fuel":                "metal_fuel",
  "Binder":                    "binder",
  "Plasticiser (energetic)":   "plasticiser_energetic",
  "Plasticiser (inert)":       "plasticiser_inert",
  "Burn-rate Modifier":        "burn_rate_modifier",
  "Stabiliser":                "stabiliser",
  "Bonding Agent":             "bonding_agent",
  "Curing Agent":              "curing_agent",
  "Nanomaterial":              "nanomaterial",
  "Pyrotechnic":               "pyrotechnic",
  "Primary Explosive":         "HE_primary",
  "Gas Generator":             "specialty",
  "Specialty":                 "specialty",
};

// Module-level cache for all DB components (populated once on first panel open)
let _allDbComponentsCache: PropellantIngredient[] | null = null;

// ── Estimated combustion products helper ──────────────────────────────────────
// Simple elemental-balance model: Cl→HCl, H→H₂O, C→CO₂ (O-rich) or CO, N→N₂,
// Al→Al₂O₃, Mg→MgO, B→B₂O₃.  Results labeled "estimated" — not CEA output.
interface EstimatedProduct { formula: string; note?: string }

function _computeEstimatedProducts(composition: { component: string }[], ingredients: PropellantIngredient[]): EstimatedProduct[] {
  const normMap = new Map(ingredients.map(i => [normIngredient(i.name), i]));
  let hasC = false, hasH = false, hasCl = false, hasAl = false, hasMg = false;
  let hasB = false, hasSi = false, hasN = false, hasO = false, hasPb = false;
  let hasSr = false, hasBa = false, hasK = false, hasFe = false;

  for (const row of composition) {
    const ing = normMap.get(normIngredient(row.component));
    const formula = ing?.formula ?? "";
    if (/C/i.test(formula)) hasC = true;
    if (/H/i.test(formula)) hasH = true;
    if (/Cl/i.test(formula)) hasCl = true;
    if (/Al/i.test(formula)) hasAl = true;
    if (/Mg/i.test(formula)) hasMg = true;
    if (/\bB\b|B₂|[^a-z]B[^a-z]/.test(formula)) hasB = true;
    if (/Si/i.test(formula)) hasSi = true;
    if (/N/i.test(formula)) hasN = true;
    if (/O/i.test(formula)) hasO = true;
    if (/Pb/i.test(formula)) hasPb = true;
    if (/Sr/i.test(formula)) hasSr = true;
    if (/Ba/i.test(formula)) hasBa = true;
    if (/\bK\b|K₂|KNO|KClO/.test(formula)) hasK = true;
    if (/Fe/i.test(formula)) hasFe = true;
  }

  const products: EstimatedProduct[] = [];
  if (hasCl && hasH) products.push({ formula: "HCl", note: "from Cl⁻" });
  if (hasH) products.push({ formula: "H₂O" });
  if (hasC && hasO) products.push({ formula: "CO₂", note: "O-rich" });
  if (hasC && !hasO) products.push({ formula: "CO", note: "fuel-rich" });
  if (hasN) products.push({ formula: "N₂" });
  if (hasAl) products.push({ formula: "Al₂O₃" });
  if (hasMg) products.push({ formula: "MgO" });
  if (hasB) products.push({ formula: "B₂O₃" });
  if (hasSi) products.push({ formula: "SiO₂" });
  if (hasK) products.push({ formula: "KCl", note: "or KOH" });
  if (hasSr) products.push({ formula: "SrO" });
  if (hasBa) products.push({ formula: "BaO" });
  if (hasPb) products.push({ formula: "PbO", note: "condensed" });
  if (hasFe) products.push({ formula: "Fe₂O₃", note: "partial" });
  return products;
}

/** Molecular weights (g/mol) for common NASA CEA exhaust species */
const CEA_SPECIES_MW: Record<string, number> = {
  "H2O":   18.015,
  "CO2":   44.010,
  "CO":    28.010,
  "H2":     2.016,
  "N2":    28.014,
  "O2":    32.000,
  "HCl":   36.461,
  "Cl":    35.453,
  "Cl2":   70.906,
  "OH":    17.008,
  "H":      1.008,
  "O":     15.999,
  "N":     14.007,
  "NO":    30.006,
  "NO2":   46.005,
  "Al2O3": 101.961,
  "AlCl":  62.434,
  "AlCl2": 97.887,
  "AlCl3": 133.340,
  "AlO":   42.981,
  "Al":    26.982,
  "AlOH":  43.989,
  "NH3":   17.031,
  "CH4":   16.043,
  "C":     12.011,
  "HF":    20.006,
  "Ar":    39.948,
  "HNO3":  63.012,
};

/**
 * Compute estimated HCl emission yield (g HCl / kg propellant burned).
 *
 * Method: mass fraction of HCl = x_HCl × MW_HCl / M_mix, scaled to g/kg.
 * M_mix is the mole-fraction-weighted mean molecular weight of the product mix.
 * Species without a known MW are excluded from the M_mix estimate.
 *
 * Reference: range-safety HCl emission factors use the same mass-fraction approach
 * (e.g. AFSPCMAN 91-710, NASA EWR 127-1).
 */
function computeHclYield(mole_fractions: Record<string, number>): number | null {
  const x_HCl = mole_fractions["HCl"] ?? 0;
  if (x_HCl <= 0) return null;
  let sumXM = 0, sumX = 0;
  for (const [sp, x] of Object.entries(mole_fractions)) {
    const mw = CEA_SPECIES_MW[sp];
    if (mw != null && x > 0) { sumXM += x * mw; sumX += x; }
  }
  if (sumX <= 0 || sumXM <= 0) return null;
  const M_mix = sumXM / sumX;
  return (x_HCl * 36.461 / M_mix) * 1000;
}

function CeaProductsPanel({
  mole_fractions,
  mole_fractions_chamber,
  mole_fractions_throat,
  mole_fractions_exit,
}: {
  mole_fractions: Record<string, number>;
  mole_fractions_chamber?: Record<string, number>;
  mole_fractions_throat?: Record<string, number>;
  mole_fractions_exit?: Record<string, number>;
}) {
  const [open, setOpen] = useState(false);
  const [activeStation, setActiveStation] = useState<"chamber" | "throat" | "exit">("exit");

  // Prefer the explicit exit field when non-empty; fall back to the legacy field
  const exitMf = (mole_fractions_exit && Object.keys(mole_fractions_exit).length > 0)
    ? mole_fractions_exit
    : mole_fractions;
  const hasChamberMf = !!(mole_fractions_chamber && Object.keys(mole_fractions_chamber).length > 0);
  const hasThroatMf  = !!(mole_fractions_throat  && Object.keys(mole_fractions_throat).length > 0);
  const hasStationData = hasChamberMf || hasThroatMf;

  // Resolve the mole fractions shown in the bar chart for the active station
  const activeMf: Record<string, number> =
    activeStation === "chamber" && hasChamberMf ? mole_fractions_chamber! :
    activeStation === "throat"  && hasThroatMf  ? mole_fractions_throat!  :
    exitMf;

  const entries = Object.entries(activeMf).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0 && Object.entries(exitMf).length === 0) return null;
  const top = entries.length > 0 ? entries[0][1] : 0;

  const hclYieldExit    = useMemo(() => computeHclYield(exitMf),                             [exitMf]);
  const hclYieldChamber = useMemo(() => mole_fractions_chamber ? computeHclYield(mole_fractions_chamber) : null, [mole_fractions_chamber]);
  const hclYieldThroat  = useMemo(() => mole_fractions_throat  ? computeHclYield(mole_fractions_throat)  : null, [mole_fractions_throat]);

  const hasStationBreakdown = hclYieldChamber != null || hclYieldThroat != null;

  const STATION_LABELS: Record<"chamber" | "throat" | "exit", string> = {
    chamber: "Chamber",
    throat:  "Throat",
    exit:    "Exit",
  };
  const activeLabel = STATION_LABELS[activeStation];

  return (
    <div className="rounded-lg border border-border/30 bg-muted/5 overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-muted/10 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-foreground/60 uppercase tracking-wider">CEA Combustion Products</span>
          <span className="px-1.5 py-0 text-[11px] font-semibold border rounded bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400">CEA</span>
          {hclYieldExit != null && !open && (
            <span
              className="px-1.5 py-0 text-[11px] font-semibold border rounded bg-orange-500/10 border-orange-500/30 text-orange-700 dark:text-orange-400"
              title={`Exit-plane HCl yield (most relevant for plume modelling): ${hclYieldExit.toFixed(1)} g HCl / kg propellant`}
            >
              HCl {hclYieldExit.toFixed(1)} g/kg
            </span>
          )}
        </div>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />}
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2">
          {/* Station selector — only shown when per-station fractions are available */}
          {hasStationData && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground/40 mr-0.5">Station:</span>
              {(["chamber", "throat", "exit"] as const).map(stn => {
                const enabled = stn === "exit" || (stn === "chamber" && hasChamberMf) || (stn === "throat" && hasThroatMf);
                const isActive = activeStation === stn;
                return (
                  <button
                    key={stn}
                    disabled={!enabled}
                    onClick={() => setActiveStation(stn)}
                    className={cn(
                      "px-2 py-0.5 text-[11px] font-medium rounded border transition-colors",
                      isActive
                        ? "bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300"
                        : enabled
                          ? "bg-muted/10 border-border/30 text-muted-foreground/60 hover:bg-muted/30 hover:text-foreground/70"
                          : "bg-muted/5 border-border/20 text-muted-foreground/25 cursor-not-allowed",
                    )}
                  >
                    {STATION_LABELS[stn]}
                  </button>
                );
              })}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground/40 leading-snug">
            Equilibrium mole fractions from NASA CEA at {hasStationData ? activeLabel.toLowerCase() : "nozzle exit"} conditions. {entries.length} species (&gt;0.01 ppm).
          </p>
          <div className="space-y-0.5">
            {entries.length === 0 ? (
              <p className="text-[11px] text-muted-foreground/30 italic">No data for this station.</p>
            ) : entries.map(([sp, frac]) => {
              const pct = top > 0 ? frac / top : 0;
              return (
                <div key={sp} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 text-xs font-mono text-foreground/70">{sp}</span>
                  <div className="flex-1 h-1.5 rounded-full bg-border/20 overflow-hidden">
                    <div className="h-full rounded-full bg-sky-500/50" style={{ width: `${Math.round(pct * 100)}%` }} />
                  </div>
                  <span className="w-16 text-right text-xs font-mono text-muted-foreground/60 shrink-0">{frac.toFixed(5)}</span>
                </div>
              );
            })}
          </div>
          {hclYieldExit != null && (
            <div
              className="flex items-start gap-2 mt-1 px-2.5 py-2 rounded-md border border-orange-400/30 bg-orange-500/5"
              title={[
                "HCl Emission Yield (estimated)",
                "",
                "Method: mass fraction of HCl in exhaust × 1000",
                "  mass fraction = x_HCl × MW_HCl / M_mix",
                "  M_mix = Σ(xᵢ × MWᵢ) — mole-fraction-weighted mean molecular weight",
                "  MW_HCl = 36.461 g/mol",
                "",
                "Assumes conservation of mass (1 kg propellant → 1 kg exhaust).",
                "Ref: AFSPCMAN 91-710 / NASA EWR 127-1 HCl emission factor methodology.",
              ].join("\n")}
            >
              <span className="mt-px text-orange-500/80 shrink-0">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                  <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                {/* Per-station HCl progression */}
                {hasStationBreakdown ? (
                  <>
                    <div className="text-xs font-semibold text-orange-700 dark:text-orange-400 mb-1.5">HCl yield across nozzle stations</div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {([
                        { label: "Chamber", val: hclYieldChamber, primary: false },
                        { label: "Throat",  val: hclYieldThroat,  primary: false },
                        { label: "Exit",    val: hclYieldExit,    primary: true  },
                      ] as Array<{ label: string; val: number | null; primary: boolean }>).map((stn, i, arr) => (
                        <div key={stn.label} className="flex items-center gap-1.5">
                          <div className={`flex flex-col items-center px-2 py-1 rounded border ${stn.primary ? "border-orange-400/50 bg-orange-500/10" : "border-border/30 bg-muted/10"}`}>
                            <span className="text-[10px] text-muted-foreground/50 leading-none mb-0.5">{stn.label}</span>
                            {stn.val != null
                              ? <span className={`text-xs font-mono font-bold ${stn.primary ? "text-orange-700 dark:text-orange-300" : "text-foreground/60"}`}>{stn.val.toFixed(1)}</span>
                              : <span className="text-xs font-mono text-muted-foreground/30">—</span>
                            }
                          </div>
                          {i < arr.length - 1 && (
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground/30 shrink-0">
                              <polyline points="9 18 15 12 9 6"/>
                            </svg>
                          )}
                        </div>
                      ))}
                      <span className="text-[10px] text-muted-foreground/40 ml-1">g HCl / kg</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground/50 leading-snug mt-1.5">
                      HCl recombines across the nozzle. Exit-plane value is used for plume and ground-level impact assessment. Ref: AFSPCMAN 91-710.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs font-semibold text-orange-700 dark:text-orange-400">HCl yield (exit-plane)</span>
                      <span className="text-sm font-mono font-bold text-orange-700 dark:text-orange-300">{hclYieldExit.toFixed(1)}</span>
                      <span className="text-xs text-orange-600/70 dark:text-orange-400/70">g HCl / kg propellant</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground/50 leading-snug mt-0.5">
                      Estimated from CEA exit-plane mole fraction · mean MW · mass-fraction method. Hover for derivation. Ref: AFSPCMAN 91-710.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function EstimatedProductsPanel({ composition, ingredients }: { composition: { component: string }[]; ingredients: PropellantIngredient[] }) {
  const [open, setOpen] = useState(false);
  const products = useMemo(() => _computeEstimatedProducts(composition, ingredients), [composition, ingredients]);
  if (products.length === 0) return null;
  return (
    <div className="rounded-lg border border-border/30 bg-muted/5 overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-muted/10 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-foreground/60 uppercase tracking-wider">Estimated Major Products</span>
          <span className="px-1.5 py-0 text-[11px] font-semibold border rounded bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400">estimated</span>
        </div>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />}
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2">
          <p className="text-[11px] text-muted-foreground/40 leading-snug">
            Elemental-balance estimate — not CEA output. Actual equilibrium product mix depends on O/F ratio, pressure, and temperature.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {products.map(p => (
              <span
                key={p.formula}
                title={p.note}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-mono border rounded bg-sky-500/8 border-sky-500/25 text-sky-700 dark:text-sky-400"
              >
                {p.formula}
                {p.note && <span className="text-[10px] font-sans text-muted-foreground/50">({p.note})</span>}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SupportedIngredientsPanel() {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [selectedRoles, setSelectedRoles] = useState<Set<string>>(new Set());
  const [selectedFamilies, setSelectedFamilies] = useState<Set<string>>(new Set());
  const [allComponents, setAllComponents] = useState<PropellantIngredient[]>(_allDbComponentsCache ?? []);
  const [loading, setLoading] = useState(false);
  const [dbComponentTotal, setDbComponentTotal] = useState<number | null>(
    _allDbComponentsCache ? _allDbComponentsCache.length : null
  );
  const [dbReactionCount, setDbReactionCount] = useState<number | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState({ name: "", short: "", formula: "", role: "oxidiser", density: "", mw: "", cea_alias: "" });
  const [addSaving, setAddSaving] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [familyDropdownOpen, setFamilyDropdownOpen] = useState(false);
  const [reactantMap, setReactantMap] = useState<Map<string, ReactantDbEntry>>(new Map());
  const [reactantDbResults, setReactantDbResults] = useState<ReactantDbEntry[]>([]);
  const [reactantDbLoading, setReactantDbLoading] = useState(false);

  // Eager lightweight fetches for the header badge counts
  useEffect(() => {
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    fetch(`${base}/api/ballistics/components?limit=1`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.total != null) setDbComponentTotal(d.total); })
      .catch(() => {});
    fetch(`${base}/api/ballistics/reactions/stats`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.total != null) setDbReactionCount(d.total); })
      .catch(() => {});
  }, []);

  // Lazy full-list fetch — only fires when the panel is opened
  useEffect(() => {
    if (!open) return;
    if (_allDbComponentsCache !== null) {
      setAllComponents(_allDbComponentsCache);
      return;
    }
    setLoading(true);
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    fetch(`${base}/api/ballistics/components?limit=2000`)
      .then(r => r.ok ? r.json() : null)
      .then((data: { items?: unknown[]; total?: number } | null) => {
        if (!data?.items) return;
        const converted = data.items.map(i => dbItemToIngredient(i as Record<string, unknown>));
        _allDbComponentsCache = converted;
        setAllComponents(converted);
        if (data.total != null) setDbComponentTotal(data.total);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open]);

  // Load reactant DB (CAS / Hf / OB% / sources) lazily when panel first opens
  useEffect(() => {
    if (!open) return;
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    _loadReactantDb(base).then(map => setReactantMap(map)).catch(() => {});
  }, [open]);

  // Server-side reactant class filter — fires when search text or category filter changes.
  // Translates component-library category labels to YAML class keys and calls
  // /database/reactants?query=...&class=... for precise backend filtering.
  useEffect(() => {
    if (!open) return;
    const q = searchQuery.trim();
    const cats = [...selectedCategories];
    if (!q && cats.length === 0) {
      setReactantDbResults([]);
      return;
    }
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setReactantDbLoading(true);
      const params = new URLSearchParams({ limit: "50" });
      if (q) params.set("query", q);
      // When exactly one category chip is active, pass its class to the endpoint
      if (cats.length === 1) {
        const cls = CATEGORY_TO_CLASS[cats[0]];
        if (cls) params.set("class", cls);
      }
      fetch(`${base}/api/ballistics/database/reactants?${params}`, { signal: controller.signal })
        .then(r => r.ok ? r.json() : null)
        .then((d: { items?: ReactantDbEntry[] } | null) => {
          if (d?.items) setReactantDbResults(d.items);
        })
        .catch(() => {})
        .finally(() => setReactantDbLoading(false));
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, searchQuery, selectedCategories]);

  const displayList = allComponents.length > 0 ? allComponents : PROPELLANT_INGREDIENTS;

  const componentLabel = dbComponentTotal != null
    ? `${dbComponentTotal.toLocaleString()} components`
    : `${PROPELLANT_INGREDIENTS.length} components`;
  const reactionLabel = dbReactionCount != null
    ? `${dbReactionCount.toLocaleString()} reactions`
    : null;

  // ── Derive ordered available facet values from the loaded dataset ────────────

  const availableCategories = useMemo(() => {
    const catSet = new Set(displayList.map(i => i.category));
    return [
      ...CATEGORY_ORDER.filter(c => catSet.has(c)),
      ...[...catSet].filter(c => !CATEGORY_ORDER.includes(c)).sort(),
    ];
  }, [displayList]);

  const availableRoles = useMemo(() => {
    const roleSet = new Set<string>();
    for (const ing of displayList) {
      // Prefer explicit rolePrimary from DB; fall back to category→role mapping
      const r = ing.rolePrimary ?? categoryToRole(ing.category);
      if (r) roleSet.add(r);
    }
    // Return in ROLES order, appending any unknowns alphabetically
    return [
      ...ROLES.filter(r => roleSet.has(r)),
      ...[...roleSet].filter(r => !ROLES.includes(r)).sort(),
    ];
  }, [displayList]);

  const availableFamilies = useMemo(() => {
    const famSet = new Set<string>();
    for (const ing of displayList) {
      if (ing.family) famSet.add(ing.family);
    }
    return [...famSet].sort();
  }, [displayList]);

  // ── Combined facet filter ─────────────────────────────────────────────────────
  // AND across facets (category ∩ role ∩ family), OR within each facet.
  const filteredByCategory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availableCategories
      .filter(cat => selectedCategories.size === 0 || selectedCategories.has(cat))
      .map(cat => {
        const items = displayList.filter(ing => {
          if (ing.category !== cat) return false;
          // Role facet
          if (selectedRoles.size > 0) {
            const r = ing.rolePrimary ?? categoryToRole(ing.category);
            if (!selectedRoles.has(r)) return false;
          }
          // Family facet
          if (selectedFamilies.size > 0) {
            if (!ing.family || !selectedFamilies.has(ing.family)) return false;
          }
          // Text search
          if (!q) return true;
          return (
            ing.name.toLowerCase().includes(q) ||
            ing.roleHint.toLowerCase().includes(q) ||
            ing.aliases.some(a => a.toLowerCase().includes(q)) ||
            (ing.formula ?? "").toLowerCase().includes(q)
          );
        });
        return { cat, items };
      })
      .filter(g => g.items.length > 0);
  }, [searchQuery, displayList, availableCategories, selectedCategories, selectedRoles, selectedFamilies]);

  const totalActiveFilters = selectedCategories.size + selectedRoles.size + selectedFamilies.size;

  function toggleCategoryFilter(cat: string) {
    setSelectedCategories(prev => { const n = new Set(prev); n.has(cat) ? n.delete(cat) : n.add(cat); return n; });
  }
  function toggleRoleFilter(role: string) {
    setSelectedRoles(prev => { const n = new Set(prev); n.has(role) ? n.delete(role) : n.add(role); return n; });
  }
  function toggleFamilyFilter(fam: string) {
    setSelectedFamilies(prev => { const n = new Set(prev); n.has(fam) ? n.delete(fam) : n.add(fam); return n; });
  }
  function clearAllFilters() {
    setSelectedCategories(new Set());
    setSelectedRoles(new Set());
    setSelectedFamilies(new Set());
  }

  function toggleCategory(cat: string) {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat); else next.add(cat);
      return next;
    });
  }

  const chipAliases = (ing: PropellantIngredient) =>
    ing.aliases
      .filter(a => a.length <= 8 && /^[A-Z0-9₀-₉₃₂·\-_]+$/i.test(a) && normIngredient(a) !== normIngredient(ing.name))
      .slice(0, 3);

  async function handleAddCustom() {
    if (!addForm.name.trim()) { setAddError("Name is required"); return; }
    setAddSaving(true); setAddError(null);
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    try {
      const resp = await fetch(`${base}/api/ballistics/components/custom`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name_common: addForm.name.trim(),
          name_short: addForm.short.trim() || null,
          formula: addForm.formula.trim() || null,
          role_primary: addForm.role,
          category: ROLE_LABELS[addForm.role] ? (addForm.role.charAt(0).toUpperCase() + addForm.role.slice(1).replace(/_/g, " ")) : addForm.role,
          density_g_cm3: addForm.density ? parseFloat(addForm.density) : null,
          molecular_weight: addForm.mw ? parseFloat(addForm.mw) : null,
          cea_species_name: addForm.cea_alias.trim() || null,
          aliases: addForm.short.trim() ? [addForm.short.trim()] : [],
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        setAddError((err as Record<string, string>).detail || "Failed to save — check the name is unique");
        return;
      }
      _allDbComponentsCache = null;
      _dbIngredientCache = null;
      setLoading(true);
      const listResp = await fetch(`${base}/api/ballistics/components?limit=2000`);
      if (listResp.ok) {
        const data = await listResp.json() as { items?: unknown[]; total?: number };
        if (data?.items) {
          const converted = data.items.map(i => dbItemToIngredient(i as Record<string, unknown>));
          _allDbComponentsCache = converted;
          setAllComponents(converted);
          if (data.total != null) setDbComponentTotal(data.total);
        }
      }
      setAddForm({ name: "", short: "", formula: "", role: "oxidiser", density: "", mw: "", cea_alias: "" });
      setShowAddForm(false);
    } catch {
      setAddError("Network error — is the ballistics engine running?");
    } finally {
      setAddSaving(false);
      setLoading(false);
    }
  }

  async function handleDeleteCustom(id: number) {
    setDeletingId(id);
    const base = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    try {
      await fetch(`${base}/api/ballistics/components/custom/${id}`, { method: "DELETE" });
      const updated = allComponents.filter(c => !(c.is_custom && c.custom_id === id));
      _allDbComponentsCache = updated;
      _dbIngredientCache = null;
      setAllComponents(updated);
      setDbComponentTotal(prev => prev !== null ? prev - 1 : null);
    } catch { /* silently ignore */ }
    setDeletingId(null);
  }

  return (
    <div className="border border-border/50 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 bg-muted/10 hover:bg-muted/15 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <Library className="w-5 h-5 text-foreground/80" />
          <span className="text-xs font-bold uppercase tracking-wider text-foreground">Supported Ingredients</span>
          <span className="text-xs text-muted-foreground/40">
            {componentLabel}{reactionLabel ? ` · ${reactionLabel}` : ""} · CEA engine reference
          </span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground/50" /> : <ChevronDown className="w-4 h-4 text-muted-foreground/50" />}
      </button>

      {open && (
        <div className="border-t border-border/40 px-4 py-4 space-y-4">
          <p className="text-[13px] text-muted-foreground/60 leading-snug">
            All ingredients in the component database, grouped by functional category.
            Density and molecular weight values are sourced from CEA thermo card data and peer-reviewed literature.
          </p>

          {/* Search bar */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Filter by name, formula, abbreviation, or role…"
              className="w-full px-3 py-2 pl-8 bg-background border border-border/60 rounded-lg text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 placeholder:text-muted-foreground/40"
            />
            <Database className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/40 pointer-events-none" />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/40 hover:text-muted-foreground/80 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* ── Facet filter chips ────────────────────────────────────────── */}
          {availableCategories.length > 0 && (
            <div className="space-y-2 rounded-lg border border-border/30 bg-muted/4 px-3 py-2.5">

              {/* Category row */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40">Category</span>
                <div className="flex items-center gap-1 flex-wrap">
                  {availableCategories.map(cat => {
                    const isActive = selectedCategories.has(cat);
                    const colorBase = CATEGORY_COLORS[cat] ?? "bg-muted/10 border-border/30 text-foreground/60";
                    return (
                      <button
                        key={cat}
                        onClick={() => toggleCategoryFilter(cat)}
                        title={`Filter by category: ${cat}`}
                        className={isActive
                          ? cn("border px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer select-none transition-all", colorBase)
                          : "border border-border/30 bg-muted/5 px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer select-none text-muted-foreground/45 hover:text-muted-foreground/75 hover:border-border/55 hover:bg-muted/10 transition-all"
                        }
                      >{cat}</button>
                    );
                  })}
                </div>
              </div>

              {/* Role row */}
              {availableRoles.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40">Role</span>
                  <div className="flex items-center gap-1 flex-wrap">
                    {availableRoles.map(role => {
                      const isActive = selectedRoles.has(role);
                      return (
                        <button
                          key={role}
                          onClick={() => toggleRoleFilter(role)}
                          title={`Filter by role: ${ROLE_LABELS[role] ?? role}`}
                          className={isActive
                            ? "border border-primary/40 bg-primary/10 px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer select-none text-primary transition-all"
                            : "border border-border/30 bg-muted/5 px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer select-none text-muted-foreground/45 hover:text-muted-foreground/75 hover:border-border/55 hover:bg-muted/10 transition-all"
                          }
                        >{ROLE_LABELS[role] ?? role}</button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Family row — dropdown */}
              {availableFamilies.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40">Family</span>
                  <div className="relative">
                    <button
                      onClick={() => setFamilyDropdownOpen(p => !p)}
                      className="flex items-center gap-1.5 border border-border/40 bg-muted/10 hover:bg-muted/20 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer select-none text-muted-foreground/70 hover:text-muted-foreground transition-all"
                    >
                      <span>Family</span>
                      {selectedFamilies.size > 0 && (
                        <span className="bg-teal-500/20 text-teal-600 dark:text-teal-400 rounded px-1 text-[10px] font-bold">{selectedFamilies.size}</span>
                      )}
                      {familyDropdownOpen ? <ChevronUp className="w-3 h-3 opacity-60" /> : <ChevronDown className="w-3 h-3 opacity-60" />}
                    </button>
                    {familyDropdownOpen && (
                      <div className="absolute z-20 top-full left-0 mt-1 w-72 max-h-56 overflow-y-auto bg-background border border-border/40 rounded-md shadow-lg p-2">
                        <div className="flex items-center gap-1 flex-wrap">
                          {availableFamilies.map(fam => {
                            const isActive = selectedFamilies.has(fam);
                            return (
                              <button
                                key={fam}
                                onClick={() => toggleFamilyFilter(fam)}
                                title={`Filter by chemical family: ${fam}`}
                                className={isActive
                                  ? "border border-teal-500/40 bg-teal-500/10 px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer select-none text-teal-600 dark:text-teal-400 transition-all"
                                  : "border border-border/30 bg-muted/5 px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer select-none text-muted-foreground/45 hover:text-muted-foreground/75 hover:border-border/55 hover:bg-muted/10 transition-all"
                                }
                              >{fam}</button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Clear all */}
              {totalActiveFilters > 0 && (
                <button
                  onClick={clearAllFilters}
                  className="flex items-center gap-1 text-[11px] text-muted-foreground/50 hover:text-muted-foreground/80 transition-colors pt-0.5"
                >
                  <X className="w-3 h-3" />
                  Clear {totalActiveFilters} filter{totalActiveFilters !== 1 ? "s" : ""}
                </button>
              )}
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground/50">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-[13px]">Loading component database…</span>
            </div>
          )}

          {!loading && filteredByCategory.length === 0 && reactantDbResults.length === 0 && !reactantDbLoading && (
            <p className="text-[13px] text-muted-foreground/50 italic text-center py-4">No ingredients match your search.</p>
          )}

          {/* ── Reactant Database server-side results ──────────────────────── */}
          {(reactantDbResults.length > 0 || reactantDbLoading) && (
            <div className="rounded-lg border border-border/40 overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2 bg-muted/8 border-b border-border/30">
                <Database className="w-3.5 h-3.5 text-sky-500/70" />
                <span className="text-xs font-semibold text-foreground/70">Reactant Database</span>
                {reactantDbLoading
                  ? <Loader2 className="w-3 h-3 animate-spin text-muted-foreground/40 ml-auto" />
                  : <span className="text-xs text-muted-foreground/40 ml-auto">{reactantDbResults.length} entries</span>
                }
              </div>
              <div className="divide-y divide-border/20">
                {reactantDbResults.slice(0, 30).map(r => (
                  <div key={r.name} className="px-3 py-2 flex items-start justify-between gap-3 hover:bg-muted/5 transition-colors">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-foreground leading-snug">{r.name}</span>
                        {r.class && (
                          <span className="px-1.5 py-0 text-[10px] font-semibold border rounded bg-sky-500/8 border-sky-500/20 text-sky-600 dark:text-sky-400 leading-4">{r.class}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 flex-wrap">
                        {r.cas && (
                          <span className="text-[11px] font-mono text-muted-foreground/45" title="CAS Registry Number">CAS {r.cas}</span>
                        )}
                        {r.hf_kj_mol != null && (
                          <span className="text-[11px] text-muted-foreground/45">Hf {r.hf_kj_mol > 0 ? "+" : ""}{r.hf_kj_mol.toFixed(1)} kJ/mol</span>
                        )}
                        {r.oxygen_balance_pct != null && (
                          <span className="text-[11px] text-muted-foreground/45">OB% {r.oxygen_balance_pct > 0 ? "+" : ""}{r.oxygen_balance_pct.toFixed(1)}</span>
                        )}
                        {r.density_g_cm3 != null && (
                          <span className="text-[11px] text-muted-foreground/40">{r.density_g_cm3.toFixed(3)} g/cm³</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!loading && filteredByCategory.map(({ cat, items }) => {
            const colorCls = CATEGORY_COLORS[cat] ?? "bg-muted/10 border-border/30 text-foreground/60";
            const isExpanded = expandedCategories.has(cat) || searchQuery.trim().length > 0;
            return (
              <div key={cat} className="rounded-lg border border-border/40 overflow-hidden">
                <button
                  onClick={() => toggleCategory(cat)}
                  className="w-full flex items-center justify-between px-3 py-2 bg-muted/8 hover:bg-muted/15 transition-colors text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className={cn("text-xs font-semibold px-2 py-0.5 rounded border", colorCls)}>{cat}</span>
                    <span className="text-xs text-muted-foreground/50">{items.length} ingredient{items.length !== 1 ? "s" : ""}</span>
                  </div>
                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />}
                </button>

                {isExpanded && (
                  <div className="divide-y divide-border/20">
                    {items.map(ing => {
                      const chips = chipAliases(ing);
                      const rxn = reactantMap.get(_normKey(ing.name));
                      const cas     = ing.cas     ?? rxn?.cas     ?? null;
                      const hfKj    = ing.hf_kj_mol ?? rxn?.hf_kj_mol ?? null;
                      const obPct   = ing.ob_pct  ?? rxn?.oxygen_balance_pct ?? null;
                      const sources = ing.sources  ?? rxn?.sources ?? [];
                      return (
                        <div key={ing.name} className="px-3 py-2.5 flex items-start justify-between gap-3 hover:bg-muted/5 transition-colors">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-semibold text-foreground leading-snug">{ing.name}</span>
                              {ing.is_custom && (
                                <span className="px-1.5 py-0 text-[12px] font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 rounded uppercase tracking-wide leading-4">custom</span>
                              )}
                              {chips.map(a => (
                                <span key={a} className="px-1.5 py-0 text-xs bg-primary/8 border border-primary/20 text-primary/60 rounded font-mono leading-4">{a}</span>
                              ))}
                            </div>
                            <div className="flex items-center gap-3 flex-wrap">
                              <span className="text-xs text-muted-foreground/60">{ing.roleHint}</span>
                              {ing.formula && (
                                <span className="text-xs font-mono text-foreground/50">{ing.formula}</span>
                              )}
                              {cas && (
                                <span className="text-[11px] font-mono text-muted-foreground/45" title="CAS Registry Number">CAS {cas}</span>
                              )}
                              {obPct != null && (
                                <span
                                  className={cn("text-[11px] font-mono", obPct >= 0 ? "text-sky-600 dark:text-sky-400" : "text-amber-600 dark:text-amber-400")}
                                  title="Oxygen balance (%)"
                                >
                                  OB {obPct >= 0 ? "+" : ""}{obPct.toFixed(1)}%
                                </span>
                              )}
                            </div>
                            {sources.length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap mt-0.5">
                                {sources.map(src => (
                                  <span key={src} className="text-[10px] px-1 py-0 border rounded bg-violet-500/8 border-violet-500/20 text-violet-600 dark:text-violet-400 font-mono">{src}</span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-3 shrink-0 text-right">
                            {ing.density != null && (
                              <div className="text-right">
                                <div className="text-xs font-mono text-foreground/70 font-semibold">{ing.density.toFixed(3)}</div>
                                <div className="text-[13px] text-muted-foreground/40 tracking-wide">g/cm³</div>
                              </div>
                            )}
                            {ing.mw != null && (
                              <div className="text-right">
                                <div className="text-xs font-mono text-foreground/70 font-semibold">{ing.mw.toFixed(1)}</div>
                                <div className="text-[13px] text-muted-foreground/40 tracking-wide">g/mol</div>
                              </div>
                            )}
                            {hfKj != null && (
                              <div className="text-right" title="Standard enthalpy of formation at 298 K">
                                <div className={cn("text-xs font-mono font-semibold", hfKj < 0 ? "text-sky-700 dark:text-sky-400" : "text-amber-600 dark:text-amber-400")}>{hfKj >= 0 ? "+" : ""}{hfKj.toFixed(1)}</div>
                                <div className="text-[11px] text-muted-foreground/40 tracking-wide">kJ/mol</div>
                              </div>
                            )}
                            {ing.is_custom && ing.custom_id != null && (
                              <button
                                onClick={() => handleDeleteCustom(ing.custom_id!)}
                                disabled={deletingId === ing.custom_id}
                                className="p-1 rounded text-muted-foreground/30 hover:text-red-500 hover:bg-red-500/8 transition-colors disabled:opacity-40"
                                title="Delete custom ingredient"
                              >
                                {deletingId === ing.custom_id
                                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  : <Trash2 className="w-3.5 h-3.5" />}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* ── Add Custom Ingredient ──────────────────────────────────────── */}
          <div className="border-t border-border/30 pt-3 mt-1">
            <button
              onClick={() => { setShowAddForm(v => !v); setAddError(null); }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border border-primary/30 bg-primary/6 text-primary hover:bg-primary/12 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddForm ? "Cancel" : "Add Custom Ingredient"}
            </button>

            {showAddForm && (
              <div className="mt-3 rounded-lg border border-primary/20 bg-primary/3 p-4 space-y-3">
                <p className="text-[13px] text-muted-foreground/60 leading-snug">
                  Add a proprietary or novel compound. A <strong>CEA species alias</strong> maps it to an existing thermo species in the engine for Isp calculations.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <label className="col-span-2 space-y-1">
                    <span className="text-[13px] font-bold text-foreground uppercase tracking-wide">Name <span className="text-red-500">*</span></span>
                    <input
                      type="text"
                      value={addForm.name}
                      onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))}
                      placeholder="e.g. Guanidinium azotetrazolate"
                      className="w-full px-2.5 py-1.5 bg-background border border-border/60 rounded text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[13px] font-bold text-foreground uppercase tracking-wide">Abbreviation</span>
                    <input
                      type="text"
                      value={addForm.short}
                      onChange={e => setAddForm(f => ({ ...f, short: e.target.value }))}
                      placeholder="e.g. GAT"
                      className="w-full px-2.5 py-1.5 bg-background border border-border/60 rounded text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[13px] font-bold text-foreground uppercase tracking-wide">Formula</span>
                    <input
                      type="text"
                      value={addForm.formula}
                      onChange={e => setAddForm(f => ({ ...f, formula: e.target.value }))}
                      placeholder="e.g. C2H6N10"
                      className="w-full px-2.5 py-1.5 bg-background border border-border/60 rounded text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[13px] font-bold text-foreground uppercase tracking-wide">Role <span className="text-red-500">*</span></span>
                    <select
                      value={addForm.role}
                      onChange={e => setAddForm(f => ({ ...f, role: e.target.value }))}
                      className="w-full px-2.5 py-1.5 bg-background border border-border/60 rounded text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                    >
                      {ROLES.map(r => (
                        <option key={r} value={r}>{ROLE_LABELS[r] ?? r}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[13px] font-bold text-foreground uppercase tracking-wide">Density (g/cm³)</span>
                    <input
                      type="number"
                      value={addForm.density}
                      onChange={e => setAddForm(f => ({ ...f, density: e.target.value }))}
                      placeholder="e.g. 1.87"
                      min={0} step={0.001}
                      className="w-full px-2.5 py-1.5 bg-background border border-border/60 rounded text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[13px] font-bold text-foreground uppercase tracking-wide">MW (g/mol)</span>
                    <input
                      type="number"
                      value={addForm.mw}
                      onChange={e => setAddForm(f => ({ ...f, mw: e.target.value }))}
                      placeholder="e.g. 244.1"
                      min={0} step={0.1}
                      className="w-full px-2.5 py-1.5 bg-background border border-border/60 rounded text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </label>
                  <label className="col-span-2 space-y-1">
                    <span className="text-[13px] font-bold text-foreground uppercase tracking-wide">CEA Species Alias</span>
                    <input
                      type="text"
                      value={addForm.cea_alias}
                      onChange={e => setAddForm(f => ({ ...f, cea_alias: e.target.value }))}
                      placeholder="e.g. RDX — maps this compound to an existing CEA thermo species for Isp calculations"
                      className="w-full px-2.5 py-1.5 bg-background border border-border/60 rounded text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </label>
                </div>
                {addError && (
                  <p className="text-xs text-red-500 dark:text-red-400">{addError}</p>
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={handleAddCustom}
                    disabled={addSaving || !addForm.name.trim()}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {addSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    {addSaving ? "Saving…" : "Save Ingredient"}
                  </button>
                  <button
                    onClick={() => { setShowAddForm(false); setAddError(null); }}
                    className="px-3 py-1.5 text-xs font-semibold rounded border border-border/60 bg-background text-muted-foreground hover:text-foreground hover:border-border transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main page ───────────────────────────────────────────────────────────────────

const OF_SWEEP_RANGES: Record<string, [number, number]> = {
  composite:     [1.5, 5.0],
  rdx_based:     [0.5, 3.0],
  hmx_based:     [0.5, 3.0],
  adn_based:     [0.3, 2.5],
  green_monoprop: [0.3, 2.5],
  double_base:   [1.0, 4.0],
};
const OF_SWEEP_DEFAULT: [number, number] = [1.0, 4.0];

const PROPELLANT_CLASS_OPTIONS = [
  { value: "composite",     label: "Composite (AP/HTPB)" },
  { value: "double_base",   label: "Double-Base (NC/NG)" },
  { value: "rdx_based",     label: "RDX-Based" },
  { value: "hmx_based",     label: "HMX-Based" },
  { value: "adn_based",     label: "ADN-Based" },
  { value: "green_monoprop", label: "Green Monoprop (TAGN/BNCP)" },
];

type DesignerMode = "simple" | "advanced" | "expert";

const BLEND_COVERAGE_LS_KEY = "jwl_blendCoverageOpen";

function BlendCoverageDetails({ ingredientCoverage }: { ingredientCoverage: JWLIngredientCoverage[] }) {
  const hasUserSource = ingredientCoverage.some(
    ing => !ing.is_detonating && ing.source === "user"
  );

  const [open, setOpen] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(BLEND_COVERAGE_LS_KEY);
      if (stored !== null) return stored === "true";
    } catch { /* ignore */ }
    return hasUserSource;
  });

  const handleToggle = (e: React.SyntheticEvent<HTMLDetailsElement>) => {
    const newOpen = e.currentTarget.open;
    setOpen(newOpen);
    try {
      localStorage.setItem(BLEND_COVERAGE_LS_KEY, String(newOpen));
    } catch { /* ignore */ }
  };

  return (
    <details open={open} onToggle={handleToggle} className="space-y-1 group/blendsrc">
      <summary className="cursor-pointer list-none flex items-center gap-1 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground/50 hover:text-foreground/60 transition-colors select-none">
        <span className="inline-block transition-transform group-open/blendsrc:rotate-90">›</span>
        Blend Coverage
      </summary>
      <div className="mt-1 flex flex-col gap-0.5">
        {ingredientCoverage.map((ing) => {
          const isInert = ing.is_detonating === false;
          const isUser  = !isInert && ing.source === "user";
          const isDb    = !isInert && (ing.source === "database" || (ing.has_jwl && !isUser));

          // Compute per-param deviations when the user supplied their own
          // values AND a DB reference exists for the same compound.
          const JWL_PARAM_KEYS = ["A", "B", "R1", "R2", "omega", "E0", "rho0"] as const;
          const DEVIATION_THRESHOLD = 0.20; // 20 % relative
          type DeviationEntry = { param: string; userVal: number; dbVal: number; pct: number };
          const deviations: DeviationEntry[] = [];
          if (isUser && ing.user_jwl && ing.db_jwl) {
            for (const p of JWL_PARAM_KEYS) {
              const uv = ing.user_jwl[p];
              const dv = ing.db_jwl[p];
              if (uv !== undefined && dv !== undefined && Math.abs(dv) > 1e-12) {
                const pct = (uv - dv) / Math.abs(dv);
                if (Math.abs(pct) > DEVIATION_THRESHOLD) {
                  deviations.push({ param: p, userVal: uv, dbVal: dv, pct });
                }
              }
            }
          }

          return (
            <div
              key={ing.name}
              className={cn(
                "flex items-center justify-between gap-2 px-2 py-1 rounded border text-[12px]",
                isInert
                  ? "bg-muted/5 border-border/15 opacity-50"
                  : isUser
                  ? "bg-amber-500/8 border-amber-500/20"
                  : isDb
                  ? "bg-emerald-500/5 border-emerald-500/15"
                  : "bg-red-500/5 border-red-500/15",
              )}
            >
              <div className="flex items-start gap-1.5 min-w-0">
                <span className="flex-shrink-0 mt-0.5">
                  {isInert
                    ? <span className="w-2.5 h-2.5 flex items-center justify-center text-muted-foreground/40 text-[11px] font-bold">—</span>
                    : isUser
                    ? <AlertTriangle className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                    : isDb
                    ? <Check className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                    : <X className="w-2.5 h-2.5 text-red-500 dark:text-red-400" />}
                </span>
                <div className="min-w-0 flex flex-col">
                  <span className={cn(
                    "truncate font-mono",
                    isInert
                      ? "text-muted-foreground/40"
                      : isUser
                      ? "text-amber-800 dark:text-amber-300"
                      : isDb
                      ? "text-foreground/70"
                      : "text-red-700 dark:text-red-400",
                  )}>
                    {ing.name}
                  </span>
                  {ing.role && (
                    <span className="text-[11px] text-muted-foreground/40 leading-tight -mt-px">
                      {_humaniseRole(ing.role)}
                    </span>
                  )}
                  {deviations.length > 0 && (
                    <span
                      title={deviations
                        .map(d =>
                          `${d.param}: user=${d.userVal.toPrecision(4)}, DB=${d.dbVal.toPrecision(4)} (${d.pct > 0 ? "+" : ""}${(d.pct * 100).toFixed(0)}%)`
                        )
                        .join("\n")}
                      className="mt-0.5 w-fit text-[10px] font-bold uppercase tracking-wide cursor-help px-1 py-px rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30"
                    >
                      Δ {deviations.length}&nbsp;param{deviations.length > 1 ? "s" : ""}&nbsp;&gt;20%
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <span className={cn("font-mono", isInert ? "text-muted-foreground/30" : "text-muted-foreground/50")}>
                  {(ing.mass_fraction * 100).toFixed(1)} wt%
                </span>
                <span
                  title={
                    isInert
                      ? "Non-detonating ingredient — not applicable to JWL EOS"
                      : isUser
                      ? "Parameters from user-supplied override — not independently validated"
                      : isDb
                      ? "Parameters from built-in JWL database"
                      : "No JWL data — excluded from blend EOS"
                  }
                  className={cn(
                    "px-1.5 rounded border text-[11px] font-bold uppercase cursor-help",
                    isInert
                      ? "bg-muted/10 text-muted-foreground/40 border-border/20"
                      : isUser
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                      : isDb
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                      : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
                  )}
                >
                  {isInert ? "N/A" : isUser ? "User" : isDb ? "DB" : "Missing"}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </details>
  );
}

const LS_RECENT_KEY = "mj_recent_formulations";
function addToRecent(name: string) {
  try {
    const prev: string[] = JSON.parse(localStorage.getItem(LS_RECENT_KEY) ?? "[]");
    const updated = [name, ...prev.filter(r => r !== name)].slice(0, 5);
    localStorage.setItem(LS_RECENT_KEY, JSON.stringify(updated));
  } catch {}
}

function formatRelativeTime(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.round(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** Compare two form snapshots and return a short human-readable label for what changed. */
function deriveChangeLabel(prev: Record<string, unknown>, next: Record<string, unknown>): string {
  const s = JSON.stringify;
  if (s(prev.compositionRows) !== s(next.compositionRows)) return "composition";
  if (prev.platform !== next.platform) return "platform";
  if (prev.objective !== next.objective || prev.customObjective !== next.customObjective) return "objective";
  if (prev.constraints !== next.constraints) return "constraints";
  if (prev.notes !== next.notes) return "notes";
  if (prev.chamberPressureMpa !== next.chamberPressureMpa) return "chamber pressure";
  if (prev.nozzleExpansionRatio !== next.nozzleExpansionRatio) return "expansion ratio";
  if (prev.altitudeKm !== next.altitudeKm) return "altitude";
  if (prev.propellantClass !== next.propellantClass) return "propellant class";
  if (prev.ofMin !== next.ofMin || prev.ofMax !== next.ofMax) return "O/F range";
  if (s(prev.grainGeom) !== s(next.grainGeom)) return "grain geometry";
  if (prev.motorPropMassKg !== next.motorPropMassKg) return "propellant mass";
  if (s(prev.gunParams) !== s(next.gunParams)) return "gun parameters";
  if (s(prev.customJwlEntries) !== s(next.customJwlEntries)) return "JWL entries";
  if (prev.designerMode !== next.designerMode) return "designer mode";
  return "edit";
}

const PENDING_INGREDIENT_KEY = "detonex:pending_ingredient:v1";

// ── Calculation Notes panel (EXPLO5-style EOS echo) ───────────────────────────
function CalcNotesPanel({ eosNotes }: { eosNotes: EosNotes | null | undefined }) {
  const [open, setOpen] = React.useState(false);
  if (!eosNotes) return null;

  const en = eosNotes;
  const fmtE = (v: number) =>
    v.toExponential().replace(/e([+-]?)0*(\d+)$/, "E$1$2").toUpperCase();

  const rows: [string, string][] = [
    ["Equation of state", en.equation_of_state],
    [
      "Constant set",
      `${en.constant_set}: Alpha=${en.alpha}, Beta=${en.beta}, Kappa=${en.kappa}, Theta=${en.theta}`,
    ],
    [
      "Covolumes set",
      `${en.covolume_set} — temperature corrections for ${en.temperature_corrections.map(s => s.replace("H2O", "H₂O").replace("NH3", "NH₃")).join(", ")} covolumes`,
    ],
    [
      "Activity model",
      `${en.activity_model} — ${en.activity_model_desc} (Default)`,
    ],
    ["Products concentration threshold", `${fmtE(en.conc_threshold)} mol`],
    ["Sum of negligible products", `${fmtE(en.negligible_sum)} mol`],
    ["Correction parameter for condensed products", `${fmtE(en.condensed_correction)}`],
    ["Products convergence tolerance", `${fmtE(en.conv_tolerance)} mol`],
  ];

  return (
    <div className="border border-border/30 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-3 py-2 bg-muted/8 hover:bg-muted/15 transition-colors text-left"
        aria-expanded={open}
      >
        <span className="text-xs font-semibold uppercase tracking-wider text-foreground/70">
          Calculation Notes
        </span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/50 flex-shrink-0" />
        )}
      </button>
      {open && (
        <div className="px-3 py-2 bg-muted/4">
          <table className="w-full text-[11px] font-mono border-collapse">
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label} className="border-b border-border/20 last:border-0">
                  <td className="py-1 pr-4 text-muted-foreground/60 whitespace-nowrap font-sans font-medium w-auto">
                    {label}
                  </td>
                  <td className="py-1 text-foreground/80 break-all">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function BallisticsPage() {
  const [, navigate] = useLocation();
  const { registerRun, registerExportPdf, registerSave, registerLoad, registerPrint, registerUndo, registerRedo, setCanUndo, setCanRedo, setUndoLabel, setRedoLabel, setCurrentFormulationName, setStatusMessage, isDirty, setIsDirty, topOffset, bottomOffset, setLastAutoSavedAt } = useShell();
  const [designerMode, setDesignerMode] = useState<DesignerMode>("advanced");
  const [platform, setPlatform] = useState<Platform | "">("");
  const [objective, setObjective] = useState("");
  const [customObjective, setCustomObjective] = useState("");
  const [constraints, setConstraints] = useState("");
  const [notes, setNotes] = useState("");
  const [compositionRows, setCompositionRows] = useState<CompositionRow[]>([
    { component: "", role: "oxidiser", mass_fraction: "" },
  ]);
  // Shared last-used class filter across all IngredientCombobox instances on this page
  const [lastPickerCategory, setLastPickerCategory] = useState<string | null>(null);
  const allIngredientsMerged = useMergedIngredients();

  // ── Pending ingredient from database browser ─────────────────────────────
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(PENDING_INGREDIENT_KEY);
      if (!raw) return;
      sessionStorage.removeItem(PENDING_INGREDIENT_KEY);
      const { name } = JSON.parse(raw) as { name: string };
      if (!name) return;
      setCompositionRows(prev => {
        const emptyIdx = prev.findIndex(r => r.component.trim() === "");
        if (emptyIdx !== -1) {
          return prev.map((r, i) => i === emptyIdx ? { ...r, component: name } : r);
        }
        return [...prev, { component: name, role: "oxidiser", mass_fraction: "0.10" }];
      });
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [useExistingComp, setUseExistingComp] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [chamberPressureMpa, setChamberPressureMpa] = useState<string>("7.0");
  const [nozzleExpansionRatio, setNozzleExpansionRatio] = useState<string>("10.0");
  const [altitudeKm, setAltitudeKm] = useState<string>("0");
  const [propellantClass, setPropellantClass] = useState<string>("composite");
  const [jwlCoverageThreshold, setJwlCoverageThreshold] = useState<string>(
    () => { try { return window.localStorage.getItem("jwl_coverageThreshold") ?? "75"; } catch { return "75"; } }
  );
  const [ofMin, setOfMin] = useState<string>("1.5");
  const [ofMax, setOfMax] = useState<string>("5.0");
  const [ofDirty, setOfDirty] = useState(false);
  const [physicsProfileMsg, setPhysicsProfileMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const importPhysicsRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BallisticResult | null>(null);
  const [physics, setPhysics] = useState<PhysicsData | undefined>(undefined);
  const [autoExportPdfOpen, setAutoExportPdfOpen] = useState(false);
  const [physicsPerFormulation, setPhysicsPerFormulation] = useState<(NormalisedPhysicsResult | null)[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [showOptimizer, setShowOptimizer] = useState(false);
  const [grainGeom, setGrainGeom] = useState<GrainGeometryState>(loadGrainGeometryFromStorage);
  const [motorPropMassKg, setMotorPropMassKg] = useState<string>(loadMotorPropMassFromStorage);
  const [gunParams, setGunParams] = useState<GunParamsState>(DEFAULT_GUN_PARAMS);
  const [designStage, setDesignStage] = useState<string | null>(null);

  // Recovery draft — check once on mount whether we have an unsaved draft newer than any named save
  const [recoveryDraft, setRecoveryDraft] = useState<RecoveryDraft | null>(() => {
    const draft = getRecoveryDraft();
    if (!draft) return null;
    const allSaved = getSaved();
    if (allSaved.length === 0) return draft;
    const latestSavedAt = allSaved.reduce(
      (best, s) => (s.savedAt > best ? s.savedAt : best),
      ""
    );
    return draft.savedAt > latestSavedAt ? draft : null;
  });

  // Shared-report state — decoded from ?report= URL param on first load
  const [sharedReport, setSharedReport] = useState<{
    formulation: Formulation;
    idx: number;
    platform?: string;
    physics?: PhysicsData;
    docReference?: string;
  } | null>(() => {
    try {
      const param = new URLSearchParams(window.location.search).get("report");
      if (!param) return null;
      return JSON.parse(decodeURIComponent(escape(atob(param))));
    } catch { return null; }
  });

  // Persist JWL coverage threshold to localStorage
  useEffect(() => {
    try { window.localStorage.setItem("jwl_coverageThreshold", jwlCoverageThreshold); } catch { /* ignore */ }
  }, [jwlCoverageThreshold]);

  // Persist grain geometry + propellant mass to localStorage so they survive page reloads
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(GRAIN_GEOMETRY_LS_KEY, JSON.stringify(grainGeom));
    } catch {
      // ignore quota / private-mode errors
    }
  }, [grainGeom]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(MOTOR_PROP_MASS_LS_KEY, JSON.stringify(motorPropMassKg));
    } catch {
      // ignore quota / private-mode errors
    }
  }, [motorPropMassKg]);

  const handleExportPhysicsSettings = useCallback(() => {
    const profile = {
      version: 1,
      chamberPressureMpa,
      nozzleExpansionRatio,
      altitudeKm,
      propellantClass,
      ofMin,
      ofMax,
      jwlCoverageThreshold,
    };
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "physics-settings.json";
    a.click();
    URL.revokeObjectURL(url);
    setPhysicsProfileMsg({ kind: "ok", text: "Settings exported." });
    setTimeout(() => setPhysicsProfileMsg(null), 3000);
  }, [chamberPressureMpa, nozzleExpansionRatio, altitudeKm, propellantClass, ofMin, ofMax, jwlCoverageThreshold]);

  const handleImportPhysicsSettings = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const raw = JSON.parse(ev.target?.result as string);
        if (!raw || typeof raw !== "object") throw new Error("Invalid file format.");
        const errors: string[] = [];
        const validClasses = PROPELLANT_CLASS_OPTIONS.map(o => o.value);

        const pc = raw.chamberPressureMpa !== undefined ? parseFloat(raw.chamberPressureMpa) : null;
        if (pc !== null) {
          if (isNaN(pc) || pc < 0.1 || pc > 500) errors.push("Chamber Pressure must be 0.1–500 MPa.");
        }
        const er = raw.nozzleExpansionRatio !== undefined ? parseFloat(raw.nozzleExpansionRatio) : null;
        if (er !== null) {
          if (isNaN(er) || er < 1 || er > 100) errors.push("Nozzle Expansion Ratio must be 1–100.");
        }
        const alt = raw.altitudeKm !== undefined ? parseFloat(raw.altitudeKm) : null;
        if (alt !== null) {
          if (isNaN(alt) || alt < 0 || alt > 80) errors.push("Altitude must be 0–80 km.");
        }
        if (raw.propellantClass !== undefined && !validClasses.includes(raw.propellantClass)) {
          errors.push(`Propellant class "${raw.propellantClass}" is not recognised.`);
        }
        const oMin = raw.ofMin !== undefined ? parseFloat(raw.ofMin) : null;
        const oMax = raw.ofMax !== undefined ? parseFloat(raw.ofMax) : null;
        if (oMin !== null && (isNaN(oMin) || oMin < 0.1 || oMin > 20)) errors.push("O/F Min must be 0.1–20.");
        if (oMax !== null && (isNaN(oMax) || oMax < 0.1 || oMax > 20)) errors.push("O/F Max must be 0.1–20.");
        if (oMin !== null && oMax !== null && !isNaN(oMin) && !isNaN(oMax) && oMin >= oMax) {
          errors.push("O/F Min must be less than O/F Max.");
        }
        const cov = raw.jwlCoverageThreshold !== undefined ? parseFloat(raw.jwlCoverageThreshold) : null;
        if (cov !== null) {
          if (isNaN(cov) || cov < 50 || cov > 95) errors.push("JWL Coverage Threshold must be 50–95%.");
        }

        if (errors.length > 0) {
          setPhysicsProfileMsg({ kind: "error", text: errors.join(" ") });
          return;
        }

        if (pc !== null) setChamberPressureMpa(String(pc));
        if (er !== null) setNozzleExpansionRatio(String(er));
        if (alt !== null) setAltitudeKm(String(alt));
        if (raw.propellantClass !== undefined) setPropellantClass(raw.propellantClass);
        if (oMin !== null) { setOfMin(String(oMin)); setOfDirty(true); }
        if (oMax !== null) { setOfMax(String(oMax)); setOfDirty(true); }
        if (cov !== null) setJwlCoverageThreshold(String(cov));

        setPhysicsProfileMsg({ kind: "ok", text: "Settings imported successfully." });
        setTimeout(() => setPhysicsProfileMsg(null), 3000);
      } catch {
        setPhysicsProfileMsg({ kind: "error", text: "Could not parse file — make sure it is a valid physics-settings JSON." });
      }
    };
    reader.readAsText(file);
  }, []);

  const geoMassKg = useMemo(() => {
    const od   = parseFloat(grainGeom.outer_diameter_mm) || 50;
    const port = grainGeom.geometry_type === "end_burning"
      ? 0
      : (parseFloat(grainGeom.port_diameter_mm) || 25);
    const l    = parseFloat(grainGeom.segment_length_mm) || 200;
    const n    = parseInt(grainGeom.n_segments, 10) || 4;
    const density = physics?.top_metrics?.["density_g_cm3"] ?? 1.70;
    const od_cm   = od   / 10;
    const port_cm = port / 10;
    const l_cm    = l    / 10;
    const annulus = (Math.PI / 4) * (od_cm ** 2 - port_cm ** 2);
    return Math.max((density * annulus * l_cm * n) / 1000, 1e-6);
  }, [grainGeom, physics?.top_metrics?.["density_g_cm3"]]);
  const [grainPreviewProfile, setGrainPreviewProfile] = useState<GrainProfile | null>(null);
  const [grainPreviewLoading, setGrainPreviewLoading] = useState(false);
  const [grainPreviewError, setGrainPreviewError] = useState<string | null>(null);
  const grainPreviewDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const grainPreviewCacheRef = useRef<Map<string, GrainProfile>>(new Map());
  const [libRefreshKey, setLibRefreshKey] = useState<number | undefined>(undefined);
  const [calibrationPrefill, setCalibrationPrefill] = useState<CalibrationPrefill | null>(null);
  const [customJwlEntries, setCustomJwlEntries] = useState<CustomJwlEntry[]>(loadCustomJwlFromStorage);
  const [customJwlApiErrors, setCustomJwlApiErrors] = useState<Record<string, Record<string, string>>>({});
  // Persist custom JWL entries across page reloads (declared after state to avoid TDZ)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(CUSTOM_JWL_LS_KEY, JSON.stringify(customJwlEntries));
    } catch {
      // ignore quota / private-mode errors
    }
  }, [customJwlEntries]);
  const [showCustomJwl, setShowCustomJwl] = useState(false);
  const importJwlFileRef = useRef<HTMLInputElement>(null);
  const calibratePanelRef = useRef<HTMLDivElement>(null);
  const compositionSectionRef = useRef<HTMLDivElement>(null);

  const handleExportCustomJwl = useCallback(() => {
    const json = JSON.stringify(customJwlEntries, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "custom_jwl_entries.json";
    a.click();
    URL.revokeObjectURL(url);
  }, [customJwlEntries]);

  const handleImportCustomJwl = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (!Array.isArray(parsed)) throw new Error("Expected a JSON array at the top level");
        const valid = parsed.filter((item): item is CustomJwlEntry =>
          item !== null &&
          typeof item === "object" &&
          _CUSTOM_JWL_STRING_KEYS.every(k => typeof item[k] === "string")
        );
        if (valid.length === 0) throw new Error("No valid JWL entries found in the file");

        const skipped = parsed.length - valid.length;

        if (customJwlEntries.length > 0 && window.confirm(
          `You have ${customJwlEntries.length} existing entr${customJwlEntries.length === 1 ? "y" : "ies"}.\n\n` +
          `Click OK to merge — imported entries overwrite matching compound names and new ones are appended.\n` +
          `Click Cancel to replace all existing entries.`
        )) {
          // Merge mode: overwrite by compound name (case-insensitive), append new
          let updated = 0, added = 0;
          for (const entry of valid) {
            if (customJwlEntries.some(e => e.compound.toLowerCase() === entry.compound.toLowerCase())) updated++;
            else added++;
          }
          setCustomJwlEntries(prev => {
            const result = [...prev];
            for (const entry of valid) {
              const idx = result.findIndex(e => e.compound.toLowerCase() === entry.compound.toLowerCase());
              if (idx >= 0) result[idx] = entry;
              else result.push(entry);
            }
            return result;
          });
          const parts: string[] = [];
          if (updated > 0) parts.push(`${updated} updated`);
          if (added > 0) parts.push(`${added} added`);
          toast.success(`Merged ${valid.length} entr${valid.length === 1 ? "y" : "ies"} (${parts.join(", ")})`);
        } else {
          // Replace mode (also used when there are no existing entries)
          setCustomJwlEntries(valid);
          toast.success(`Imported ${valid.length} custom JWL entr${valid.length === 1 ? "y" : "ies"}`);
        }

        if (skipped > 0) {
          toast.error(`${skipped} entr${skipped === 1 ? "y" : "ies"} skipped — missing required fields`);
        }
        setShowCustomJwl(true);
      } catch (err) {
        toast.error(`Import failed: ${err instanceof Error ? err.message : "invalid file"}`);
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  }, [customJwlEntries]);

  useEffect(() => {
    return () => {
      if (grainPreviewDebounceRef.current) clearTimeout(grainPreviewDebounceRef.current);
    };
  }, []);

  useEffect(() => {
    const [autoMin, autoMax] = OF_SWEEP_RANGES[propellantClass] ?? OF_SWEEP_DEFAULT;
    setOfMin(String(autoMin));
    setOfMax(String(autoMax));
    setOfDirty(false);
  }, [propellantClass]);

  const fetchGrainPreview = useCallback(async (geom: GrainGeometryState) => {
    const body = {
      geometry_type: geom.geometry_type,
      outer_diameter_mm: parseFloat(geom.outer_diameter_mm) || 50,
      port_diameter_mm: parseFloat(geom.port_diameter_mm) || 25,
      segment_length_mm: parseFloat(geom.segment_length_mm) || 200,
      n_segments: parseInt(geom.n_segments, 10) || 4,
      n_fins: parseInt(geom.n_fins, 10) || 6,
      n_star_points: parseInt(geom.n_star_points, 10) || 5,
      star_half_angle_deg: parseFloat(geom.star_half_angle_deg) || 30,
    };
    const cacheKey = JSON.stringify(body);
    const cached = grainPreviewCacheRef.current.get(cacheKey);
    if (cached) {
      setGrainPreviewProfile(cached);
      setGrainPreviewError(null);
      return;
    }
    setGrainPreviewLoading(true);
    setGrainPreviewError(null);
    try {
      const res = await fetch("/api/ballistics/grain-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as any).detail ?? (err as any).message ?? `HTTP ${res.status}`);
      }
      const data: GrainProfile = await res.json();
      grainPreviewCacheRef.current.set(cacheKey, data);
      setGrainPreviewProfile(data);
    } catch (err: any) {
      setGrainPreviewError(err?.message ?? "Preview failed");
      setGrainPreviewProfile(null);
    } finally {
      setGrainPreviewLoading(false);
    }
  }, []);

  const handlePreviewBurnProfile = useCallback(() => {
    if (grainPreviewDebounceRef.current) clearTimeout(grainPreviewDebounceRef.current);
    grainPreviewDebounceRef.current = setTimeout(() => {
      fetchGrainPreview(grainGeom);
    }, 300);
  }, [grainGeom, fetchGrainPreview]);

  const handleApplyOptimalOf = useCallback((optimalOf: number) => {
    const oxFrac = optimalOf / (1 + optimalOf);
    const nonOxFrac = 1 - oxFrac;

    setCompositionRows(prev => {
      const oxidisers = prev.filter(r => r.role === "oxidiser");
      const nonOxidisers = prev.filter(r => r.role !== "oxidiser");

      // If there are no oxidiser rows, prepend one with the target fraction
      if (oxidisers.length === 0) {
        const newOxRow: CompositionRow = { component: "", role: "oxidiser", mass_fraction: (oxFrac * 100).toFixed(1) };
        const nonOxTotal = nonOxidisers.reduce((s, r) => s + (r.mass_fraction ? parseFloat(r.mass_fraction) / 100 : 0), 0);
        const scaledNonOx = prev.map(row => {
          const currentFrac = row.mass_fraction ? parseFloat(row.mass_fraction) / 100 : 0;
          const scaled = nonOxTotal > 0 ? (currentFrac / nonOxTotal) * nonOxFrac : nonOxFrac / Math.max(prev.length, 1);
          return { ...row, mass_fraction: (scaled * 100).toFixed(1) };
        });
        return [newOxRow, ...scaledNonOx];
      }

      const oxTotal = oxidisers.reduce((s, r) => s + (r.mass_fraction ? parseFloat(r.mass_fraction) / 100 : 0), 0);
      const nonOxTotal = nonOxidisers.reduce((s, r) => s + (r.mass_fraction ? parseFloat(r.mass_fraction) / 100 : 0), 0);

      return prev.map(row => {
        if (row.role === "oxidiser") {
          const currentFrac = row.mass_fraction ? parseFloat(row.mass_fraction) / 100 : 0;
          const scaled = oxTotal > 0 ? (currentFrac / oxTotal) * oxFrac : oxFrac / Math.max(oxidisers.length, 1);
          return { ...row, mass_fraction: (scaled * 100).toFixed(1) };
        } else {
          const currentFrac = row.mass_fraction ? parseFloat(row.mass_fraction) / 100 : 0;
          const scaled = nonOxTotal > 0 ? (currentFrac / nonOxTotal) * nonOxFrac : nonOxFrac / Math.max(nonOxidisers.length, 1);
          return { ...row, mass_fraction: (scaled * 100).toFixed(1) };
        }
      });
    });

    setUseExistingComp(true);
    setShowResults(false);
    toast.success("Optimal O/F ratio applied", {
      description: `Oxidiser fraction updated to ${(oxFrac * 100).toFixed(1)}% for O/F = ${optimalOf.toFixed(2)}`,
      duration: 5000,
    });
    setTimeout(() => {
      compositionSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }, []);

  const handleCalibrationSaved = useCallback((name: string, a: number, n: number) => {
    setLibRefreshKey(k => (k ?? 0) + 1);
    toast.success(`Calibration saved`, {
      description: `${name} — r = ${a.toFixed(4)}·P^${n.toFixed(4)}`,
      duration: 3000,
    });
  }, []);

  const handleEditCalibration = useCallback(async (entry: RegressionLawEntry) => {
    let dataPoints: { pressure_mpa: number; burn_rate_mm_s: number }[] | undefined;
    try {
      const res = await fetch(`/api/ballistics/regression-laws/${entry.id}/data-points`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.data_points) && data.data_points.length > 0) {
          dataPoints = data.data_points;
        }
      }
    } catch (err) {
      console.warn(`[CalibrateBurnRatePanel] Could not fetch data points for law ${entry.id}:`, err);
    }
    setCalibrationPrefill({
      name: entry.name,
      propellant_class: entry.propellant_class,
      reference: entry.reference ?? "",
      data_points: dataPoints,
      existingR2: entry.r2 ?? null,
    });
    setTimeout(() => {
      calibratePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }, []);

  const isRocketPlatform = platform === "rocket" || platform === "missile";
  const isGunPlatform    = IB_PLATFORMS.has((platform ?? "").toLowerCase());

  const canSubmit = platform !== "" && objective !== "" && (objective !== "custom" || customObjective.trim() !== "");

  const totalFraction = compositionRows.reduce((s, r) => s + (r.mass_fraction ? parseFloat(r.mass_fraction) : 0), 0);
  const fractionOk = Math.abs(totalFraction - 100) < 1.5;

  function addRow() {
    setCompositionRows(rows => [...rows, { component: "", role: "oxidiser", mass_fraction: "" }]);
  }

  function removeRow(i: number) {
    setCompositionRows(rows => rows.filter((_, j) => j !== i));
  }

  function updateRow(i: number, field: keyof CompositionRow, value: string) {
    setCompositionRows(rows => rows.map((r, j) => j === i ? { ...r, [field]: value } : r));
  }

  function handleUseComposition(rows: CompositionRow[]) {
    setCompositionRows(rows);
    setUseExistingComp(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDesign() {
    if (!canSubmit) return;
    setLoading(true);
    setDesignStage(null);
    setError(null);
    setResult(null);
    setPhysics(undefined);
    setPhysicsPerFormulation([]);
    setShowResults(false);
    setCustomJwlApiErrors({});
    try {
      const parsedPc = parseFloat(chamberPressureMpa);
      const parsedEps = parseFloat(nozzleExpansionRatio);
      const isRocketPlatformLocal = platform === "rocket" || platform === "missile";
      const isGunPlatformLocal    = IB_PLATFORMS.has((platform ?? "").toLowerCase());
      const body: Record<string, unknown> = {
        platform,
        objective: objective === "custom" ? customObjective.trim() : objective,
        constraints: constraints.trim() || undefined,
        notes: notes.trim() || undefined,
        chamber_pressure_mpa: !isNaN(parsedPc) && parsedPc > 0 ? parsedPc : 7.0,
        nozzle_expansion_ratio: !isNaN(parsedEps) && parsedEps > 0 ? parsedEps : 10.0,
        altitude_km: (() => { const v = parseFloat(altitudeKm); return !isNaN(v) && v >= 0 ? Math.min(80, v) : 0; })(),
        storage_temp_c: 25,
        ...(ofDirty ? (() => {
          const min = parseFloat(ofMin);
          const max = parseFloat(ofMax);
          const result: Record<string, number> = {};
          if (!isNaN(min) && min > 0) result.of_min = min;
          if (!isNaN(max) && max > 0) result.of_max = max;
          return result;
        })() : {}),
        ...(isRocketPlatformLocal ? {
          motor_params: {
            propellant_mass_kg: parseFloat(motorPropMassKg) || 1.0,
            grain_geometry: {
              geometry_type: grainGeom.geometry_type,
              outer_diameter_mm: parseFloat(grainGeom.outer_diameter_mm) || 50,
              port_diameter_mm: parseFloat(grainGeom.port_diameter_mm) || 25,
              segment_length_mm: parseFloat(grainGeom.segment_length_mm) || 200,
              n_segments: parseInt(grainGeom.n_segments) || 4,
              n_fins: parseInt(grainGeom.n_fins) || 6,
              n_star_points: parseInt(grainGeom.n_star_points) || 5,
              star_half_angle_deg: parseFloat(grainGeom.star_half_angle_deg) || 30,
            },
          },
        } : {}),
        ...(isGunPlatformLocal ? {
          gun_params: {
            bore_diameter_mm:   parseFloat(gunParams.bore_diameter_mm)   || 9.0,
            barrel_length_mm:   parseFloat(gunParams.barrel_length_mm)   || 450.0,
            projectile_mass_g:  parseFloat(gunParams.projectile_mass_g)  || 8.0,
          },
        } : {}),
      };
      const customJwlDict = customJwlEntries
        .filter(e => e.compound.trim() && parseFloat(e.A) && parseFloat(e.B) && parseFloat(e.R1) && parseFloat(e.R2))
        .reduce((acc, e) => {
          acc[e.compound.trim()] = {
            A: parseFloat(e.A) || 0, B: parseFloat(e.B) || 0,
            R1: parseFloat(e.R1) || 0, R2: parseFloat(e.R2) || 0,
            omega: parseFloat(e.omega) || 0, E0: parseFloat(e.E0) || 0,
            rho0: parseFloat(e.rho0) || 0,
          };
          return acc;
        }, {} as Record<string, Record<string, number>>);
      if (Object.keys(customJwlDict).length > 0) {
        body.custom_jwl = customJwlDict;
      }
      if (useExistingComp) {
        const validRows = compositionRows.filter(r => r.component.trim());
        if (validRows.length > 0) {
          body.existingComposition = validRows.map(r => ({
            component: r.component.trim(),
            role: r.role,
            mass_fraction: r.mass_fraction ? parseFloat(r.mass_fraction) / 100 : null,
          }));
        }
      }
      // ── SSE stream — server emits ": ping" every 4 s to prevent proxy timeout ──
      const response = await fetch("/api/reactions/ballistics/design", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok || !response.body) {
        const errText = await response.text().catch(() => "{}");
        let errData: any = {};
        try { errData = JSON.parse(errText); } catch {}
        throw new Error((errData.message as string) ?? `HTTP ${response.status}`);
      }
      const sseReader = response.body.getReader();
      const sseDec = new TextDecoder();
      let sseBuf = "";
      let sseResult: NormalisedDesignResponse | null = null;
      outer: while (true) {
        const { done, value } = await sseReader.read();
        if (done) break;
        sseBuf += sseDec.decode(value, { stream: true });
        const lines = sseBuf.split("\n");
        sseBuf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6);
          if (raw === "[DONE]") break outer;
          let ev: any;
          try { ev = JSON.parse(raw); } catch { continue; }
          if (ev.type === "progress") {
            const stageLabels: Record<string, string> = {
              physics:    "Analysing physics…",
              ai:         "Generating candidates…",
              evaluating: "Evaluating formulations…",
            };
            setDesignStage(stageLabels[ev.stage as string] ?? null);
            continue;
          }
          if (ev.type === "error") {
            if (ev.error === "CustomJwlValidationError" && Array.isArray(ev.detail)) {
              const apiErrors: Record<string, Record<string, string>> = {};
              for (const v of ev.detail as Array<{ compound: string; field: string; message: string }>) {
                if (!apiErrors[v.compound]) apiErrors[v.compound] = {};
                apiErrors[v.compound][v.field] = v.message;
              }
              setCustomJwlApiErrors(apiErrors);
              setShowCustomJwl(true);
              throw new Error("Check your custom JWL inputs below");
            }
            throw new Error(ev.message ?? "Design request failed");
          }
          if (ev.type === "result") sseResult = ev as NormalisedDesignResponse;
        }
      }
      if (!sseResult) throw new Error("No result received from server");
      const data = sseResult;
      const designResult = applyStoredLabels(data.result as BallisticResult);
      setResult(designResult);
      setPhysics(data.physics ?? undefined);
      setPhysicsPerFormulation(data.physics_per_formulation ?? []);
      setShowResults(true);
      // Persist to recent formulations list
      addToRecent(`${platform || "formulation"} · ${(objective === "custom" ? customObjective : objective).replace(/_/g, " ").slice(0, 40)} — ${new Date().toLocaleDateString()}`);
    } catch (e: any) {
      setError(e.message ?? "Request failed");
    } finally {
      setLoading(false);
      setDesignStage(null);
    }
  }

  // ── Block browser unload when dirty ──────────────────────────────────────
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  // ── Wire shell Run/Export buttons → handleDesign / downloadFormulationPDF ──
  const handleDesignRef = useRef(handleDesign);
  useEffect(() => { handleDesignRef.current = handleDesign; });
  useEffect(() => {
    registerRun(() => handleDesignRef.current());
    return () => registerRun(null);
  }, [registerRun]);

  const resultRef = useRef(result);
  const physicsRef = useRef(physics);
  const platformRef = useRef(platform);
  useEffect(() => { resultRef.current = result; physicsRef.current = physics; platformRef.current = platform; });
  useEffect(() => {
    registerExportPdf(() => {
      const r = resultRef.current;
      if (!r || !r.formulations?.length) {
        toast.info("Run a design first to generate a report");
        return;
      }
      setAutoExportPdfOpen(true);
    });
    return () => registerExportPdf(null);
  }, [registerExportPdf]);

  useEffect(() => {
    registerPrint(() => window.print());
    return () => registerPrint(null);
  }, [registerPrint]);

  // ── Wire shell Save / Load buttons ────────────────────────────────────────
  // A single "form snapshot" ref so the registered callbacks always read
  // the latest state without stale closure issues.
  const formSnapshotRef = useRef<Omit<FormulationSnapshot, "version" | "id" | "name" | "savedAt">>({
    designerMode,
    platform,
    objective,
    customObjective,
    constraints,
    notes,
    compositionRows,
    useExistingComp,
    showAdvanced,
    chamberPressureMpa,
    nozzleExpansionRatio,
    altitudeKm,
    propellantClass,
    ofMin,
    ofMax,
    grainGeom,
    motorPropMassKg,
    gunParams,
    customJwlEntries,
  });
  useEffect(() => {
    formSnapshotRef.current = {
      designerMode,
      platform,
      objective,
      customObjective,
      constraints,
      notes,
      compositionRows,
      useExistingComp,
      showAdvanced,
      chamberPressureMpa,
      nozzleExpansionRatio,
      altitudeKm,
      propellantClass,
      ofMin,
      ofMax,
      grainGeom,
      motorPropMassKg,
      gunParams,
      customJwlEntries,
    };
  });

  // ── Undo / Redo history stack ──────────────────────────────────────────────
  // Stores snapshots of all formulation fields (same shape as formSnapshotRef).
  // Uses refs so history navigation never causes extra re-renders.
  type FormSnapshot = Omit<FormulationSnapshot, "version" | "id" | "name" | "savedAt">;
  const formHistoryRef = useRef<FormSnapshot[]>([]);
  const historyLabelsRef = useRef<(string | null)[]>([null]);
  const historyIndexRef = useRef<number>(-1);
  const isApplyingHistoryRef = useRef(false);

  // Seed history with the initial snapshot once on mount.
  useEffect(() => {
    formHistoryRef.current = [{ ...formSnapshotRef.current }];
    historyLabelsRef.current = [null];
    historyIndexRef.current = 0;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Dirty-state tracking ───────────────────────────────────────────────────
  // Watches every formulation field. Skips the initial mount render so simply
  // opening the page doesn't immediately mark it dirty.
  // On load, React fires child effects before parent effects, so this runs
  // before AppShell's currentFormulationName effect that resets isDirty — the
  // net result after load is isDirty=false (correct).
  // Also pushes a snapshot to the history stack on each real change, so Undo
  // and Redo can step back through formulation edits.
  const _dirtySkipFirst = useRef(true);
  useEffect(() => {
    if (isApplyingHistoryRef.current) {
      // This render was triggered by an undo/redo restore — skip history push.
      isApplyingHistoryRef.current = false;
      return;
    }
    if (_dirtySkipFirst.current) { _dirtySkipFirst.current = false; return; }
    setIsDirty(true);
    // Trim forward branch and append the new snapshot (capped at 50 entries).
    const snap: FormSnapshot = { ...formSnapshotRef.current };
    const prevSnap = formHistoryRef.current[historyIndexRef.current];
    const label = prevSnap
      ? deriveChangeLabel(prevSnap as Record<string, unknown>, snap as Record<string, unknown>)
      : "edit";
    const trimmed = formHistoryRef.current.slice(0, historyIndexRef.current + 1);
    const trimmedLabels = historyLabelsRef.current.slice(0, historyIndexRef.current + 1);
    const next = [...trimmed, snap].slice(-50);
    const nextLabels = [...trimmedLabels, label].slice(-50);
    formHistoryRef.current = next;
    historyLabelsRef.current = nextLabels;
    historyIndexRef.current = next.length - 1;
    setCanUndo(next.length > 1);
    setCanRedo(false);
    setUndoLabel(label);
    setRedoLabel(null);
  }, [
    designerMode, platform, objective, customObjective, constraints, notes,
    compositionRows, useExistingComp, showAdvanced, chamberPressureMpa,
    nozzleExpansionRatio, altitudeKm, propellantClass, ofMin, ofMax,
    grainGeom, motorPropMassKg, gunParams, customJwlEntries,
  ]);

  useEffect(() => {
    registerSave((name: string) => {
      const now = new Date().toISOString();
      const snapshot: FormulationSnapshot = {
        version: 1,
        id: now,
        name,
        savedAt: now,
        ...formSnapshotRef.current,
      };
      saveFormulation(snapshot);
      setCurrentFormulationName(name);
      // Reset undo history — save creates a clean baseline (canUndo = false)
      formHistoryRef.current = [{ ...formSnapshotRef.current }];
      historyLabelsRef.current = [null];
      historyIndexRef.current = 0;
      setCanUndo(false);
      setCanRedo(false);
      setUndoLabel(null);
      setRedoLabel(null);
      toast.success(`Saved "${name}"`);
    });
    return () => registerSave(null);
  }, [registerSave, setCurrentFormulationName]);

  // Shared apply-snapshot logic — used by both File > Open and recovery draft restore
  const applySnapshot = useCallback((snap: FormulationSnapshot) => {
    if (snap.designerMode) setDesignerMode(snap.designerMode as DesignerMode);
    setPlatform((snap.platform ?? "") as Platform | "");
    setObjective(snap.objective ?? "");
    setCustomObjective(snap.customObjective ?? "");
    setConstraints(snap.constraints ?? "");
    setNotes(snap.notes ?? "");
    if (Array.isArray(snap.compositionRows)) setCompositionRows(snap.compositionRows as never);
    setUseExistingComp(snap.useExistingComp ?? false);
    if (snap.showAdvanced !== undefined) setShowAdvanced(snap.showAdvanced);
    if (snap.chamberPressureMpa) setChamberPressureMpa(snap.chamberPressureMpa);
    if (snap.nozzleExpansionRatio) setNozzleExpansionRatio(snap.nozzleExpansionRatio);
    if (snap.altitudeKm) setAltitudeKm(snap.altitudeKm);
    if (snap.propellantClass) setPropellantClass(snap.propellantClass);
    if (snap.ofMin) { setOfMin(snap.ofMin); setOfDirty(true); }
    if (snap.ofMax) { setOfMax(snap.ofMax); setOfDirty(true); }
    if (snap.grainGeom) setGrainGeom(snap.grainGeom as never);
    if (snap.motorPropMassKg) setMotorPropMassKg(snap.motorPropMassKg);
    if (snap.gunParams) setGunParams(snap.gunParams as GunParamsState);
    if (Array.isArray(snap.customJwlEntries)) setCustomJwlEntries(snap.customJwlEntries as never);
    setResult(null);
    setError(null);
    setShowResults(false);
    setShowOptimizer(false);
  }, []);

  useEffect(() => {
    registerLoad((snap: FormulationSnapshot) => {
      // Suppress the dirty-state effect's history push while applying the snapshot
      isApplyingHistoryRef.current = true;
      applySnapshot(snap);
      // Seed history with the loaded snapshot so Undo can't reach pre-load state
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { version: _v, id: _i, name: _n, savedAt: _s, ...snapFields } = snap;
      formHistoryRef.current = [snapFields as FormSnapshot];
      historyLabelsRef.current = [null];
      historyIndexRef.current = 0;
      setCanUndo(false);
      setCanRedo(false);
      setUndoLabel(null);
      setRedoLabel(null);
      setCurrentFormulationName(snap.name);
      toast.success(`Loaded "${snap.name}"`);
    });
    return () => registerLoad(null);
  }, [registerLoad, applySnapshot, setCurrentFormulationName]);

  // ── Undo / Redo registration ───────────────────────────────────────────────
  // Stable refs so the handler functions never need to be re-registered.
  const handleUndoRef = useRef<() => void>(() => {});
  const handleRedoRef = useRef<() => void>(() => {});

  // Keep the refs current on every render.
  useEffect(() => {
    handleUndoRef.current = () => {
      const idx = historyIndexRef.current;
      if (idx <= 0) return;
      const newIdx = idx - 1;
      isApplyingHistoryRef.current = true;
      historyIndexRef.current = newIdx;
      const snap = formHistoryRef.current[newIdx];
      applySnapshot({ version: 1, id: "", name: "", savedAt: "", ...snap });
      setCanUndo(newIdx > 0);
      setCanRedo(true);
      setUndoLabel(newIdx > 0 ? (historyLabelsRef.current[newIdx] ?? null) : null);
      setRedoLabel(historyLabelsRef.current[idx] ?? null);
    };
  });

  useEffect(() => {
    handleRedoRef.current = () => {
      const idx = historyIndexRef.current;
      const last = formHistoryRef.current.length - 1;
      if (idx >= last) return;
      const newIdx = idx + 1;
      isApplyingHistoryRef.current = true;
      historyIndexRef.current = newIdx;
      const snap = formHistoryRef.current[newIdx];
      applySnapshot({ version: 1, id: "", name: "", savedAt: "", ...snap });
      setCanUndo(true);
      setCanRedo(newIdx < last);
      setUndoLabel(historyLabelsRef.current[newIdx] ?? null);
      setRedoLabel(newIdx < last ? (historyLabelsRef.current[newIdx + 1] ?? null) : null);
    };
  });

  useEffect(() => {
    registerUndo(() => handleUndoRef.current());
    return () => registerUndo(null);
  }, [registerUndo]);

  useEffect(() => {
    registerRedo(() => handleRedoRef.current());
    return () => registerRedo(null);
  }, [registerRedo]);

  // ── First-input auto-save flash ────────────────────────────────────────────
  // Fires an immediate "Auto-saved" flash the very first time the user edits
  // any ballistics field (tracked via isDirty), so they get save confirmation
  // without waiting up to 60 s. Pre-set to true when isDirty is already true
  // at mount (e.g. a draft was restored) so we don't flash spuriously.
  const hasFirstSavedRef = useRef(isDirty);
  const firstSaveFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clear the revert timer only on unmount.
  useEffect(() => {
    return () => {
      if (firstSaveFlashTimerRef.current !== null) clearTimeout(firstSaveFlashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (hasFirstSavedRef.current) return;
    if (!isDirty) return;
    hasFirstSavedRef.current = true;
    saveRecoveryDraft({ savedAt: new Date().toISOString(), ...formSnapshotRef.current });
    setLastAutoSavedAt(new Date());
    setStatusMessage("Auto-saved");
    firstSaveFlashTimerRef.current = setTimeout(() => {
      const m = formSnapshotRef.current.designerMode as string | undefined;
      const label = m === "simple" ? "Simple Mode" : m === "expert" ? "Expert Mode" : "Advanced Mode";
      setStatusMessage(`Ballistics Designer — ${label}`);
      firstSaveFlashTimerRef.current = null;
    }, 3000);
  }, [isDirty, setStatusMessage, setLastAutoSavedAt]);

  // ── Auto-save recovery draft ───────────────────────────────────────────────
  // Writes every 60 s and also synchronously on tab close / browser crash.
  // The recovery slot is separate from named saves and never shown in File > Open.
  // Interval writes show a brief "Auto-saved" status message for 3 s before
  // reverting to the normal mode label. beforeunload writes are silent (tab closing).
  useEffect(() => {
    function writeDraft() {
      saveRecoveryDraft({ savedAt: new Date().toISOString(), ...formSnapshotRef.current });
    }
    let flashTimer: ReturnType<typeof setTimeout>;
    function writeDraftAndFlash() {
      writeDraft();
      setLastAutoSavedAt(new Date());
      setStatusMessage("Auto-saved");
      flashTimer = setTimeout(() => {
        const m = formSnapshotRef.current.designerMode as string | undefined;
        const label = m === "simple" ? "Simple Mode" : m === "expert" ? "Expert Mode" : "Advanced Mode";
        setStatusMessage(`Ballistics Designer — ${label}`);
      }, 3000);
    }
    const id = setInterval(writeDraftAndFlash, 60_000);
    window.addEventListener("beforeunload", writeDraft);
    return () => {
      clearInterval(id);
      clearTimeout(flashTimer);
      window.removeEventListener("beforeunload", writeDraft);
    };
  }, [setStatusMessage, setLastAutoSavedAt]);

  // ── Bind mode label to status bar ─────────────────────────────────────────
  useEffect(() => {
    const modeLabel = designerMode === "simple" ? "Simple Mode"
      : designerMode === "advanced" ? "Advanced Mode"
      : "Expert Mode";
    setStatusMessage(`Ballistics Designer — ${modeLabel}`);
  }, [designerMode, setStatusMessage]);

  return (
    <PickerCategoryContext.Provider value={{ lastCategory: lastPickerCategory, setLastCategory: setLastPickerCategory }}>
    <div className="ballistics-page h-screen overflow-y-auto bg-background text-foreground" style={{ paddingTop: topOffset, paddingBottom: bottomOffset }}>
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6 pb-12">

        {/* ── Recovery draft popup (Chrome-style) ──────────────────────────────── */}
        {recoveryDraft && (
          <div className="fixed top-[96px] right-4 z-50 w-72 bg-card border border-border/60 rounded-2xl shadow-2xl p-4 flex flex-col gap-3 print:hidden">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-foreground leading-snug">Restore session?</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  A draft from <strong className="font-medium text-foreground">{formatRelativeTime(recoveryDraft.savedAt)}</strong> is available.
                </p>
              </div>
              <button
                onClick={() => { clearRecoveryDraft(); setRecoveryDraft(null); setLastAutoSavedAt(null); }}
                className="shrink-0 mt-0.5 text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <button
              onClick={() => {
                isApplyingHistoryRef.current = true;
                applySnapshot({ ...recoveryDraft, version: 1, id: "", name: "" } as FormulationSnapshot);
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                const { savedAt: _sa, ...draftFields } = recoveryDraft;
                formHistoryRef.current = [draftFields as FormSnapshot];
                historyIndexRef.current = 0;
                setCanUndo(false);
                setCanRedo(false);
                clearRecoveryDraft();
                setRecoveryDraft(null);
                setLastAutoSavedAt(null);
                toast.success("Recovery draft restored");
              }}
              className="w-full py-2 rounded-full text-sm font-semibold bg-[hsl(225_70%_40%)] hover:bg-[hsl(225_70%_35%)] text-white transition-colors"
            >
              Restore
            </button>
          </div>
        )}

        {/* ── Designer mode toggle ─────────────────────────────────────────────── */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-foreground">Mode</span>
          <div className="flex items-center border border-border/50 rounded-lg overflow-hidden text-xs">
            {(["simple", "advanced", "expert"] as DesignerMode[]).map((m, i) => (
              <button
                key={m}
                onClick={() => setDesignerMode(m)}
                className={cn(
                  "px-3 py-1.5 capitalize transition-colors font-semibold",
                  i > 0 && "border-l border-border/50",
                  designerMode === m
                    ? "bg-primary/10 text-primary border-primary/30"
                    : "text-foreground/80 hover:bg-muted/15 hover:text-foreground"
                )}
              >
                {m}
              </button>
            ))}
          </div>
          <span className="text-xs text-muted-foreground/40">
            {designerMode === "simple"   && "Platform + objective only — physics inputs hidden"}
            {designerMode === "advanced" && "Full physics settings — calibration tools hidden"}
            {designerMode === "expert"   && "All panels enabled — calibration, library, optimiser"}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div>
              <label className="text-sm font-bold text-foreground/90 uppercase tracking-wider">Platform</label>
              <p className="text-xs text-muted-foreground/75 mt-0.5">Select the delivery / deployment system</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PLATFORMS.map(p => {
                const Icon = p.icon;
                const selected = platform === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => setPlatform(p.id)}
                    className={cn(
                      "flex items-start gap-2.5 px-3 py-2.5 rounded-lg border text-left transition-all",
                      selected
                        ? "border-primary/50 bg-primary/8 text-primary"
                        : "border-border/60 bg-card hover:border-border hover:bg-muted/10 text-foreground"
                    )}
                  >
                    <Icon className={cn(p.id === "missile" ? "w-10 h-10" : "w-7 h-7", "flex-shrink-0", selected ? p.color : cn(p.color, "opacity-70"))} />
                    <div>
                      <p className="text-sm font-semibold leading-snug">{p.label}</p>
                      <p className={cn("text-xs leading-snug", selected ? "text-primary/70" : "text-muted-foreground/50")}>{p.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-sm font-bold text-foreground/90 uppercase tracking-wider">Design Objective</label>
              <p className="text-xs text-muted-foreground/75 mt-0.5">Primary performance goal</p>
            </div>
            <select
              value={objective}
              onChange={e => setObjective(e.target.value)}
              className="w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
            >
              <option value="">-- Select objective --</option>
              {OBJECTIVES.map(o => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
            {objective === "custom" && (
              <input
                value={customObjective}
                onChange={e => setCustomObjective(e.target.value)}
                placeholder="Describe your custom objective…"
                className="w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
              />
            )}

            <div>
              <label className="text-sm font-bold text-foreground/90 uppercase tracking-wider">Constraints</label>
              <p className="text-xs text-muted-foreground/75 mt-0.5">Regulatory, material availability, or process constraints</p>
              <textarea
                value={constraints}
                onChange={e => setConstraints(e.target.value)}
                rows={3}
                placeholder="e.g. No lead compounds; must use solvent-cast process; Isp ≥ 250 s; no Schedule 1 precursors…"
                className="mt-1 w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 resize-none placeholder:text-muted-foreground/40"
              />
            </div>

            <div>
              <label className="text-sm font-bold text-foreground/90 uppercase tracking-wider">Additional Notes</label>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                rows={2}
                placeholder="Application context, target specifications, environmental conditions…"
                className="mt-1 w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 resize-none placeholder:text-muted-foreground/40"
              />
            </div>
          </div>
        </div>

        <div ref={compositionSectionRef} className="border border-border/50 rounded-xl overflow-hidden">
          <button
            onClick={() => setUseExistingComp(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 bg-muted/10 hover:bg-muted/15 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-foreground/80" />
              <span className="text-sm font-semibold text-foreground">Existing Composition</span>
              <span className="text-xs text-muted-foreground/50 font-mono">(optional — enables physics computation)</span>
            </div>
            {useExistingComp ? <ChevronUp className="w-4 h-4 text-muted-foreground/50" /> : <ChevronDown className="w-4 h-4 text-muted-foreground/50" />}
          </button>
          {useExistingComp && (
            <div className="px-4 pb-4 pt-3 space-y-3 border-t border-border/40">
              <p className="text-[13px] text-muted-foreground/60">
                Enter an existing formulation.
              </p>
              <div className="border border-border/50 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-muted/20 border-b border-border/40">
                      <th className="text-left px-3 py-2 text-xs font-bold text-foreground uppercase tracking-wide">Component</th>
                      <th className="text-left px-2 py-2 text-xs font-bold text-foreground uppercase tracking-wide">Role</th>
                      <th className="text-left px-2 py-2 text-xs font-bold text-foreground uppercase tracking-wide">Mass %</th>
                      <th className="px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {compositionRows.map((row, i) => {
                      const rowIngredient = row.component.trim()
                        ? allIngredientsMerged.find(ing => ing.name.toLowerCase() === row.component.trim().toLowerCase())
                        : undefined;
                      return (
                      <tr key={i}>
                        <td className="px-2 py-1.5">
                          <div className="flex items-center gap-1">
                            <div className="flex flex-col">
                            <IngredientCombobox
                              value={row.component}
                              onChange={val => {
                                setCompositionRows(rows => rows.map((r, j) =>
                                  j === i ? { ...r, component: val, tradeNameUsed: undefined, tradeNameSupplier: undefined } : r
                                ));
                              }}
                              onPick={ing => {
                                const role = categoryToRole(ing.category);
                                setCompositionRows(rows => rows.map((r, j) =>
                                  j === i ? {
                                    ...r,
                                    component: ing.name,
                                    role,
                                    tradeNameUsed: ing.tradeNameOf ? ing.name : undefined,
                                    tradeNameSupplier: ing.tradeNameOf ? (ing.supplier ?? undefined) : undefined,
                                  } : r
                                ));
                              }}
                              placeholder="e.g. Ammonium perchlorate"
                            />
                            {rowIngredient && (rowIngredient.ob_pct !== undefined || rowIngredient.density !== undefined) && (
                              <span className="text-[10px] text-muted-foreground/60 font-mono leading-tight mt-0.5 pl-0.5">
                                {rowIngredient.ob_pct !== undefined && (
                                  <span>OB {rowIngredient.ob_pct > 0 ? "+" : ""}{rowIngredient.ob_pct.toFixed(1)}%</span>
                                )}
                                {rowIngredient.ob_pct !== undefined && rowIngredient.density !== undefined && (
                                  <span className="mx-1 opacity-40">·</span>
                                )}
                                {rowIngredient.density !== undefined && (
                                  <span>{rowIngredient.density.toFixed(2)} g/cm³</span>
                                )}
                              </span>
                            )}
                            </div>
                            {row.tradeNameUsed && row.tradeNameSupplier && (
                              <RadixTooltipProvider delayDuration={200}>
                                <RadixTooltip>
                                  <RadixTooltipTrigger asChild>
                                    <span className="inline-flex items-center shrink-0 cursor-default text-blue-500/70 hover:text-blue-500 transition-colors">
                                      <Info className="w-3 h-3" />
                                    </span>
                                  </RadixTooltipTrigger>
                                  <RadixTooltipContent side="top" className="max-w-xs text-center">
                                    Resolved as Ammonium perchlorate (AP) — {row.tradeNameSupplier} trade name
                                  </RadixTooltipContent>
                                </RadixTooltip>
                              </RadixTooltipProvider>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            value={row.role}
                            onChange={e => updateRow(i, "role", e.target.value)}
                            className="bg-transparent text-foreground focus:outline-none text-xs"
                          >
                            {ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r] ?? r}</option>)}
                          </select>
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={0.1}
                            value={row.mass_fraction}
                            onChange={e => updateRow(i, "mass_fraction", e.target.value)}
                            placeholder="0.0"
                            className="w-16 bg-transparent text-foreground focus:outline-none text-xs font-mono placeholder:text-muted-foreground/35"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          {compositionRows.length > 1 && (
                            <button onClick={() => removeRow(i)} className="text-muted-foreground/40 hover:text-red-500 transition-colors text-xs">✕</button>
                          )}
                        </td>
                      </tr>
                    );})}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={addRow} className="text-xs text-primary/70 hover:text-primary transition-colors font-medium">+ Add row</button>
                <span className={cn(
                  "text-xs font-mono px-2 py-0.5 rounded border",
                  fractionOk ? "text-emerald-600 border-emerald-500/30 bg-emerald-500/8" : "text-amber-600 border-amber-500/30 bg-amber-500/8"
                )}>
                  Σ = {totalFraction.toFixed(1)}%
                </span>
              </div>
            </div>
          )}
        </div>

        {/* ── Advanced Physics Settings ── */}
        {designerMode !== "simple" && (
        <div className="border border-border/50 rounded-xl overflow-hidden">
          <button
            onClick={() => setShowAdvanced(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 bg-muted/10 hover:bg-muted/15 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-foreground/80" />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">Advanced Physics Settings</span>
              <span className="text-xs text-muted-foreground/40">optional</span>
            </div>
            {showAdvanced ? <ChevronUp className="w-4 h-4 text-muted-foreground/50" /> : <ChevronDown className="w-4 h-4 text-muted-foreground/50" />}
          </button>
          {showAdvanced && (
            <div className="px-4 py-4 space-y-4 border-t border-border/40">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[13px] uppercase tracking-wider text-foreground font-bold">Chamber Pressure (<span className="normal-case">MPa</span>)</label>
                  <p className="text-xs text-muted-foreground/40">Reference pressure for burn-rate regression. Default: 7.0 MPa</p>
                  <input
                    type="number"
                    min="0.1"
                    max="500"
                    step="0.5"
                    value={chamberPressureMpa}
                    onChange={e => setChamberPressureMpa(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                    placeholder="7.0"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-bold uppercase tracking-wider text-foreground">
                    Pressure Range
                  </label>
                  <p className="text-xs text-muted-foreground/40">
                    Typical ranges: small arms 200–450 MPa · artillery 350–700 MPa · rockets 3.5–21 MPa · mortars 50–300 MPa
                  </p>
                  <div className="mt-1 px-3 py-2 bg-muted/20 rounded-lg text-[13px] text-muted-foreground/60 font-mono">
                    {parseFloat(chamberPressureMpa) > 0 && !isNaN(parseFloat(chamberPressureMpa))
                      ? `P_c = ${parseFloat(chamberPressureMpa).toFixed(1)} MPa`
                      : "Enter a value above"}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 mt-2">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-bold uppercase tracking-wider text-foreground">
                    Nozzle Expansion Ratio (ε)
                  </label>
                  <p className="text-xs text-muted-foreground/40">Ae/At — area ratio of nozzle exit to throat. Default: 10 (typical rocket motor). Range: 2–100</p>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={nozzleExpansionRatio}
                    onChange={e => setNozzleExpansionRatio(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                    placeholder="10"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-bold uppercase tracking-wider text-foreground">
                    Effect on Delivered Isp
                  </label>
                  <p className="text-xs text-muted-foreground/40">
                    Higher ε → smaller bell-nozzle half-angle → lower divergence loss → higher delivered Isp. Typical: ε = 8–40 for solid rockets.
                  </p>
                  <div className="mt-1 px-3 py-2 bg-muted/20 rounded-lg text-[13px] text-muted-foreground/60 font-mono">
                    {parseFloat(nozzleExpansionRatio) > 0 && !isNaN(parseFloat(nozzleExpansionRatio))
                      ? `ε = ${parseFloat(nozzleExpansionRatio).toFixed(1)}`
                      : "Enter a value above"}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 mt-2">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-bold uppercase tracking-wider text-foreground">
                    Altitude (km)
                  </label>
                  <p className="text-xs text-muted-foreground/40">
                    Altitude for ambient Isp comparison (rocket / missile only). 0 = sea level (ISA 101.3 kPa). Range: 0–80 km.
                  </p>
                  <input
                    type="number"
                    min="0"
                    max="80"
                    step="0.5"
                    value={altitudeKm}
                    onChange={e => setAltitudeKm(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-bold uppercase tracking-wider text-foreground">
                    Isp at Altitude
                  </label>
                  <p className="text-xs text-muted-foreground/40">
                    Ambient back-pressure reduces effective Isp at low altitude. Vacuum Isp is the theoretical maximum (no ambient pressure).
                  </p>
                  <div className="mt-1 px-3 py-2 bg-muted/20 rounded-lg text-[13px] text-muted-foreground/60 font-mono">
                    {(() => {
                      const v = parseFloat(altitudeKm);
                      if (!isNaN(v) && v >= 0) {
                        if (v === 0) return "Sea level (ISA)";
                        if (v >= 80) return "Vacuum (P_a ≈ 0)";
                        return `h = ${v.toFixed(1)} km above MSL`;
                      }
                      return "Enter altitude above";
                    })()}
                  </div>
                </div>
              </div>

              {/* ── Propellant Class + O/F Sweep Range ── */}
              <div className="grid grid-cols-2 gap-4 mt-2">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-bold uppercase tracking-wider text-foreground">
                    Propellant Class
                  </label>
                  <p className="text-xs text-muted-foreground/40">
                    Sets the default O/F sweep range for the CEA Isp curve. Can be overridden below.
                  </p>
                  <select
                    value={propellantClass}
                    onChange={e => setPropellantClass(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                  >
                    {PROPELLANT_CLASS_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-bold uppercase tracking-wider text-foreground">
                    O/F Sweep Range
                  </label>
                  <p className="text-xs text-muted-foreground/40">
                    Min / max oxidiser-to-fuel ratio for the Isp vs O/F curve. Pre-filled from propellant class — edit to override.
                  </p>
                  {(() => {
                    const minVal = parseFloat(ofMin);
                    const maxVal = parseFloat(ofMax);
                    const rangeInvalid = !isNaN(minVal) && !isNaN(maxVal) && minVal >= maxVal;
                    const inputCls = (invalid: boolean) => cn(
                      "w-full px-2.5 py-1.5 bg-background border rounded-lg text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:border-primary/50",
                      invalid
                        ? "border-red-500/60 focus:ring-red-500/30"
                        : "border-border/60 focus:ring-primary/30",
                    );
                    return (
                      <>
                        <div className="flex items-center gap-2">
                          <div className="flex-1">
                            <label className="text-xs font-medium text-muted-foreground/50 uppercase tracking-wide block mb-0.5">Min</label>
                            <input
                              type="number"
                              min="0.1"
                              max="20"
                              step="0.1"
                              value={ofMin}
                              onChange={e => { setOfMin(e.target.value); setOfDirty(true); }}
                              className={inputCls(rangeInvalid)}
                              placeholder="1.0"
                            />
                          </div>
                          <span className="text-muted-foreground/40 text-xs mt-4">–</span>
                          <div className="flex-1">
                            <label className="text-xs font-medium text-muted-foreground/50 uppercase tracking-wide block mb-0.5">Max</label>
                            <input
                              type="number"
                              min="0.1"
                              max="20"
                              step="0.1"
                              value={ofMax}
                              onChange={e => { setOfMax(e.target.value); setOfDirty(true); }}
                              className={inputCls(rangeInvalid)}
                              placeholder="5.0"
                            />
                          </div>
                        </div>
                        {rangeInvalid && (
                          <p className="text-xs text-red-600 dark:text-red-400 mt-1">Min must be less than Max.</p>
                        )}
                        {ofDirty && !rangeInvalid && (
                          <p className="text-xs text-primary/60 mt-1">Override active — class default ignored.</p>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* ── JWL Coverage Threshold ── */}
              <div className="grid grid-cols-2 gap-4 mt-2">
                <div className="space-y-1.5">
                  <label className="text-[13px] font-bold uppercase tracking-wider text-foreground">
                    JWL Coverage Threshold (%)
                  </label>
                  <p className="text-xs text-muted-foreground/40">
                    Minimum acceptable JWL coverage before a result is flagged as Low (red badge + warning banner). Default: 75%. Raise to 90% or higher for precision hydrocode workflows.
                  </p>
                  <input
                    type="number"
                    min="50"
                    max="95"
                    step="5"
                    value={jwlCoverageThreshold}
                    onChange={e => setJwlCoverageThreshold(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                    placeholder="75"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[13px] font-bold uppercase tracking-wider text-foreground">
                    Coverage Bands
                  </label>
                  <p className="text-xs text-muted-foreground/40">
                    How the three badge colours map to your chosen threshold. The Full band (≥95%) is always fixed.
                  </p>
                  <div className="mt-1 px-3 py-2 bg-muted/20 rounded-lg text-[13px] text-muted-foreground/60 font-mono space-y-0.5">
                    {(() => {
                      const t = Math.min(95, Math.max(50, parseFloat(jwlCoverageThreshold) || 75));
                      return (
                        <>
                          <div><span className="text-emerald-600 dark:text-emerald-400">■</span> Full  ≥ 95%</div>
                          <div><span className="text-amber-600 dark:text-amber-400">■</span> Partial  {t}–95%</div>
                          <div><span className="text-red-600 dark:text-red-400">■</span> Low  &lt; {t}%</div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* ── Export / Import profile ── */}
              <div className="border-t border-border/30 pt-4 mt-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-[13px] font-bold uppercase tracking-wider text-foreground">Settings Profile</p>
                    <p className="text-xs text-muted-foreground/40 mt-0.5">Export the current values as a JSON file or import a previously saved profile to restore all fields at once.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleExportPhysicsSettings}
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary/8 text-primary/70 hover:bg-primary/15 hover:text-primary border border-primary/20 transition-colors font-medium"
                      title="Export current physics settings to a JSON file"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export settings
                    </button>
                    <button
                      onClick={() => importPhysicsRef.current?.click()}
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-muted/20 text-muted-foreground/70 hover:bg-muted/40 hover:text-foreground border border-border/40 transition-colors font-medium"
                      title="Import a previously exported physics-settings JSON"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Import settings
                    </button>
                    <input
                      ref={importPhysicsRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={handleImportPhysicsSettings}
                    />
                  </div>
                </div>
                {physicsProfileMsg && (
                  <div className={cn(
                    "mt-2 flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border",
                    physicsProfileMsg.kind === "ok"
                      ? "bg-emerald-500/8 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                      : "bg-red-500/8 text-red-700 dark:text-red-400 border-red-500/20"
                  )}>
                    {physicsProfileMsg.kind === "ok"
                      ? <Check className="w-3.5 h-3.5 shrink-0" />
                      : <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                    {physicsProfileMsg.text}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        )}

        {/* ── Grain Geometry (rocket / missile only) ── */}
        {isRocketPlatform && (
          <div className="border border-border/50 rounded-xl overflow-hidden">
            <div className="w-full flex items-center justify-between px-4 py-3 bg-muted/10">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-foreground/80" />
                <span className="text-xs font-bold uppercase tracking-wider text-foreground">Grain Geometry</span>
                <span className="text-xs text-muted-foreground/40">burn-back model — rocket / missile</span>
              </div>
            </div>
            <div className="px-4 py-4 space-y-4 border-t border-border/40">
                <p className="text-[13px] text-muted-foreground/60">
                  Select a grain geometry and enter dimensions. The burn-back model computes Ab vs web fraction
                  and feeds the Ab(web) curve into the quasi-steady IB solver to shape the thrust-time profile.
                </p>

                {/* Geometry type radio with SVG schematics */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {([
                    { type: "bates" as GrainType, label: "BATES", desc: "Bore + ends, neutral" },
                    { type: "cylindrical_core" as GrainType, label: "Cylindrical Core", desc: "Bore only, progressive" },
                    { type: "finocyl" as GrainType, label: "Finocyl", desc: "Fins + cylinder" },
                    { type: "star" as GrainType, label: "Star", desc: "Wagon-wheel port" },
                    { type: "end_burning" as GrainType, label: "End-Burning", desc: "Cigarette type" },
                  ] as const).map(({ type, label, desc }) => {
                    const selected = grainGeom.geometry_type === type;
                    return (
                      <button
                        key={type}
                        onClick={() => setGrainGeom(g => ({ ...g, geometry_type: type }))}
                        className={cn(
                          "flex flex-col items-center gap-1.5 px-2 py-3 rounded-lg border text-center transition-all",
                          selected
                            ? "border-primary/50 bg-primary/8 text-primary"
                            : "border-border/60 bg-card hover:border-border hover:bg-muted/10 text-foreground"
                        )}
                      >
                        {/* Inline SVG schematic */}
                        <svg width="44" height="44" viewBox="0 0 44 44" fill="none" className="flex-shrink-0">
                          {type === "bates" && <>
                            <circle cx="22" cy="22" r="18" stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="3.5" fill={selected ? "hsl(var(--primary) / 0.08)" : "hsl(var(--muted) / 0.2)"} />
                            <circle cx="22" cy="22" r="8" stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="2.5" fill="hsl(var(--background))" />
                          </>}
                          {type === "cylindrical_core" && <>
                            {/* tube cross-section: solid annulus with inhibited ends shown as caps */}
                            <circle cx="22" cy="22" r="18" stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="3.5" fill={selected ? "hsl(var(--primary) / 0.08)" : "hsl(var(--muted) / 0.2)"} />
                            <circle cx="22" cy="22" r="9" stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="2.5" strokeDasharray="3 2" fill="hsl(var(--background))" />
                            {/* inhibited-end caps (top & bottom) */}
                            <line x1="10" y1="6" x2="34" y2="6" stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="3.5" strokeLinecap="round" />
                            <line x1="10" y1="38" x2="34" y2="38" stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="3.5" strokeLinecap="round" />
                          </>}
                          {type === "finocyl" && <>
                            <circle cx="22" cy="22" r="18" stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="3.5" fill={selected ? "hsl(var(--primary) / 0.08)" : "hsl(var(--muted) / 0.2)"} />
                            <circle cx="22" cy="22" r="8" stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="2.5" fill="hsl(var(--background))" />
                            {[0,60,120,180,240,300].map(a => {
                              const r0 = 8, r1 = 13;
                              const x0 = 22 + r0 * Math.cos(a * Math.PI / 180);
                              const y0 = 22 + r0 * Math.sin(a * Math.PI / 180);
                              const x1 = 22 + r1 * Math.cos(a * Math.PI / 180);
                              const y1 = 22 + r1 * Math.sin(a * Math.PI / 180);
                              return <line key={a} x1={x0} y1={y0} x2={x1} y2={y1} stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="4" />;
                            })}
                          </>}
                          {type === "star" && <>
                            <circle cx="22" cy="22" r="18" stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="3.5" fill={selected ? "hsl(var(--primary) / 0.08)" : "hsl(var(--muted) / 0.2)"} />
                            <polygon
                              points={Array.from({ length: 10 }, (_, i) => {
                                const angle = (i * 36 - 90) * Math.PI / 180;
                                const r = i % 2 === 0 ? 12 : 6;
                                return `${22 + r * Math.cos(angle)},${22 + r * Math.sin(angle)}`;
                              }).join(" ")}
                              stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"}
                              strokeWidth="2.5"
                              fill="hsl(var(--background))"
                            />
                          </>}
                          {type === "end_burning" && <>
                            <rect x="6" y="10" width="32" height="24" rx="3" stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="3.5" fill={selected ? "hsl(var(--primary) / 0.08)" : "hsl(var(--muted) / 0.2)"} />
                            <line x1="6" y1="22" x2="38" y2="22" stroke={selected ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.9)"} strokeWidth="2" strokeDasharray="3 2" />
                            <polygon points="34,16 40,22 34,28" fill={selected ? "hsl(var(--primary) / 0.6)" : "hsl(var(--muted-foreground) / 0.4)"} />
                          </>}
                        </svg>
                        <p className="text-[13px] font-semibold leading-none">{label}</p>
                        <p className={cn("text-xs leading-snug", selected ? "text-primary/70" : "text-muted-foreground/50")}>{desc}</p>
                        {GRAIN_BURN_CLASSIFICATION[type] && (
                          <span className={cn(
                            "inline-flex items-center px-1.5 py-0.5 rounded border text-[13px] font-semibold",
                            CLASSIFICATION_COLOR[GRAIN_BURN_CLASSIFICATION[type].key]
                          )}>
                            {GRAIN_BURN_CLASSIFICATION[type].label}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Parameter inputs */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {/* Propellant mass — motor-level sizing parameter */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase tracking-wider text-foreground">
                      Propellant Mass <span className="font-normal text-muted-foreground/40">(kg)</span>
                    </label>
                    <input
                      type="number"
                      min={0.001}
                      max={10000}
                      step={0.1}
                      value={motorPropMassKg}
                      onChange={e => setMotorPropMassKg(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-background border border-border/60 rounded-lg text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                    />
                    {geoMassKg > 0.001 && (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground/60 leading-snug">
                        <span>
                          ≈{" "}
                          {geoMassKg < 1
                            ? `${(geoMassKg * 1000).toFixed(0)} g`
                            : `${geoMassKg.toFixed(2)} kg`}{" "}
                          from geometry
                        </span>
                        <button
                          type="button"
                          onClick={() => setMotorPropMassKg(geoMassKg.toFixed(3))}
                          className="underline text-primary/70 hover:text-primary transition-colors"
                        >
                          use
                        </button>
                      </p>
                    )}
                  </div>
                  {[
                    { key: "outer_diameter_mm", label: "Outer Diameter", unit: "mm", min: 5, max: 1000 },
                    { key: "port_diameter_mm", label: "Port Diameter", unit: "mm", min: 2, max: 900,
                      hidden: grainGeom.geometry_type === "end_burning" },
                    { key: "segment_length_mm", label: "Segment Length", unit: "mm", min: 10, max: 10000 },
                    { key: "n_segments", label: "Segments", unit: "#", min: 1, max: 20, isInt: true },
                  ].filter(f => !f.hidden).map(({ key, label, unit, min, max, isInt }) => (
                    <div key={key} className="space-y-1">
                      <label className="text-xs font-bold uppercase tracking-wider text-foreground">
                        {label} <span className="font-normal text-muted-foreground/40">({unit})</span>
                      </label>
                      <input
                        type="number"
                        min={min}
                        max={max}
                        step={isInt ? 1 : 0.5}
                        value={grainGeom[key as keyof GrainGeometryState]}
                        onChange={e => setGrainGeom(g => ({ ...g, [key]: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-background border border-border/60 rounded-lg text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                      />
                    </div>
                  ))}
                  {grainGeom.geometry_type === "finocyl" && (
                    <div className="space-y-1">
                      <label className="text-xs font-bold uppercase tracking-wider text-foreground">
                        Fins <span className="font-normal text-foreground/50">(#)</span>
                      </label>
                      <input
                        type="number" min={3} max={12} step={1}
                        value={grainGeom.n_fins}
                        onChange={e => setGrainGeom(g => ({ ...g, n_fins: e.target.value }))}
                        className="w-full px-2.5 py-1.5 bg-background border border-border/60 rounded-lg text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                      />
                    </div>
                  )}
                  {grainGeom.geometry_type === "star" && (
                    <>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold uppercase tracking-wider text-foreground/60">
                          Star Points <span className="font-normal text-muted-foreground/40">(#)</span>
                        </label>
                        <input
                          type="number" min={3} max={12} step={1}
                          value={grainGeom.n_star_points}
                          onChange={e => setGrainGeom(g => ({ ...g, n_star_points: e.target.value }))}
                          className="w-full px-2.5 py-1.5 bg-background border border-border/60 rounded-lg text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold uppercase tracking-wider text-foreground/60">
                            Fin Half-Angle α <span className="font-normal text-muted-foreground/40">(°)</span>
                          </label>
                          <span className="text-xs font-mono text-primary/70">
                            {grainGeom.star_half_angle_deg}°
                          </span>
                        </div>
                        <input
                          type="range" min={5} max={75} step={1}
                          value={grainGeom.star_half_angle_deg}
                          onChange={e => setGrainGeom(g => ({ ...g, star_half_angle_deg: e.target.value }))}
                          className="w-full accent-primary h-1.5 cursor-pointer"
                        />
                        <div className="flex justify-between text-xs text-muted-foreground/40 font-mono">
                          <span>5° narrow</span>
                          <span>30° typical</span>
                          <span>75° wide</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
                {/* Preview Burn Profile button */}
                <div className="flex items-center gap-3">
                  <button
                    onClick={handlePreviewBurnProfile}
                    disabled={grainPreviewLoading}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all",
                      "border-primary/40 bg-primary/8 text-primary hover:bg-primary/15 hover:border-primary/60",
                      "disabled:opacity-50 disabled:cursor-not-allowed",
                    )}
                  >
                    {grainPreviewLoading
                      ? <Loader2 className="w-3 h-3 animate-spin" />
                      : <BarChart2 className="w-3 h-3" />
                    }
                    {grainPreviewLoading ? "Computing…" : "Preview Burn Profile"}
                  </button>
                  {grainPreviewProfile && !grainPreviewLoading && (
                    <span className="text-xs text-muted-foreground/50">
                      No composition required
                    </span>
                  )}
                </div>

                {/* Error */}
                {grainPreviewError && (
                  <p className="text-xs text-red-500/70">
                    Preview error: {grainPreviewError}
                  </p>
                )}

                {/* Inline burn-profile chart */}
                {grainPreviewProfile && !grainPreviewLoading && (
                  <div className="rounded-lg border border-border/40 bg-muted/5 p-3">
                    <AbVsWebChart grainProfile={grainPreviewProfile} />
                  </div>
                )}

                {!grainPreviewProfile && !grainPreviewLoading && !grainPreviewError && (
                  <p className="text-xs text-muted-foreground/40 italic">
                    Click "Preview Burn Profile" to see the Ab vs web fraction curve without running a full evaluation.
                  </p>
                )}
              </div>
          </div>
        )}

        {/* ── Advanced Gun Settings (small arms / artillery / mortar only) ── */}
        {isGunPlatform && (
          <div className="border border-border/50 rounded-xl overflow-hidden">
            <div className="w-full flex items-center justify-between px-4 py-3 bg-muted/10">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-muted-foreground/60" />
                <span className="text-xs font-semibold uppercase tracking-wider text-foreground/70">Advanced Gun Settings</span>
                <span className="text-xs text-muted-foreground/40">bore · barrel · projectile</span>
              </div>
              <button
                type="button"
                onClick={() => setGunParams(DEFAULT_GUN_PARAMS)}
                className="text-xs text-muted-foreground/50 hover:text-muted-foreground/80 transition-colors underline"
                title="Reset to schema defaults"
              >
                Reset defaults
              </button>
            </div>
            <div className="px-4 py-4 space-y-4 border-t border-border/40">
              <p className="text-[13px] text-muted-foreground/60">
                Barrel and projectile parameters drive the interior-ballistics ODE (projectile equations of
                motion under chamber gas pressure). Defaults match a 9 mm pistol configuration.
                Change them to model small arms, rifles, artillery, or mortars.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {([
                  {
                    key:   "bore_diameter_mm" as const,
                    label: "Bore Diameter",
                    unit:  "mm",
                    min:   1,
                    max:   1000,
                    step:  0.1,
                    hint:  "Inner barrel diameter. 5.56 mm (rifle), 9 mm (pistol), 105 mm (howitzer).",
                  },
                  {
                    key:   "barrel_length_mm" as const,
                    label: "Barrel Length",
                    unit:  "mm",
                    min:   50,
                    max:   20000,
                    step:  10,
                    hint:  "Muzzle-to-breech distance. Longer barrel → higher muzzle velocity.",
                  },
                  {
                    key:   "projectile_mass_g" as const,
                    label: "Projectile Mass",
                    unit:  "g",
                    min:   0.1,
                    max:   50000,
                    step:  0.1,
                    hint:  "Total projectile mass including jacket. Heavier = slower but more momentum.",
                  },
                ]).map(({ key, label, unit, min, max, step, hint }) => (
                  <div key={key} className="space-y-1.5">
                    <label className="text-[13px] font-semibold uppercase tracking-wider text-foreground/60">
                      {label} <span className="font-normal text-muted-foreground/40">({unit})</span>
                    </label>
                    <p className="text-xs text-muted-foreground/40">{hint}</p>
                    <input
                      type="number"
                      min={min}
                      max={max}
                      step={step}
                      value={gunParams[key]}
                      onChange={e => setGunParams(p => ({ ...p, [key]: e.target.value }))}
                      className="w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleDesign}
                  disabled={loading || !canSubmit}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all",
                    "border-primary/40 bg-primary/8 text-primary hover:bg-primary/15 hover:border-primary/60",
                    "disabled:opacity-40 disabled:cursor-not-allowed",
                  )}
                >
                  {loading
                    ? <Loader2 className="w-3 h-3 animate-spin" />
                    : <Crosshair className="w-3 h-3" />}
                  {loading ? "Running…" : "Re-run with these settings"}
                </button>
                <p className="text-xs text-muted-foreground/40">
                  These values are sent with every evaluation — click Re-run after changing them.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ── Custom JWL Parameters (advanced / expert only) ─────────────── */}
        {designerMode !== "simple" && (
        <div className="border border-border/50 rounded-xl overflow-hidden">
          <button
            onClick={() => setShowCustomJwl(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 bg-muted/10 hover:bg-muted/15 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-foreground/80" />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">Custom JWL Parameters</span>
              <span className="text-xs text-muted-foreground/40">power users · unpublished data</span>
              {customJwlEntries.filter(e => e.compound.trim()).length > 0 && (
                <span className="text-[12px] font-mono px-1.5 py-0.5 rounded border bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25">
                  {customJwlEntries.filter(e => e.compound.trim()).length} override{customJwlEntries.filter(e => e.compound.trim()).length > 1 ? "s" : ""} active
                </span>
              )}
            </div>
            {showCustomJwl ? <ChevronUp className="w-4 h-4 text-muted-foreground/50" /> : <ChevronDown className="w-4 h-4 text-muted-foreground/50" />}
          </button>
          {showCustomJwl && (
            <div className="px-4 py-4 space-y-4 border-t border-border/40">
              <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-500/8 border border-amber-500/20 rounded-lg">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600/80 flex-shrink-0 mt-0.5" />
                <p className="text-[13px] text-amber-700/80 dark:text-amber-400/70 leading-snug">
                  User-supplied JWL parameters override the built-in database for the named compound. These values are <strong>not independently validated</strong> — always verify against experimental Hugoniot data before use in production hydrocodes. Results will be flagged <em>"user-supplied, not validated"</em> in the output.
                </p>
              </div>
              <p className="text-[13px] text-muted-foreground/60">
                Enter Hugoniot-derived JWL fits for proprietary or developmental compounds not in the public database. The compound name must match the ingredient name in the composition above (case-insensitive).
              </p>
              {customJwlEntries.map((entry, idx) => {
                const _nameTrimmed = entry.compound.trim();
                const _blendNames = new Set(compositionRows.map(r => r.component.trim().toLowerCase()).filter(Boolean));
                const _noMatch = _nameTrimmed.length > 0 && !_blendNames.has(_nameTrimmed.toLowerCase());
                const _r1Num = parseFloat(entry.R1);
                const _r2Num = parseFloat(entry.R2);
                const _r2GteR1 = !isNaN(_r1Num) && !isNaN(_r2Num) && _r2Num >= _r1Num;
                return (
                <div key={idx} className="border border-border/40 rounded-lg p-3 space-y-3 bg-muted/5">
                  <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={entry.compound}
                      onChange={e => setCustomJwlEntries(prev => prev.map((x, i) => i === idx ? { ...x, compound: e.target.value } : x))}
                      placeholder="Compound name (e.g. My-Novel-HE)"
                      className={cn(
                        "flex-1 px-2.5 py-1.5 rounded-lg text-xs font-mono text-foreground focus:outline-none focus:ring-2 placeholder:text-muted-foreground/35 border transition-colors",
                        _noMatch
                          ? "border-amber-400/70 bg-amber-500/5 focus:ring-amber-400/40 focus:border-amber-400/70"
                          : "bg-background border-border/60 focus:ring-primary/30 focus:border-primary/50",
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setCustomJwlEntries(prev => prev.filter((_, i) => i !== idx))}
                      className="text-muted-foreground/40 hover:text-red-500 transition-colors text-xs px-1"
                      title="Remove this entry"
                    >✕</button>
                  </div>
                  {_noMatch && (
                    <p className="text-[12px] text-amber-600 dark:text-amber-400/80 leading-snug pl-0.5">
                      ⚠ No matching ingredient in current blend — this override will be ignored
                    </p>
                  )}
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                    {([
                      { key: "A" as const,     label: "A",  },
                      { key: "B" as const,     label: "B",  },
                      { key: "R1" as const,    label: "R1", },
                      { key: "R2" as const,    label: "R2", },
                      { key: "omega" as const, label: "ω",  },
                      { key: "E0" as const,    label: "E₀", },
                      { key: "rho0" as const,  label: "ρ₀", },
                    ] as const).map(({ key, label }) => {
                      const cfg = JWL_PARAM_CONFIG[key];
                      const baseState = getJwlFieldState(key, entry[key]);
                      const isCrossInvalid = key === "R2" && _r2GteR1 && baseState !== "empty";
                      const state: typeof baseState = isCrossInvalid ? "invalid" : baseState;
                      const invalidMsg = isCrossInvalid
                        ? "\n⛔ R₂ must be strictly less than R₁ — this EOS will be unphysical."
                        : "\n⛔ Value is outside the physically plausible range — hydrocode output will be unreliable.";
                      const compoundKey = entry.compound.trim();
                      const apiFieldError = customJwlApiErrors[compoundKey]?.[key];
                      const isApiInvalid = !!apiFieldError;
                      const tooltipText = `${cfg.fullDesc}\nPlausible range: ${cfg.rangeLabel}${state === "invalid" || isApiInvalid ? invalidMsg : state === "marginal" ? "\n⚠ Value is at the margin of the expected range — verify against Hugoniot data." : ""}`;

                      const inputCls = cn(
                        "w-full px-1.5 py-1 bg-background rounded text-[13px] font-mono text-foreground focus:outline-none focus:ring-1 placeholder:text-muted-foreground/35 border transition-colors",
                        state === "invalid" || isApiInvalid
                          ? "border-red-400/80 bg-red-500/5 focus:ring-red-400/40 focus:border-red-400/80"
                          : state === "marginal"
                          ? "border-amber-400/70 bg-amber-500/5 focus:ring-amber-400/40 focus:border-amber-400/70"
                          : "border-border/60 focus:ring-primary/30 focus:border-primary/50"
                      );
                      return (
                      <div key={key} className="space-y-0.5" title={tooltipText}>
                        <label className="flex items-center gap-0.5 text-[12px] font-bold uppercase tracking-wider text-foreground">
                          {label}
                          <span className="font-normal text-muted-foreground/35 text-[11px] ml-0.5">{cfg.unit}</span>
                          {(state === "invalid" || isApiInvalid) && (
                            <span className="ml-auto text-red-500 text-[11px] font-bold leading-none" title={isCrossInvalid ? "R₂ must be less than R₁" : "Out of plausible range"}>⛔</span>
                          )}
                          {state === "marginal" && !isApiInvalid && (
                            <span className="ml-auto text-amber-500 text-[11px] font-bold leading-none" title="Marginal value — verify">⚠</span>
                          )}
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={entry[key]}
                          onChange={e => {
                            setCustomJwlEntries(prev => prev.map((x, i) => i === idx ? { ...x, [key]: e.target.value } : x));
                            if (isApiInvalid) {
                              setCustomJwlApiErrors(prev => {
                                const next = { ...prev };
                                if (next[compoundKey]) {
                                  next[compoundKey] = { ...next[compoundKey] };
                                  delete next[compoundKey][key];
                                  if (Object.keys(next[compoundKey]).length === 0) delete next[compoundKey];
                                }
                                return next;
                              });
                            }
                          }}
                          placeholder={cfg.rangeLabel.split("–")[0]}
                          className={inputCls}
                        />
                        {isApiInvalid ? (
                          <p className="text-[11px] text-red-500/90 leading-tight mt-0.5">⛔ {apiFieldError}</p>
                        ) : (
                          <p className="text-[11px] text-muted-foreground/35 leading-none">{cfg.rangeLabel}</p>
                        )}
                      </div>
                      );
                    })}
                  </div>
                </div>
                );
              })}
              <div className="flex items-center gap-4 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCustomJwlEntries(prev => [...prev, { compound: "", A: "", B: "", R1: "", R2: "", omega: "", E0: "", rho0: "" }])}
                  className="text-xs text-primary/70 hover:text-primary transition-colors font-medium"
                >
                  + Add compound override
                </button>
                {customJwlEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportCustomJwl}
                    className="text-xs text-muted-foreground/50 hover:text-foreground transition-colors font-medium"
                    title="Download all entries as custom_jwl_entries.json"
                  >
                    Export JSON
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => importJwlFileRef.current?.click()}
                  className="text-xs text-muted-foreground/50 hover:text-foreground transition-colors font-medium"
                  title="Import entries from a previously exported custom_jwl_entries.json (replaces current entries)"
                >
                  Import JSON
                </button>
                <input
                  ref={importJwlFileRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleImportCustomJwl}
                />
                {customJwlEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCustomJwlEntries([])}
                    className="text-xs text-muted-foreground/40 hover:text-red-500 transition-colors font-medium"
                    title="Remove all custom JWL entries and clear from storage"
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        )}

        {/* ── Expert-only panels ─────────────────────────────────────────────── */}
        {designerMode === "expert" && (
          <>
        <div ref={calibratePanelRef}>
          <CalibrateBurnRatePanel
            platform={platform}
            onSaved={handleCalibrationSaved}
            prefill={calibrationPrefill}
            onPrefillConsumed={() => setCalibrationPrefill(null)}
          />
        </div>

        <CalibrationLibraryPanel refreshKey={libRefreshKey} onEdit={handleEditCalibration} />

        <ReferenceBurnRatePanel />
          </>
        )}

        {/* ── Composition Optimiser (expert only) ── */}
        {designerMode === "expert" && (
        <div className="border border-border/50 rounded-xl overflow-hidden">
          <button
            onClick={() => setShowOptimizer(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 bg-muted/10 hover:bg-muted/15 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-foreground/80" />
              <span className="text-sm font-semibold text-foreground">Composition Optimiser</span>
              <span className="text-xs text-muted-foreground/40">Bayesian · Genetic · Grid sweep</span>
            </div>
            {showOptimizer ? <ChevronUp className="w-4 h-4 text-muted-foreground/50" /> : <ChevronDown className="w-4 h-4 text-muted-foreground/50" />}
          </button>
          {showOptimizer && (
            <div className="px-4 pb-4 pt-3 border-t border-border/40">
              <p className="text-[13px] text-muted-foreground/60 mb-3">
                Systematically sweep the composition space to find blends that maximise (or balance) your chosen objective.
                Results can be loaded directly into the Existing Composition panel above.
              </p>
              <OptimizerPanel
                onUseComposition={handleUseComposition}
                existingRows={compositionRows}
              />
            </div>
          )}
        </div>
        )}

        <SupportedIngredientsPanel />

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleDesign}
            disabled={!canSubmit || loading}
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all",
              canSubmit && !loading
                ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                : "bg-muted text-muted-foreground/40 cursor-not-allowed"
            )}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crosshair className="w-4 h-4" />}
            {loading ? "Running…" : "Generate Formulations"}
          </button>
          {/* Fixed-height stage label — reserves space always to prevent layout shift */}
          <span className="text-[13px] text-primary/70 font-medium h-5 flex items-center min-w-0">
            {loading && designStage ? designStage : null}
          </span>
          {!canSubmit && !loading && (
            <span className="text-[13px] text-muted-foreground/50">Select a platform and objective to continue</span>
          )}
          {result && !showResults && !loading && (
            <button
              onClick={() => setShowResults(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-primary/30 bg-primary/8 text-primary text-sm font-medium hover:bg-primary/15 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              View Results
            </button>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 px-4 py-3 bg-red-500/10 border border-red-500/30 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-red-700">Design request failed</p>
              <p className="text-xs text-red-600/80 mt-0.5">{error}</p>
            </div>
          </div>
        )}
      </div>
      {result && showResults && (
        <ResultsModal
          result={result}
          physics={physics}
          physicsPerFormulation={physicsPerFormulation}
          onClose={() => setShowResults(false)}
          onApplyOptimalOf={handleApplyOptimalOf}
          jwlCoverageThreshold={jwlCoverageThreshold}
          onJwlCoverageThresholdChange={setJwlCoverageThreshold}
          onRenameFormulation={(idx, newLabel) =>
            setResult(prev => {
              if (!prev?.formulations) return prev;
              const updated = prev.formulations.map((f, i) =>
                i === idx ? { ...f, label: newLabel } : f
              );
              const fp = formulationFingerprint(prev.formulations[idx]);
              const labelMap = loadLabelMap();
              labelMap[fp] = newLabel;
              saveLabelMap(labelMap);
              return { ...prev, formulations: updated };
            })
          }
        />
      )}
      {autoExportPdfOpen && result?.formulations?.[0] && (
        <FormulationReportPreviewModal
          formulation={result.formulations[0] as never}
          idx={0}
          platform={platform}
          physics={physics}
          autoDownload={true}
          onClose={() => setAutoExportPdfOpen(false)}
        />
      )}
      {sharedReport && (
        <FormulationReportPreviewModal
          formulation={sharedReport.formulation}
          idx={sharedReport.idx}
          platform={sharedReport.platform}
          physics={sharedReport.physics}
          docReference={sharedReport.docReference}
          onClose={() => {
            setSharedReport(null);
            const url = new URL(window.location.href);
            url.search = "";
            window.history.replaceState(null, "", url.toString());
          }}
        />
      )}

      {/* ── Research-use footer ──────────────────────────────────────────────── */}
      <footer className="border-t border-orange-500/20 bg-orange-500/6 px-4 py-2.5">
        <div className="max-w-5xl mx-auto flex items-start gap-2">
          <ShieldAlert className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" />
          <p className="text-[13px] text-orange-700 dark:text-orange-400 leading-snug">
            <strong>Research-use only.</strong> This tool assists propellant and energetic formulation research.
            All output is computationally generated and must be independently verified by qualified experts before
            any experimental use. Energetic materials carry inherent hazards — consult your institution's safety
            committee and applicable regulations before laboratory work.
          </p>
        </div>
      </footer>
    </div>
    </PickerCategoryContext.Provider>
  );
}
