import { useState } from "react";
import { useLocation } from "wouter";
import {
  ArrowLeft, Loader2, AlertTriangle, ShieldAlert, ChevronDown, ChevronUp,
  Zap, FlaskConical, Info, CheckCircle2, Target, Settings2,
  Crosshair, Flame, Wind, Gauge, X, BookOpen, Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ui/theme-toggle";

// ── Types ───────────────────────────────────────────────────────────────────────

const PLATFORMS = [
  { id: "small_arms",    label: "Small Arms",    icon: Target,       desc: "Pistols, rifles, carbines" },
  { id: "artillery",     label: "Artillery",     icon: Crosshair,    desc: "Howitzers, large-calibre guns" },
  { id: "rocket",        label: "Rocket Motor",  icon: Zap,          desc: "Solid rocket motors" },
  { id: "missile",       label: "Missile",       icon: Wind,         desc: "Tactical & strategic missiles" },
  { id: "mortar",        label: "Mortar",        icon: Gauge,        desc: "Low-pressure tube launch" },
  { id: "gas_generator", label: "Gas Generator", icon: Flame,        desc: "Airbags, ejection seats, actuators" },
  { id: "pyrotechnic",   label: "Pyrotechnic",   icon: FlaskConical, desc: "Flares, igniters, tracers, smoke" },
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
}

const ROLES = [
  "oxidiser", "fuel", "binder", "plasticiser", "burn_rate_modifier",
  "stabiliser", "coolant", "ballistic_modifier", "coating", "filler",
];

interface ProvenanceTag {
  metric: string;
  source: string;
  label: string;
  color: string;
}

interface PhysicsData {
  top_metrics?: Record<string, number | null>;
  sensitivity?: {
    impact_j?: number | null;
    friction_n?: number | null;
    esd_mj?: number | null;
    dsc_onset_c?: number | null;
    shelf_life_years?: number | null;
    provenance?: string;
    note?: string;
  };
  provenance_tags?: ProvenanceTag[];
  details?: {
    regression_coefficients?: {
      a?: number;
      n?: number;
      r2?: number;
      law_form?: string;
      reference?: string;
    };
    ib_assumptions?: string[];
    thermochem_provenance?: string;
    thermochem_note?: string;
    citations?: string[];
    charge_mass_g?: number | null;
    chamber_pressure_mpa?: number | null;
  };
  physics_confidence?: number;
}

interface BallisticResult {
  design_summary?: string;
  platform?: string;
  objective?: string;
  formulations?: Formulation[];
  safety_warnings?: string[];
  recommended_characterisation?: string[];
  next_steps?: string[];
}

interface Formulation {
  label?: string;
  composition?: Array<{
    component: string;
    cas?: string | null;
    role: string;
    mass_fraction: number;
    notes?: string | null;
  }>;
  grain_geometry?: string | null;
  predicted_performance?: {
    specific_impulse_s?: number | null;
    burning_rate_mm_s?: number | null;
    reference_pressure_mpa?: number | null;
    pressure_exponent_n?: number | null;
    flame_temperature_k?: number | null;
    density_g_cm3?: number | null;
    peak_chamber_pressure_mpa?: number | null;
    muzzle_velocity_m_s?: number | null;
    burn_time_s?: number | null;
    confidence?: string;
  };
  sensitivity?: {
    impact_j?: number | null;
    friction_n?: number | null;
    esd_mj?: number | null;
    notes?: string | null;
  };
  stability?: {
    thermal_onset_c?: number | null;
    shelf_life_years?: number | null;
    storage_conditions?: string | null;
    degradation_notes?: string | null;
  };
  manufacturing_considerations?: string | null;
  regulatory_notes?: string | null;
  literature_basis?: {
    confidence?: string;
    key_references?: Array<{ citation: string; doi?: string | null; relevance: string }>;
  };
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
      "inline-block text-[8px] font-mono font-semibold px-1 py-0.5 rounded border leading-none whitespace-nowrap ml-1 align-middle",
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
          <Activity className="w-3 h-3 text-muted-foreground/50" />
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60">
            Physics Confidence
          </span>
        </div>
        <span className="text-[10px] font-mono font-bold text-foreground/70">{pct}%</span>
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

// ── Details Drawer ───────────────────────────────────────────────────────────────

function DetailsDrawer({ physics }: { physics: PhysicsData }) {
  const [open, setOpen] = useState(false);
  const reg = physics.details?.regression_coefficients;
  const assumptions = physics.details?.ib_assumptions ?? [];
  const citations = physics.details?.citations ?? [];

  return (
    <div className="border border-border/40 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-3 py-2 bg-muted/10 hover:bg-muted/15 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <BookOpen className="w-3.5 h-3.5 text-muted-foreground/50" />
          <span className="text-[11px] font-semibold text-muted-foreground/70">Physics Details</span>
        </div>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/40" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/40" />}
      </button>
      {open && (
        <div className="px-3 py-3 border-t border-border/30 space-y-3">
          {/* Regression coefficients */}
          {reg && (
            <div>
              <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground/50 mb-1.5">
                Vieille Burn-Rate Law  <span className="font-mono">r = a · P^n</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {reg.a != null && (
                  <div className="px-2 py-1 bg-sky-500/8 border border-sky-500/20 rounded text-[10px] font-mono">
                    a = <strong>{reg.a}</strong>
                  </div>
                )}
                {reg.n != null && (
                  <div className="px-2 py-1 bg-sky-500/8 border border-sky-500/20 rounded text-[10px] font-mono">
                    n = <strong>{reg.n}</strong>
                  </div>
                )}
                {reg.r2 != null && (
                  <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-[10px] font-mono">
                    R² = <strong>{reg.r2.toFixed(3)}</strong>
                  </div>
                )}
                {reg.law_form && (
                  <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-[10px] font-mono text-muted-foreground/60">
                    {reg.law_form}
                  </div>
                )}
              </div>
              {reg.reference && (
                <p className="text-[9px] text-muted-foreground/50 mt-1.5 leading-snug">{reg.reference}</p>
              )}
            </div>
          )}

          {/* IB model assumptions */}
          {assumptions.length > 0 && (
            <div>
              <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground/50 mb-1.5">
                0-D IB Model Assumptions
              </div>
              <ul className="space-y-0.5">
                {assumptions.map((a, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[10px] text-muted-foreground/60">
                    <span className="mt-0.5 w-1 h-1 rounded-full bg-amber-500/60 flex-shrink-0" />
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Thermochem note */}
          {physics.details?.thermochem_note && (
            <div className="px-2.5 py-2 bg-amber-500/8 border border-amber-500/20 rounded text-[10px] text-amber-700/80 dark:text-amber-400/80 leading-snug">
              {physics.details.thermochem_note}
            </div>
          )}

          {/* Charge / pressure info */}
          {(physics.details?.charge_mass_g != null || physics.details?.chamber_pressure_mpa != null) && (
            <div className="flex flex-wrap gap-2">
              {physics.details.charge_mass_g != null && (
                <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-[10px] font-mono text-muted-foreground/60">
                  Charge: <strong className="text-foreground/70">{physics.details.charge_mass_g} g</strong>
                </div>
              )}
              {physics.details.chamber_pressure_mpa != null && (
                <div className="px-2 py-1 bg-muted/20 border border-border/40 rounded text-[10px] font-mono text-muted-foreground/60">
                  P_ref: <strong className="text-foreground/70">{physics.details.chamber_pressure_mpa} MPa</strong>
                </div>
              )}
            </div>
          )}

          {/* Citations */}
          {citations.length > 0 && (
            <div>
              <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground/50 mb-1">
                Calibration Data Citations
              </div>
              <ul className="space-y-1">
                {citations.map((c, i) => (
                  <li key={i} className="text-[9px] text-muted-foreground/50 leading-snug">• {c}</li>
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
}: {
  label: string;
  value: string;
  badgeLabel?: string;
  badgeColor?: string;
}) {
  return (
    <div className="px-3 py-2 bg-muted/20 border border-border/40 rounded-md text-center">
      <p className="text-sm font-bold text-foreground font-mono">{value}</p>
      <p className="text-[10px] text-muted-foreground/60 leading-tight">
        {label}
        {badgeLabel && <ProvenanceBadge label={badgeLabel} color={badgeColor ?? "gray"} />}
      </p>
    </div>
  );
}

// ── FormulationCard ───────────────────────────────────────────────────────────────

function FormulationCard({
  f,
  idx,
  physics,
}: {
  f: Formulation;
  idx: number;
  physics?: PhysicsData;
}) {
  const [open, setOpen] = useState(idx === 0);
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

  return (
    <div className={cn(
      "border rounded-xl overflow-hidden transition-shadow",
      idx === 0 ? "border-primary/30 bg-primary/3" : "border-border/60 bg-card",
    )}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-muted/10 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0",
            idx === 0 ? "bg-primary/15 text-primary" : "bg-muted/40 text-muted-foreground"
          )}>
            {String.fromCharCode(65 + idx)}
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground leading-snug">{f.label ?? `Candidate ${String.fromCharCode(65 + idx)}`}</p>
            <div className="flex items-center gap-1 flex-wrap mt-0.5">
              {perf?.confidence && (
                <span className={cn("text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded border", confidenceCls(perf.confidence))}>
                  {perf.confidence.replace(/_/g, " ")}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          {perf?.specific_impulse_s != null && (
            <div className="text-right hidden sm:block">
              <p className="text-xs font-mono font-bold text-foreground">{perf.specific_impulse_s.toFixed(0)} s</p>
              <p className="text-[10px] text-muted-foreground/60">Isp (vac)</p>
            </div>
          )}
          {perf?.muzzle_velocity_m_s != null && (
            <div className="text-right hidden sm:block">
              <p className="text-xs font-mono font-bold text-foreground">{perf.muzzle_velocity_m_s.toFixed(0)} m/s</p>
              <p className="text-[10px] text-muted-foreground/60">Muzzle vel.</p>
            </div>
          )}
          {open ? <ChevronUp className="w-4 h-4 text-muted-foreground/50" /> : <ChevronDown className="w-4 h-4 text-muted-foreground/50" />}
        </div>
      </button>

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
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60">Composition</div>
                <span className={cn(
                  "text-[9px] font-mono px-1.5 py-0.5 rounded border",
                  fractionOk ? "text-emerald-600 border-emerald-500/30 bg-emerald-500/8" : "text-red-600 border-red-500/30 bg-red-500/8"
                )}>
                  Σ = {(totalFraction * 100).toFixed(1)}%
                </span>
              </div>
              <div className="border border-border/50 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-muted/20 border-b border-border/40">
                      <th className="text-left px-3 py-2 text-[10px] font-semibold text-muted-foreground/70 uppercase tracking-wide">Component</th>
                      <th className="text-left px-2 py-2 text-[10px] font-semibold text-muted-foreground/70 uppercase tracking-wide hidden sm:table-cell">Role</th>
                      <th className="text-right px-3 py-2 text-[10px] font-semibold text-muted-foreground/70 uppercase tracking-wide">Mass %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {f.composition!.map((c, i) => (
                      <tr key={i} className="hover:bg-muted/8 transition-colors">
                        <td className="px-3 py-2 font-medium text-foreground">
                          {c.component}
                          {c.cas && <span className="ml-1.5 text-[10px] text-muted-foreground/50 font-mono">[{c.cas}]</span>}
                          {c.notes && <p className="text-[10px] text-muted-foreground/55 mt-0.5 font-normal">{c.notes}</p>}
                        </td>
                        <td className="px-2 py-2 hidden sm:table-cell">
                          <span className="text-[10px] font-mono text-muted-foreground/65 bg-muted/20 px-1.5 py-0.5 rounded">{c.role}</span>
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
                <p className="text-[10px] text-muted-foreground/60 mt-1.5 font-mono">
                  Grain geometry: <strong className="text-foreground/70">{f.grain_geometry}</strong>
                </p>
              )}
            </div>
          )}

          {/* Predicted performance with provenance badges */}
          {perf && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-1.5">Predicted Performance</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {perf.specific_impulse_s != null && (
                  <MetricCell
                    label="Isp (vac)"
                    value={`${perf.specific_impulse_s.toFixed(0)} s`}
                    badgeLabel={ispTag?.label ?? (isPhysicsComputed ? "CEA-based" : undefined)}
                    badgeColor={ispTag?.color ?? (isPhysicsComputed ? "green" : undefined)}
                  />
                )}
                {perf.burning_rate_mm_s != null && (
                  <MetricCell
                    label="Burn rate"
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
                    label="Flame temp."
                    value={`${perf.flame_temperature_k.toFixed(0)} K`}
                    badgeLabel={ispTag?.label ?? (isPhysicsComputed ? "CEA-based" : undefined)}
                    badgeColor={ispTag?.color ?? (isPhysicsComputed ? "green" : undefined)}
                  />
                )}
                {perf.density_g_cm3 != null && (
                  <MetricCell
                    label="Density"
                    value={`${perf.density_g_cm3.toFixed(3)} g/cm³`}
                    badgeLabel={ispTag?.label ?? (isPhysicsComputed ? "CEA-based" : undefined)}
                    badgeColor={ispTag?.color ?? (isPhysicsComputed ? "green" : undefined)}
                  />
                )}
                {perf.peak_chamber_pressure_mpa != null && (
                  <MetricCell
                    label="Peak pressure"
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
              </div>
            </div>
          )}

          {/* Sensitivity */}
          {(f.sensitivity && (f.sensitivity.impact_j != null || f.sensitivity.friction_n != null || f.sensitivity.esd_mj != null)) && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-1.5">
                Sensitivity (predicted)
                {isPhysicsComputed && sensTag && (
                  <ProvenanceBadge label={sensTag.label} color={sensTag.color} />
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {f.sensitivity.impact_j != null && (
                  <div className="px-2.5 py-1.5 bg-muted/15 border border-border/40 rounded text-xs font-mono">
                    Impact: <strong>{f.sensitivity.impact_j} J</strong>
                  </div>
                )}
                {f.sensitivity.friction_n != null && (
                  <div className="px-2.5 py-1.5 bg-muted/15 border border-border/40 rounded text-xs font-mono">
                    Friction: <strong>{f.sensitivity.friction_n} N</strong>
                  </div>
                )}
                {f.sensitivity.esd_mj != null && (
                  <div className="px-2.5 py-1.5 bg-muted/15 border border-border/40 rounded text-xs font-mono">
                    ESD: <strong>{f.sensitivity.esd_mj} mJ</strong>
                  </div>
                )}
              </div>
              {/* DSC onset + shelf life from physics layer */}
              {isPhysicsComputed && physics?.sensitivity && (
                <div className="flex flex-wrap gap-2 mt-1.5">
                  {physics.sensitivity.dsc_onset_c != null && (
                    <div className="px-2.5 py-1.5 bg-muted/15 border border-border/40 rounded text-xs font-mono">
                      DSC onset: <strong>{physics.sensitivity.dsc_onset_c} °C</strong>
                    </div>
                  )}
                  {physics.sensitivity.shelf_life_years != null && (
                    <div className="px-2.5 py-1.5 bg-muted/15 border border-border/40 rounded text-xs font-mono">
                      Shelf life: <strong>~{physics.sensitivity.shelf_life_years} yr</strong>
                    </div>
                  )}
                </div>
              )}
              {f.sensitivity.notes && (
                <p className="text-[10px] text-muted-foreground/60 mt-1">{f.sensitivity.notes}</p>
              )}
              {isPhysicsComputed && physics?.sensitivity?.note && (
                <p className="text-[9px] text-amber-600/70 dark:text-amber-400/60 mt-1 leading-snug">{physics.sensitivity.note}</p>
              )}
            </div>
          )}

          {/* Stability */}
          {f.stability && (f.stability.thermal_onset_c != null || f.stability.shelf_life_years != null || f.stability.storage_conditions) && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-1.5">Stability</div>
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
                <p className="text-[10px] text-muted-foreground/65">Storage: {f.stability.storage_conditions}</p>
              )}
              {f.stability.degradation_notes && (
                <p className="text-[10px] text-amber-700/80 dark:text-amber-400/80 mt-0.5">{f.stability.degradation_notes}</p>
              )}
            </div>
          )}

          {/* Manufacturing + regulatory */}
          {f.manufacturing_considerations && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-1">Manufacturing</div>
              <p className="text-[11px] text-foreground/70 leading-relaxed">{f.manufacturing_considerations}</p>
            </div>
          )}
          {f.regulatory_notes && (
            <div className="flex items-start gap-2 px-3 py-2 bg-red-500/8 border border-red-500/25 rounded-md">
              <ShieldAlert className="w-3.5 h-3.5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-[11px] text-red-700 dark:text-red-400 leading-relaxed">{f.regulatory_notes}</p>
            </div>
          )}

          {/* Physics Details drawer (first formulation only, if physics data available) */}
          {isPhysicsComputed && <DetailsDrawer physics={physics} />}

          {/* Literature */}
          {f.literature_basis && (f.literature_basis.key_references?.length ?? 0) > 0 && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-1.5">Literature Basis</div>
              <div className="space-y-1.5">
                {f.literature_basis.key_references!.map((r, i) => (
                  <div key={i} className="px-3 py-2 bg-muted/12 border border-border/40 rounded-md">
                    <p className="text-xs font-medium text-foreground">{r.citation}</p>
                    {r.relevance && <p className="text-[10px] text-muted-foreground/60 mt-0.5">{r.relevance}</p>}
                    {r.doi && (
                      <a
                        href={`https://doi.org/${r.doi}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-primary/70 hover:text-primary transition-colors font-mono"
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
    </div>
  );
}

// ── Results Modal ────────────────────────────────────────────────────────────────

function ResultsModal({
  result,
  physics,
  physicsPerFormulation,
  onClose,
}: {
  result: BallisticResult;
  physics?: PhysicsData;
  physicsPerFormulation?: (PhysicsData | null)[];
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative z-10 w-full sm:max-w-3xl sm:mx-4 bg-background border border-border/60 rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">

        <div className="flex items-center justify-between px-5 py-4 border-b border-border/40 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <Crosshair className="w-4 h-4 text-primary/70" />
            <h2 className="text-sm font-bold text-foreground">Ballistics Design Results</h2>
            {result.formulations && (
              <span className="text-[10px] font-mono text-muted-foreground/60 bg-muted/30 px-1.5 py-0.5 rounded border border-border/40">
                {result.formulations.length} candidate{result.formulations.length !== 1 ? "s" : ""}
              </span>
            )}
            {(() => {
              const perConf = (physicsPerFormulation ?? [])
                .map(p => p?.physics_confidence ?? null)
                .filter((c): c is number => c != null);
              const conf = perConf.length > 0
                ? perConf.reduce((a, b) => a + b, 0) / perConf.length
                : physics?.physics_confidence ?? null;
              if (conf == null) return null;
              return (
                <span className={cn(
                  "text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded border",
                  conf >= 0.7
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                    : conf >= 0.4
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                      : "bg-muted/30 text-muted-foreground/60 border-border/40"
                )}>
                  {Math.round(conf * 100)}% physics
                </span>
              );
            })()}
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground/60 hover:text-foreground hover:bg-muted/20 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5">

          {result.design_summary && (
            <div className="flex items-start gap-3 px-4 py-3 bg-primary/5 border border-primary/20 rounded-xl">
              <Info className="w-4 h-4 text-primary/60 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground/80 leading-relaxed">{result.design_summary}</p>
            </div>
          )}

          {(result.safety_warnings?.length ?? 0) > 0 && (
            <div className="border border-red-500/30 bg-red-500/5 rounded-xl overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 border-b border-red-500/20">
                <ShieldAlert className="w-4 h-4 text-red-600" />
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

          <div>
            <h3 className="text-sm font-bold text-foreground mb-3">Candidate Formulations</h3>
            <div className="space-y-3">
              {(result.formulations ?? []).map((f, i) => (
                <FormulationCard
                  key={i}
                  f={f}
                  idx={i}
                  physics={physicsPerFormulation?.[i] ?? (i === 0 ? physics : undefined)}
                />
              ))}
            </div>
          </div>

          {(result.recommended_characterisation?.length ?? 0) > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <BookOpen className="w-3.5 h-3.5 text-muted-foreground/50" />
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60">Recommended Characterisation</div>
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

          {(result.next_steps?.length ?? 0) > 0 && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-2">Recommended Next Steps</div>
              <div className="space-y-1.5">
                {result.next_steps!.map((step, i) => (
                  <div key={i} className="flex items-start gap-2.5 px-3 py-2 bg-muted/15 border border-border/40 rounded-md">
                    <div className="w-5 h-5 rounded-full bg-muted/40 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-[10px] font-bold text-muted-foreground/70">{i + 1}</span>
                    </div>
                    <p className="text-xs text-foreground/80 leading-relaxed">{step}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 px-3 py-2.5 bg-muted/8 border border-border/30 rounded-lg">
            <CheckCircle2 className="w-3.5 h-3.5 text-muted-foreground/30 flex-shrink-0 mt-0.5" />
            <p className="text-[10px] text-muted-foreground/40 leading-relaxed">
              {physics?.physics_confidence != null && physics.physics_confidence > 0
                ? `${Math.round(physics.physics_confidence * 100)}% of numeric metrics are physics-derived (thermochem, Vieille regression, 0-D IB solver). `
                : ""}
              Sensitivity values are open-literature screening estimates.
              Always validate with experimental testing (strand burner, closed bomb, DSC, BAM impact/friction) before use.
            </p>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-border/40 flex-shrink-0 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-border/60 hover:bg-muted/20 transition-colors text-foreground/70"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ───────────────────────────────────────────────────────────────────

export default function BallisticsPage() {
  const [, navigate] = useLocation();
  const [platform, setPlatform] = useState<Platform | "">("");
  const [objective, setObjective] = useState("");
  const [customObjective, setCustomObjective] = useState("");
  const [constraints, setConstraints] = useState("");
  const [notes, setNotes] = useState("");
  const [compositionRows, setCompositionRows] = useState<CompositionRow[]>([
    { component: "", role: "oxidiser", mass_fraction: "" },
  ]);
  const [useExistingComp, setUseExistingComp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BallisticResult | null>(null);
  const [physics, setPhysics] = useState<PhysicsData | undefined>(undefined);
  const [physicsPerFormulation, setPhysicsPerFormulation] = useState<(PhysicsData | null)[]>([]);
  const [showResults, setShowResults] = useState(false);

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

  async function handleDesign() {
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setPhysics(undefined);
    setPhysicsPerFormulation([]);
    setShowResults(false);
    try {
      const body: Record<string, unknown> = {
        platform,
        objective: objective === "custom" ? customObjective.trim() : objective,
        constraints: constraints.trim() || undefined,
        notes: notes.trim() || undefined,
      };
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
      const res = await fetch("/api/reactions/ballistics/design", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? `HTTP ${res.status}`);
      setResult(data.result as BallisticResult);
      setPhysics(data.physics as PhysicsData | undefined);
      setPhysicsPerFormulation((data.physics_per_formulation as (PhysicsData | null)[]) ?? []);
      setShowResults(true);
    } catch (e: any) {
      setError(e.message ?? "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-screen overflow-y-auto bg-background text-foreground">

      <header className="sticky top-0 z-40 border-b border-border/40 bg-background/95 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto flex items-center gap-3 px-4 py-3">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-1.5 text-muted-foreground/70 hover:text-foreground transition-colors text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Virtual Lab</span>
          </button>
          <div className="h-4 w-px bg-border/50" />
          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-primary/70" />
            <h1 className="text-sm font-bold text-foreground tracking-tight">Ballistics Designer</h1>
            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border border-orange-500/40 bg-orange-500/10 text-orange-600 uppercase tracking-wide">
              Research Only
            </span>
          </div>
          <div className="flex-1" />
          <ThemeToggle />
        </div>
      </header>

      <div className="border-b border-orange-500/25 bg-orange-500/8 px-4 py-2">
        <div className="max-w-5xl mx-auto flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-orange-600 flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-orange-700 dark:text-orange-400 leading-snug">
            <strong>Research-use only.</strong> This tool assists propellant and energetic formulation research.
            All output is computationally generated and must be independently verified by qualified experts before
            any experimental use. Energetic materials carry inherent hazards — consult your institution's safety
            committee and applicable regulations before laboratory work.
          </p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6 pb-12">

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-foreground/80 uppercase tracking-wider">Platform</label>
              <p className="text-[10px] text-muted-foreground/60 mt-0.5">Select the delivery / deployment system</p>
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
                    <Icon className={cn("w-4 h-4 flex-shrink-0 mt-0.5", selected ? "text-primary" : "text-muted-foreground/60")} />
                    <div>
                      <p className="text-xs font-semibold leading-snug">{p.label}</p>
                      <p className={cn("text-[10px] leading-snug", selected ? "text-primary/70" : "text-muted-foreground/50")}>{p.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-foreground/80 uppercase tracking-wider">Design Objective</label>
              <p className="text-[10px] text-muted-foreground/60 mt-0.5">Primary performance goal</p>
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
              <label className="text-xs font-semibold text-foreground/80 uppercase tracking-wider">Constraints</label>
              <p className="text-[10px] text-muted-foreground/60 mt-0.5">Regulatory, material availability, or process constraints</p>
              <textarea
                value={constraints}
                onChange={e => setConstraints(e.target.value)}
                rows={3}
                placeholder="e.g. No lead compounds; must use solvent-cast process; Isp ≥ 250 s; no Schedule 1 precursors…"
                className="mt-1 w-full px-3 py-2 bg-background border border-border/60 rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 resize-none placeholder:text-muted-foreground/40"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground/80 uppercase tracking-wider">Additional Notes</label>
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

        <div className="border border-border/50 rounded-xl overflow-hidden">
          <button
            onClick={() => setUseExistingComp(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 bg-muted/10 hover:bg-muted/15 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-muted-foreground/60" />
              <span className="text-sm font-semibold text-foreground">Existing Composition to Optimise</span>
              <span className="text-[10px] text-muted-foreground/50 font-mono">(optional — enables physics computation)</span>
            </div>
            {useExistingComp ? <ChevronUp className="w-4 h-4 text-muted-foreground/50" /> : <ChevronDown className="w-4 h-4 text-muted-foreground/50" />}
          </button>
          {useExistingComp && (
            <div className="px-4 pb-4 pt-3 space-y-3 border-t border-border/40">
              <p className="text-[11px] text-muted-foreground/60">
                Enter an existing formulation. When components are provided, the physics engine will compute thermochemistry, burn-rate regression, and interior ballistics before the AI writes the narrative.
              </p>
              <div className="border border-border/50 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-muted/20 border-b border-border/40">
                      <th className="text-left px-3 py-2 text-[10px] font-semibold text-muted-foreground/60 uppercase">Component</th>
                      <th className="text-left px-2 py-2 text-[10px] font-semibold text-muted-foreground/60 uppercase">Role</th>
                      <th className="text-left px-2 py-2 text-[10px] font-semibold text-muted-foreground/60 uppercase">Mass %</th>
                      <th className="px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {compositionRows.map((row, i) => (
                      <tr key={i}>
                        <td className="px-2 py-1.5">
                          <input
                            value={row.component}
                            onChange={e => updateRow(i, "component", e.target.value)}
                            placeholder="e.g. Ammonium perchlorate"
                            className="w-full bg-transparent text-foreground focus:outline-none text-xs placeholder:text-muted-foreground/35"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            value={row.role}
                            onChange={e => updateRow(i, "role", e.target.value)}
                            className="bg-transparent text-foreground focus:outline-none text-xs"
                          >
                            {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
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
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={addRow} className="text-xs text-primary/70 hover:text-primary transition-colors font-medium">+ Add row</button>
                <span className={cn(
                  "text-[10px] font-mono px-2 py-0.5 rounded border",
                  fractionOk ? "text-emerald-600 border-emerald-500/30 bg-emerald-500/8" : "text-amber-600 border-amber-500/30 bg-amber-500/8"
                )}>
                  Σ = {totalFraction.toFixed(1)}%
                </span>
              </div>
            </div>
          )}
        </div>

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
            {loading ? "Running physics + AI…" : "Generate Formulations"}
          </button>
          {!canSubmit && !loading && (
            <span className="text-[11px] text-muted-foreground/50">Select a platform and objective to continue</span>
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
        <ResultsModal result={result} physics={physics} physicsPerFormulation={physicsPerFormulation} onClose={() => setShowResults(false)} />
      )}
    </div>
  );
}
