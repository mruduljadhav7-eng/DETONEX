import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface CompositionEntry {
  component: string;
  cas?: string | null;
  role: string;
  mass_fraction: number;
  notes?: string | null;
}

export interface GurneyGeometryResult {
  geometry: "cylinder" | "sphere" | "symmetric_sandwich" | "open_sandwich";
  geometryLabel: string;
  mc_ratio: number;
  alpha: number;
  v_metal_km_s: number;
  ke_metal_frac: number;
  ke_gas_frac: number;
  sqrt2EG_km_s: number;
}

interface PredictedPerformance {
  specific_impulse_s?: number | null;
  burning_rate_mm_s?: number | null;
  reference_pressure_mpa?: number | null;
  pressure_exponent_n?: number | null;
  flame_temperature_k?: number | null;
  density_g_cm3?: number | null;
  peak_chamber_pressure_mpa?: number | null;
  muzzle_velocity_m_s?: number | null;
  burn_time_s?: number | null;
  peak_thrust_n?: number | null;
  total_impulse_ns?: number | null;
  c_star_m_s?: number | null;
  confidence?: string;
}

interface SensitivityData {
  impact_j?: number | null;
  friction_n?: number | null;
  esd_mj?: number | null;
  dsc_onset_c?: number | null;
  shelf_life_years?: number | null;
  provenance?: string;
  note?: string | null;
  notes?: string | null;
}

interface PhysicsMetrics {
  isp_delivered_s?: number | null;
  [key: string]: number | null | undefined;
}

interface CorrectionBreakdown {
  combustion_efficiency_loss_pct?: number;
  two_phase_drag_loss_pct?: number;
  divergence_loss_pct?: number;
  heat_loss_pct?: number;
  total_loss_pct?: number;
  delta_isp_s?: number;
}

interface RocketTimeSeries {
  t_ms?: number[];
  pc_mpa?: number[];
  thrust_n?: number[];
  peak_thrust_n?: number | null;
  total_impulse_ns?: number | null;
  burn_time_s?: number | null;
}

interface IbTimeSeries {
  time_s?: number[];
  pressure_mpa?: number[];
  velocity_m_s?: number[];
  position_m?: number[];
}

interface PhysicsDetails {
  thermochem_provenance?: string | null;
  thermochem_note?: string | null;
  thermochem_validation_warnings?: string[] | null;
  citations?: string[];
  correction_breakdown?: CorrectionBreakdown | null;
  charge_mass_g?: number | null;
  chamber_pressure_mpa?: number | null;
  rocket_time_series?: RocketTimeSeries;
  ib_time_series?: IbTimeSeries;
}

interface ReportFormulation {
  label?: string;
  composition?: CompositionEntry[];
  grain_geometry?: string | null;
  predicted_performance?: PredictedPerformance;
  sensitivity?: { impact_j?: number | null; friction_n?: number | null; esd_mj?: number | null; notes?: string | null };
  stability?: { thermal_onset_c?: number | null; shelf_life_years?: number | null; storage_conditions?: string | null; degradation_notes?: string | null };
  manufacturing_considerations?: string | null;
  regulatory_notes?: string | null;
  literature_basis?: { key_references?: Array<{ citation: string; doi?: string | null; relevance: string }> };
}

interface ReportProductEntry {
  species: string;
  phase: "gas" | "condensed";
  mol_per_mol: number;
  mol_per_kg: number;
  mol_pct: number;
  mass_pct: number;
}

interface ReportEosNotes {
  equation_of_state: string;
  constant_set: string;
  alpha: number;
  beta: number;
  kappa: number;
  theta: number;
  covolume_set: string;
  temperature_corrections: string[];
  activity_model: string;
  activity_model_desc: string;
  conc_threshold: number;
  negligible_sum: number;
  condensed_correction: number;
  conv_tolerance: number;
}

interface ReportDetonation {
  D_m_per_s: number;
  P_GPa: number;
  rho_charge_g_cm3: number;
  tnt_equiv_pct: number;
  explosive_mass_frac: number;
  phi?: number | null;
  Q_blend_cal_g?: number | null;
  notes?: string | null;
  provenance?: string;
  gurney_velocity_km_s?: number | null;
  gurney_energy_kJ_g?: number | null;
  jwl?: {
    jwl_coverage_frac?: number;
    ingredient_coverage?: Array<{ name: string; mass_fraction: number; source?: string; is_detonating?: boolean }>;
  } | null;
  detonation_products?: ReportProductEntry[] | null;
  excluded_products?: string[] | null;
  eos_notes?: ReportEosNotes | null;
  hugoniot_table?: Array<{
    v_rel: number; V_cm3_g: number; P_GPa: number;
    U_s_m_s: number; U_p_m_s: number; E_kJ_kg: number; T_K: number; is_cj?: boolean;
  }> | null;
  isentrope_table?: Array<{
    v_rel: number; V_cm3_g: number; P_GPa: number; T_K: number; is_cj?: boolean;
  }> | null;
}

interface ReportPhysicsData {
  top_metrics?: PhysicsMetrics;
  sensitivity?: SensitivityData;
  physics_confidence?: number;
  details?: PhysicsDetails;
  propellant_class?: string;
  detonation?: ReportDetonation | null;
}

interface ChartSeries {
  values: number[];
  label: string;
  color: [number, number, number];
  yAxisLabel: string;
}

// ── Shared filename builder ────────────────────────────────────────────────────
// Used by both downloadFormulationPDF (save path) and the UI hover popover so
// the previewed filename always matches the file that will actually be saved.
const _AP_NAMES = new Set(["ammonium perchlorate", "ap", "nh4clo4"]);

export function buildFormulationReportFilename(opts: {
  label: string;
  docReference?: string;
  composition?: Array<{ component?: string | null }>;
  physics?: {
    detonation?: {
      jwl?: {
        ingredient_coverage?: Array<{ name: string }>;
      } | null;
    } | null;
  } | null;
}): string {
  const { label, docReference, composition, physics } = opts;
  const slug = label.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  const dateStr = new Date().toISOString().slice(0, 10);
  const refSlug = docReference
    ? docReference.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 20)
    : undefined;
  const hasAPInCoverage =
    physics?.detonation?.jwl?.ingredient_coverage?.some(
      ic => _AP_NAMES.has(ic.name.trim().toLowerCase()),
    ) ?? false;
  const hasAPInComposition = (composition ?? []).some(
    c => _AP_NAMES.has((c.component ?? "").trim().toLowerCase()),
  );
  const apSuffix = hasAPInCoverage || hasAPInComposition ? "_ap-det" : "";
  const parts = ["detonex-report", refSlug, slug, dateStr].filter(Boolean);
  return `${parts.join("-")}${apSuffix}.pdf`;
}

const BRAND_COLOR: [number, number, number] = [37, 99, 235];
const SECTION_BG: [number, number, number] = [241, 245, 249];
const SECTION_TEXT: [number, number, number] = [71, 85, 105];
const TABLE_HEAD_BG: [number, number, number] = [226, 232, 240];
const TABLE_HEAD_TEXT: [number, number, number] = [51, 65, 85];
const WARNING_COLOR: [number, number, number] = [180, 83, 9];
const DANGER_COLOR: [number, number, number] = [185, 28, 28];
const INFO_COLOR: [number, number, number] = [2, 132, 199];
const BODY_TEXT: [number, number, number] = [30, 41, 59];
const GRID_COLOR: [number, number, number] = [203, 213, 225];
const CHART_LINE_1: [number, number, number] = [37, 99, 235];
const CHART_LINE_2: [number, number, number] = [234, 88, 12];

function addSectionHeader(doc: jsPDF, label: string, y: number, pageW: number): number {
  doc.setFillColor(...SECTION_BG);
  doc.rect(14, y, pageW - 28, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...SECTION_TEXT);
  doc.text(label.toUpperCase(), 17, y + 4.8);
  return y + 10;
}

function checkPageBreak(doc: jsPDF, y: number, needed: number, pageH: number, margin = 14): number {
  if (y + needed > pageH - margin) {
    doc.addPage();
    return margin + 4;
  }
  return y;
}

function fmtAxis(v: number, decimals = 1): string {
  if (Math.abs(v) >= 10000) return `${(v / 1000).toFixed(0)}k`;
  if (Math.abs(v) >= 1000)  return `${(v / 1000).toFixed(1)}k`;
  return v.toFixed(decimals);
}

/**
 * Draw a simple two-series line chart using jsPDF drawing primitives.
 * Returns the new y position after the chart.
 */
function drawLineChart(doc: jsPDF, opts: {
  x: number;
  y: number;
  w: number;
  h: number;
  xValues: number[];
  series: ChartSeries[];
  xLabel: string;
  title: string;
}): number {
  const { x, y, w, h, xValues, series, xLabel, title } = opts;

  const padL = 18;
  const padR = series.length > 1 ? 20 : 8;
  const padT = 6;
  const padB = 14;

  const plotX = x + padL;
  const plotY = y + padT;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  // Chart background
  doc.setFillColor(248, 250, 252);
  doc.rect(x, y, w, h, "F");
  doc.setDrawColor(...GRID_COLOR);
  doc.setLineWidth(0.1);
  doc.rect(x, y, w, h, "S");

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...SECTION_TEXT);
  doc.text(title, x + w / 2, y + 4, { align: "center" });

  // Filter to only series that have data
  const activeSeries = series.filter(s => s.values.length > 0);
  if (!xValues.length || activeSeries.length === 0) return y + h + 4;

  const xMin = xValues[0];
  const xMax = xValues[xValues.length - 1];
  const xRange = xMax - xMin || 1;

  // Compute per-series y range (for active series only)
  const ranges = activeSeries.map(s => {
    const min = Math.min(...s.values);
    const max = Math.max(...s.values);
    return { min, max, range: (max - min) || 1 };
  });

  const toPlotX = (xv: number) => plotX + ((xv - xMin) / xRange) * plotW;
  const toPlotY = (yv: number, idx: number) => {
    const r = ranges[idx] ?? ranges[0];
    return plotY + plotH - ((yv - r.min) / r.range) * plotH;
  };

  // Grid lines (horizontal, 4 lines)
  const gridCount = 4;
  doc.setDrawColor(...GRID_COLOR);
  doc.setLineWidth(0.15);
  for (let g = 0; g <= gridCount; g++) {
    const gy = plotY + (g / gridCount) * plotH;
    doc.line(plotX, gy, plotX + plotW, gy);
  }

  // X axis gridlines (4)
  for (let g = 0; g <= 4; g++) {
    const gx = plotX + (g / 4) * plotW;
    doc.line(gx, plotY, gx, plotY + plotH);
  }

  // Draw axes
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.3);
  doc.line(plotX, plotY, plotX, plotY + plotH);
  doc.line(plotX, plotY + plotH, plotX + plotW, plotY + plotH);

  // Left Y-axis labels & label (first active series)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5);
  doc.setTextColor(...SECTION_TEXT);
  const s0Range = ranges[0];
  for (let g = 0; g <= gridCount; g++) {
    const val = s0Range.max - (g / gridCount) * s0Range.range;
    const gy = plotY + (g / gridCount) * plotH;
    doc.text(fmtAxis(val), plotX - 1, gy + 1, { align: "right" });
  }
  // Left axis label (rotated — jsPDF supports angle)
  doc.setFontSize(5);
  doc.setTextColor(...activeSeries[0].color);
  doc.text(activeSeries[0].yAxisLabel, x + 2, plotY + plotH / 2, { angle: 90, align: "center" });

  // Right Y-axis labels & label (second active series if present)
  if (activeSeries.length > 1 && ranges[1]) {
    const s1Range = ranges[1];
    doc.setFontSize(5.5);
    doc.setTextColor(...SECTION_TEXT);
    for (let g = 0; g <= gridCount; g++) {
      const val = s1Range.max - (g / gridCount) * s1Range.range;
      const gy = plotY + (g / gridCount) * plotH;
      doc.text(fmtAxis(val), plotX + plotW + 1, gy + 1, { align: "left" });
    }
    doc.setFontSize(5);
    doc.setTextColor(...activeSeries[1].color);
    doc.text(activeSeries[1].yAxisLabel, x + w - 2, plotY + plotH / 2, { angle: -90, align: "center" });
  }

  // X-axis labels
  doc.setFontSize(5.5);
  doc.setTextColor(...SECTION_TEXT);
  for (let g = 0; g <= 4; g++) {
    const xv = xMin + (g / 4) * xRange;
    const gx = plotX + (g / 4) * plotW;
    doc.text(fmtAxis(xv, xv < 1 ? 3 : 1), gx, plotY + plotH + 3.5, { align: "center" });
  }
  doc.setFontSize(6);
  doc.text(xLabel, plotX + plotW / 2, plotY + plotH + 8, { align: "center" });

  // Draw series lines (only active/non-empty series)
  for (let si = 0; si < activeSeries.length; si++) {
    const s = activeSeries[si];
    doc.setDrawColor(...s.color);
    doc.setLineWidth(0.5);

    for (let i = 1; i < xValues.length; i++) {
      if (i >= s.values.length) break;
      const x0 = toPlotX(xValues[i - 1]);
      const y0 = toPlotY(s.values[i - 1], si);
      const x1 = toPlotX(xValues[i]);
      const y1 = toPlotY(s.values[i], si);
      // Clamp to plot area
      if (
        x0 >= plotX && x0 <= plotX + plotW &&
        x1 >= plotX && x1 <= plotX + plotW
      ) {
        doc.line(x0, y0, x1, y1);
      }
    }
  }

  // Legend (active series only)
  const legendY = y + h - 5;
  let legendX = plotX;
  for (const s of activeSeries) {
    doc.setFillColor(...s.color);
    doc.rect(legendX, legendY - 2, 6, 2, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.setTextColor(...SECTION_TEXT);
    doc.text(s.label, legendX + 7.5, legendY - 0.5);
    legendX += doc.getTextWidth(s.label) + 14;
  }

  return y + h + 4;
}

export function downloadFormulationPDF(opts: {
  formulation: ReportFormulation;
  idx: number;
  platform?: string;
  physics?: ReportPhysicsData | null;
  docReference?: string;
  gurneyGeometryResult?: GurneyGeometryResult | null;
}): void {
  const { formulation: f, idx, platform, physics, docReference, gurneyGeometryResult } = opts;
  const label = f.label ?? `Candidate ${String.fromCharCode(65 + idx)}`;
  const perf = f.predicted_performance;
  const isPhysics = physics != null;

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  const timestamp = new Date().toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });

  // ── Header banner ────────────────────────────────────────────────────────────
  doc.setFillColor(...BRAND_COLOR);
  doc.rect(0, 0, pageW, 22, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text("Detonex", 14, 10);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(186, 210, 255);
  doc.text("Simulation Report", 14, 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(186, 210, 255);
  doc.text(timestamp, pageW - 14, 16, { align: "right" });

  // ── Formulation title ────────────────────────────────────────────────────────
  let y = 30;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...BODY_TEXT);
  doc.text(label, 14, y);
  y += 5;

  if (docReference) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...SECTION_TEXT);
    doc.text(`Reference / Doc No.: ${docReference}`, 14, y);
    y += 5;
  }

  const meta: string[] = [];
  if (platform) meta.push(`Platform: ${platform}`);
  if (perf?.confidence) meta.push(`Confidence: ${perf.confidence.replace(/_/g, " ")}`);
  if (physics?.propellant_class) meta.push(`Class: ${physics.propellant_class}`);

  if (meta.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...SECTION_TEXT);
    doc.text(meta.join("   ·   "), 14, y);
    y += 6;
  }

  if (isPhysics && physics.physics_confidence != null) {
    const pct = Math.round(physics.physics_confidence * 100);
    const barW = Math.min(60, pageW - 28);
    doc.setDrawColor(...GRID_COLOR);
    doc.setFillColor(...GRID_COLOR);
    doc.roundedRect(14, y, barW, 3, 1, 1, "FD");
    const fillColor: [number, number, number] = pct >= 70 ? [34, 197, 94] : pct >= 40 ? [234, 179, 8] : [239, 68, 68];
    doc.setFillColor(...fillColor);
    doc.roundedRect(14, y, barW * (pct / 100), 3, 1, 1, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...SECTION_TEXT);
    doc.text(`Physics confidence: ${pct}%`, 14 + barW + 3, y + 2.5);
    y += 8;
  }

  y += 2;

  // ── Composition table ────────────────────────────────────────────────────────
  if ((f.composition ?? []).length > 0) {
    y = checkPageBreak(doc, y, 20, pageH);
    y = addSectionHeader(doc, "Composition", y, pageW);

    const totalFraction = (f.composition ?? []).reduce((s, c) => s + (c.mass_fraction ?? 0), 0);
    const fractionOk = Math.abs(totalFraction - 1.0) < 0.015;

    autoTable(doc, {
      startY: y,
      head: [["Component", "CAS", "Role", "Mass %"]],
      body: (f.composition ?? []).map(c => [
        c.component + (c.notes ? `\n${c.notes}` : ""),
        c.cas ?? "—",
        c.role,
        `${((c.mass_fraction ?? 0) * 100).toFixed(1)}%`,
      ]),
      foot: [[
        { content: `Total`, colSpan: 3, styles: { fontStyle: "bold" } },
        { content: `${(totalFraction * 100).toFixed(1)}%${fractionOk ? "" : " ⚠"}`, styles: { fontStyle: "bold", textColor: fractionOk ? TABLE_HEAD_TEXT : [185, 28, 28] as [number, number, number] } },
      ]],
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9.5 },
      footStyles: { fillColor: SECTION_BG, textColor: TABLE_HEAD_TEXT, fontSize: 9.5 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 10 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto" }, 1: { cellWidth: 28, fontStyle: "italic" }, 2: { cellWidth: 32 }, 3: { cellWidth: 20, halign: "right" } },
      theme: "grid",
    });

    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

    if (f.grain_geometry) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(...SECTION_TEXT);
      doc.text(`Grain geometry: ${f.grain_geometry}`, 14, y);
      y += 5;
    }
  }

  // ── Predicted performance ────────────────────────────────────────────────────
  const tm = physics?.top_metrics ?? {};
  const hasPerfData = perf != null || Object.keys(tm).length > 0;

  if (hasPerfData) {
    y = checkPageBreak(doc, y, 20, pageH);
    y = addSectionHeader(doc, "Predicted Performance", y, pageW);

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

    autoTable(doc, {
      startY: y,
      head: [["Metric", "Value", "Method / Source"]],
      body: perfRows,
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9.5 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 10 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto" }, 1: { cellWidth: 35, halign: "right", fontStyle: "bold" }, 2: { cellWidth: 50, fontStyle: "italic", fontSize: 9 } },
      theme: "grid",
    });

    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
  }

  // ── Rocket motor performance chart ───────────────────────────────────────────
  const rts = physics?.details?.rocket_time_series;
  if (rts && (rts.t_ms?.length ?? 0) > 1) {
    const chartH = 52;
    y = checkPageBreak(doc, y, chartH + 14, pageH);
    y = addSectionHeader(doc, "Motor Performance Chart", y, pageW);

    const tSec = (rts.t_ms ?? []).map(t => t / 1000);
    const thrustVals = rts.thrust_n ?? [];
    const pressVals  = rts.pc_mpa   ?? [];

    const seriesArr: ChartSeries[] = [
      {
        values: thrustVals,
        label: "Thrust (N)",
        color: CHART_LINE_1,
        yAxisLabel: "Thrust (N)",
      },
    ];
    if (pressVals.length) {
      seriesArr.push({
        values: pressVals,
        label: "Chamber Pressure (MPa)",
        color: CHART_LINE_2,
        yAxisLabel: "Pc (MPa)",
      });
    }

    y = drawLineChart(doc, {
      x: 14,
      y,
      w: pageW - 28,
      h: chartH,
      xValues: tSec,
      series: seriesArr,
      xLabel: "Time (s)",
      title: "Thrust & Chamber Pressure vs. Time",
    });
  }

  // ── Interior ballistics chart (gun / mortar) ─────────────────────────────────
  const ibts = physics?.details?.ib_time_series;
  if (ibts && (ibts.time_s?.length ?? 0) > 1) {
    const chartH = 52;
    y = checkPageBreak(doc, y, chartH + 14, pageH);
    y = addSectionHeader(doc, "Interior Ballistics Chart", y, pageW);

    const timeVals = ibts.time_s ?? [];
    const presVals = ibts.pressure_mpa  ?? [];
    const velVals  = ibts.velocity_m_s  ?? [];

    const seriesArr: ChartSeries[] = [];
    if (presVals.length) {
      seriesArr.push({
        values: presVals,
        label: "Chamber Pressure (MPa)",
        color: CHART_LINE_1,
        yAxisLabel: "Pc (MPa)",
      });
    }
    if (velVals.length) {
      seriesArr.push({
        values: velVals,
        label: "Projectile Velocity (m/s)",
        color: CHART_LINE_2,
        yAxisLabel: "v (m/s)",
      });
    }

    if (seriesArr.length) {
      y = drawLineChart(doc, {
        x: 14,
        y,
        w: pageW - 28,
        h: chartH,
        xValues: timeVals,
        series: seriesArr,
        xLabel: "Time (s)",
        title: "Chamber Pressure & Velocity vs. Time",
      });
    }
  }

  // ── Combustion Product Distribution Table (EXPLO5-style) ─────────────────────
  const combProds = (physics as (typeof physics & { combustion_products?: ReportProductEntry[] | null }))?.combustion_products;
  const combExcl  = (physics as (typeof physics & { combustion_excluded_products?: string[] | null }))?.combustion_excluded_products;
  if (combProds && combProds.length > 0) {
    const rowsNeeded = combProds.length * 6 + 28;
    y = checkPageBreak(doc, y, rowsNeeded, pageH);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...SECTION_TEXT);
    doc.text("Combustion Products — Chamber (CEA)", 14, y);
    y += 4;

    type CPRow = [string, string, string, string];
    const cpRows: CPRow[] = combProds.map((e: ReportProductEntry): CPRow => [
      e.species + (e.phase === "condensed" ? " (s)" : ""),
      e.mol_per_kg.toFixed(2),
      e.phase === "condensed" ? "—" : e.mol_pct.toFixed(2),
      e.mass_pct.toFixed(2),
    ]);
    const cpTotalMolKg   = combProds.reduce((s: number, e: ReportProductEntry) => s + e.mol_per_kg, 0);
    const cpTotalMolPct  = combProds.filter((e: ReportProductEntry) => e.phase === "gas").reduce((s: number, e: ReportProductEntry) => s + e.mol_pct, 0);
    const cpTotalMassPct = combProds.reduce((s: number, e: ReportProductEntry) => s + e.mass_pct, 0);
    cpRows.push(["Total", cpTotalMolKg.toFixed(2), cpTotalMolPct.toFixed(2), cpTotalMassPct.toFixed(2)]);

    autoTable(doc, {
      startY: y,
      head: [["Species", "mol/kg", "Mol%", "Mass%"]],
      body: cpRows,
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontSize: 9, fontStyle: "bold" },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9, font: "courier" },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: {
        0: { cellWidth: "auto" },
        1: { cellWidth: 26, halign: "right" },
        2: { cellWidth: 20, halign: "right" },
        3: { cellWidth: 20, halign: "right" },
      },
      theme: "plain",
      didParseCell: (data) => {
        if (data.section === "body" && data.row.index === cpRows.length - 1) {
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.textColor = [100, 116, 139] as [number, number, number];
        }
        if (data.section === "body" && data.column.index === 0 &&
            String(data.cell.raw ?? "").endsWith("(s)")) {
          data.cell.styles.fontStyle = "italic";
          data.cell.styles.textColor = [100, 116, 139] as [number, number, number];
        }
      },
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 2;

    if (combExcl && combExcl.length > 0) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      const exclLine = `Trace (<0.005% mol): ${combExcl.join("; ")}`;
      const exclLines = doc.splitTextToSize(exclLine, pageW - 28);
      doc.text(exclLines, 14, y);
      y += exclLines.length * 3.5 + 2;
    }

    doc.setFont("helvetica", "italic");
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text("CEA equilibrium chamber products. Mol% gas-phase basis; condensed (s) contribute to Mass% only.", 14, y);
    y += 5;
  }

  // ── Sensitivity & Safety ─────────────────────────────────────────────────────
  const sensImpact  = physics?.sensitivity?.impact_j  ?? f.sensitivity?.impact_j;
  const sensFrict   = physics?.sensitivity?.friction_n ?? f.sensitivity?.friction_n;
  const sensEsd     = physics?.sensitivity?.esd_mj     ?? f.sensitivity?.esd_mj;
  const sensDsc     = physics?.sensitivity?.dsc_onset_c;
  const sensShelf   = physics?.sensitivity?.shelf_life_years;

  if (sensImpact != null || sensFrict != null || sensEsd != null || sensDsc != null || sensShelf != null) {
    y = checkPageBreak(doc, y, 20, pageH);
    y = addSectionHeader(doc, "Sensitivity Screening", y, pageW);

    const sensRows: [string, string, string][] = [];
    if (sensImpact != null) sensRows.push(["Impact sensitivity", `${sensImpact} J`, sensImpact < 2 ? "HIGH SENSITIVITY" : sensImpact < 10 ? "Moderate" : "Low"]);
    if (sensFrict  != null) sensRows.push(["Friction sensitivity", `${sensFrict} N`, sensFrict < 10 ? "HIGH SENSITIVITY" : sensFrict < 80 ? "Moderate" : "Low"]);
    if (sensEsd    != null) sensRows.push(["ESD sensitivity", `${sensEsd} mJ`, sensEsd < 0.1 ? "HIGH SENSITIVITY" : sensEsd < 4 ? "Moderate" : "Low"]);
    if (sensDsc    != null) sensRows.push(["DSC onset temperature", `${sensDsc} °C`, ""]);
    if (sensShelf  != null) sensRows.push(["Estimated shelf life", `${sensShelf} yr`, ""]);

    autoTable(doc, {
      startY: y,
      head: [["Parameter", "Value", "Risk Level"]],
      body: sensRows,
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9.5 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 10 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      didDrawCell: (data) => {
        if (data.column.index === 2 && data.section === "body") {
          const text = String(data.cell.raw ?? "");
          if (text.includes("HIGH")) {
            data.doc.setTextColor(...DANGER_COLOR);
          } else if (text === "Moderate") {
            data.doc.setTextColor(...WARNING_COLOR);
          }
        }
      },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto" }, 1: { cellWidth: 35, halign: "right", fontStyle: "bold" }, 2: { cellWidth: 45 } },
      theme: "grid",
    });

    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

    const sensNote = physics?.sensitivity?.note ?? f.sensitivity?.notes;
    if (sensNote) {
      y = checkPageBreak(doc, y, 10, pageH);
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(...WARNING_COLOR);
      const noteLines = doc.splitTextToSize(`Note: ${sensNote}`, pageW - 28);
      doc.text(noteLines, 14, y);
      y += noteLines.length * 4 + 3;
    }
  }

  // ── Detonation Parameters ─────────────────────────────────────────────────────
  const det = physics?.detonation;
  if (det != null) {
    y = checkPageBreak(doc, y, 20, pageH);
    y = addSectionHeader(doc, "Detonation Parameters (Chapman–Jouguet)", y, pageW);

    const detRows: [string, string][] = [
      ["CJ detonation velocity", `${(det.D_m_per_s / 1000).toFixed(3)} km/s`],
      ["CJ detonation pressure", `${det.P_GPa.toFixed(2)} GPa`],
      ["Gurney velocity \u221A2E\u2082 (\u221A2E_G)", det.gurney_velocity_km_s != null ? `${det.gurney_velocity_km_s.toFixed(3)} km/s` : "—"],
      ["Gurney energy E_G", det.gurney_energy_kJ_g != null ? `${det.gurney_energy_kJ_g.toFixed(3)} kJ/g` : "—"],
      ["TNT equivalence (pressure basis)", `${det.tnt_equiv_pct.toFixed(1)}%`],
      ["Charge density (blend TMD)", `${det.rho_charge_g_cm3.toFixed(3)} g/cm³`],
      ["HE mass fraction in blend", `${(det.explosive_mass_frac * 100).toFixed(1)} wt%`],
    ];
    if (det.phi != null)           detRows.push(["Kamlet-Jacobs φ parameter", det.phi.toFixed(4)]);
    if (det.Q_blend_cal_g != null) detRows.push(["Heat of explosion (blend)", `${det.Q_blend_cal_g.toFixed(0)} cal/g`]);
    if (det.jwl?.jwl_coverage_frac != null)
      detRows.push(["JWL blend EOS coverage", `${(det.jwl.jwl_coverage_frac * 100).toFixed(0)}%`]);

    autoTable(doc, {
      startY: y,
      body: detRows,
      bodyStyles: { textColor: BODY_TEXT, fontSize: 10 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: 90, fontStyle: "bold" }, 1: { cellWidth: "auto", halign: "right" } },
      theme: "plain",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

    // ── Gurney Geometry Analysis ──────────────────────────────────────────────
    if (gurneyGeometryResult != null) {
      const g = gurneyGeometryResult;
      y = checkPageBreak(doc, y, 30, pageH);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...SECTION_TEXT);
      doc.text("Gurney Geometry Analysis", 14, y);
      y += 4;

      const formulaStr = `Vm = sqrt(2*E_G) / sqrt(M/C + ${g.alpha.toFixed(4)})`;
      const gurneyRows: [string, string][] = [
        ["Geometry", g.geometryLabel],
        ["Metal-to-charge ratio M/C", g.mc_ratio.toFixed(3)],
        ["\u221A2E_G (Gurney velocity)", `${g.sqrt2EG_km_s.toFixed(3)} km/s`],
        ["Predicted metal velocity V\u2098", `${g.v_metal_km_s.toFixed(3)} km/s`],
        ["Energy fraction \u2192 metal (KE\u2098 / E_G)", `${(g.ke_metal_frac * 100).toFixed(1)}%`],
        ["Energy fraction \u2192 gas", `${(g.ke_gas_frac * 100).toFixed(1)}%`],
        ["Formula applied", formulaStr],
      ];

      autoTable(doc, {
        startY: y,
        body: gurneyRows,
        bodyStyles: { textColor: BODY_TEXT, fontSize: 10 },
        alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
        margin: { left: 14, right: 14 },
        columnStyles: { 0: { cellWidth: 90, fontStyle: "bold" }, 1: { cellWidth: "auto", halign: "right" } },
        theme: "plain",
      });
      y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
    }

    // ── Ingredient source provenance table (JWL blend coverage) ──────────────
    // Only rendered when per-ingredient breakdown is available so the assessor
    // can see which components used built-in database values vs. user-supplied
    // overrides. Mirrors the [DB] / [User] comment style in the exported cards.
    const coverage = det.jwl?.ingredient_coverage;
    if (coverage && coverage.length > 0) {
      y = checkPageBreak(doc, y, 14 + coverage.length * 6, pageH);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...SECTION_TEXT);
      doc.text("JWL Ingredient Source Provenance", 14, y);
      y += 4;

      type IngRow = [string, string, string];
      const covRows: IngRow[] = coverage.map((ing): IngRow => {
        const isInert = ing.is_detonating === false;
        const isUser  = !isInert && ing.source === "user";
        const isDb    = !isInert && ing.source === "database";
        const label   = isInert ? "[Inert — N/A]"
                      : isUser  ? "[User — not validated]"
                      : isDb    ? "[DB]"
                      : "[No data]";
        return [
          ing.name,
          `${(ing.mass_fraction * 100).toFixed(1)} wt%`,
          label,
        ];
      });

      autoTable(doc, {
        startY: y,
        head: [["Ingredient", "wt%", "Source"]],
        body: covRows,
        headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontSize: 9.5, fontStyle: "bold" },
        bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
        alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
        margin: { left: 14, right: 14 },
        columnStyles: {
          0: { cellWidth: "auto" },
          1: { cellWidth: 22, halign: "right" },
          2: { cellWidth: 52 },
        },
        theme: "plain",
        didParseCell: (data) => {
          // Colour the Source column: amber for user overrides, muted for inert/missing
          if (data.section === "body" && data.column.index === 2) {
            const label = String(data.cell.raw ?? "");
            if (label.startsWith("[User")) {
              data.cell.styles.textColor = WARNING_COLOR;
              data.cell.styles.fontStyle = "bold";
            } else if (label.startsWith("[Inert") || label.startsWith("[No data")) {
              data.cell.styles.textColor = [148, 163, 184] as [number, number, number];
            }
          }
        },
      });
      y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
    }

    // AP detonation-initiation footnote — check both sources independently
    const _AP_NAMES = new Set(["ammonium perchlorate", "ap", "nh4clo4"]);
    const hasAPInCoverage = det.jwl?.ingredient_coverage?.some(
      ic => _AP_NAMES.has(ic.name.trim().toLowerCase()),
    ) ?? false;
    const hasAPInComposition = (f.composition ?? []).some(
      c => _AP_NAMES.has((c.component ?? "").trim().toLowerCase()),
    );
    const blendHasAP = hasAPInCoverage || hasAPInComposition;

    if (blendHasAP) {
      const apNote =
        "AP blend \u2014 detonation-initiation scenario. The CJ velocity and pressure above are " +
        "Kamlet-Jacobs upper-bound estimates computed for the accidental initiation / sympathetic " +
        "detonation hazard-assessment scenario. In normal service, AP-composite propellants " +
        "deflagrate rather than detonate; these figures do not represent the designed burn behaviour.";
      const apLines = doc.splitTextToSize(apNote, pageW - 32);
      y = checkPageBreak(doc, y, apLines.length * 4 + 8, pageH);

      doc.setDrawColor(...INFO_COLOR);
      doc.setLineWidth(0.6);
      doc.line(14, y - 1, 14, y + apLines.length * 4 + 3);

      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(...INFO_COLOR);
      doc.text(apLines, 17, y + 1);
      y += apLines.length * 4 + 6;
    }

    if (det.notes) {
      const noteLines = doc.splitTextToSize(`Note: ${det.notes}`, pageW - 28);
      y = checkPageBreak(doc, y, noteLines.length * 4 + 3, pageH);
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(...WARNING_COLOR);
      doc.text(noteLines, 14, y);
      y += noteLines.length * 4 + 3;
    }

    // ── Detonation product distribution table ─────────────────────────────────
    if (det.detonation_products && det.detonation_products.length > 0) {
      const prods = det.detonation_products;
      const rowsNeeded = prods.length * 6 + 28;
      y = checkPageBreak(doc, y, rowsNeeded, pageH);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...SECTION_TEXT);
      doc.text("Detonation Products (BKW/Springall-Roberts)", 14, y);
      y += 4;

      type ProdRow = [string, string, string, string, string];
      const prodRows: ProdRow[] = prods.map((e): ProdRow => [
        e.species + (e.phase === "condensed" ? " (s)" : ""),
        e.mol_per_mol > 0 ? e.mol_per_mol.toFixed(4) : "—",
        e.mol_per_kg.toFixed(2),
        e.phase === "condensed" ? "—" : e.mol_pct.toFixed(2),
        e.mass_pct.toFixed(2),
      ]);
      // totals row
      const totalMolKg  = prods.reduce((s, e) => s + e.mol_per_kg, 0);
      const totalMolPct = prods.filter(e => e.phase === "gas").reduce((s, e) => s + e.mol_pct, 0);
      const totalMassPct = prods.reduce((s, e) => s + e.mass_pct, 0);
      prodRows.push(["Total", "—", totalMolKg.toFixed(2), totalMolPct.toFixed(2), totalMassPct.toFixed(2)]);

      autoTable(doc, {
        startY: y,
        head: [["Species", "mol/mol", "mol/kg", "Mol%", "Mass%"]],
        body: prodRows,
        headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontSize: 9, fontStyle: "bold" },
        bodyStyles: { textColor: BODY_TEXT, fontSize: 9, font: "courier" },
        alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
        margin: { left: 14, right: 14 },
        columnStyles: {
          0: { cellWidth: "auto" },
          1: { cellWidth: 22, halign: "right" },
          2: { cellWidth: 22, halign: "right" },
          3: { cellWidth: 18, halign: "right" },
          4: { cellWidth: 18, halign: "right" },
        },
        theme: "plain",
        didParseCell: (data) => {
          // bold/grey totals row + italic condensed
          if (data.section === "body" && data.row.index === prodRows.length - 1) {
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.textColor = [100, 116, 139] as [number, number, number];
          }
          if (data.section === "body" && data.column.index === 0 &&
              String(data.cell.raw ?? "").endsWith("(s)")) {
            data.cell.styles.fontStyle = "italic";
            data.cell.styles.textColor = [100, 116, 139] as [number, number, number];
          }
        },
      });
      y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 2;

      if (det.excluded_products && det.excluded_products.length > 0) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(7);
        doc.setTextColor(148, 163, 184);
        const exclLine = `Excluded (negligible): ${det.excluded_products.join("; ")}`;
        const exclLines = doc.splitTextToSize(exclLine, pageW - 28);
        doc.text(exclLines, 14, y);
        y += exclLines.length * 3.5 + 2;
      }

      doc.setFont("helvetica", "italic");
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text("Mol% on gas-phase basis; condensed phases (s) contribute to Mass% only.", 14, y);
      y += 5;
    }

    // ── EOS Calculation Notes ─────────────────────────────────────────────────
    if (det.eos_notes) {
      const en = det.eos_notes;
      y = checkPageBreak(doc, y, 48, pageH);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...SECTION_TEXT);
      doc.text("Calculation Notes", 14, y);
      y += 4;

      const fmtE = (v: number) =>
        v.toExponential().replace(/e([+-]?)0*(\d+)$/, "E$1$2").toUpperCase();

      const notesRows: [string, string][] = [
        ["Equation of state", en.equation_of_state],
        [
          "Constant set",
          `${en.constant_set}: Alpha=${en.alpha}, Beta=${en.beta}, Kappa=${en.kappa}, Theta=${en.theta}`,
        ],
        [
          "Covolumes set",
          `${en.covolume_set} - temperature corrections for ${en.temperature_corrections.join(", ")} covolumes`,
        ],
        [
          "Activity model",
          `${en.activity_model} - ${en.activity_model_desc} (Default)`,
        ],
        ["Products concentration threshold", `${fmtE(en.conc_threshold)} mol`],
        ["Sum of negligible products", `${fmtE(en.negligible_sum)} mol`],
        ["Correction parameter for condensed products", `${fmtE(en.condensed_correction)}`],
        ["Products convergence tolerance", `${fmtE(en.conv_tolerance)} mol`],
      ];

      autoTable(doc, {
        startY: y,
        body: notesRows,
        bodyStyles: { textColor: BODY_TEXT, fontSize: 8, font: "courier" },
        alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
        margin: { left: 14, right: 14 },
        columnStyles: {
          0: { cellWidth: 82, fontStyle: "bold", font: "helvetica" },
          1: { cellWidth: "auto" },
        },
        theme: "plain",
      });
      y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
    }

    // ── Hugoniot table (condensed — 10-row sample) ───────────────────────────
    if (det.hugoniot_table && det.hugoniot_table.length > 0) {
      const ht = det.hugoniot_table;
      // Sample evenly: always include first, CJ (last), and up to 8 intermediates
      const step = Math.max(1, Math.floor((ht.length - 1) / 9));
      const sample: typeof ht = [];
      for (let i = 0; i < ht.length - 1; i += step) sample.push(ht[i]);
      if (!sample.includes(ht[ht.length - 1])) sample.push(ht[ht.length - 1]);

      const rowsNeeded = sample.length * 6 + 22;
      y = checkPageBreak(doc, y, rowsNeeded, pageH);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...SECTION_TEXT);
      doc.text("Shock Hugoniot (Rayleigh Line)", 14, y);
      y += 4;

      type HRow = [string, string, string, string, string, string, string];
      const hugRows: HRow[] = sample.map((r): HRow => [
        r.v_rel.toFixed(4),
        r.V_cm3_g.toFixed(4),
        r.P_GPa.toFixed(3),
        r.U_s_m_s.toFixed(0),
        r.U_p_m_s.toFixed(0),
        r.E_kJ_kg.toFixed(1),
        r.T_K.toFixed(0),
      ]);

      autoTable(doc, {
        startY: y,
        head: [["V/V₀", "V (cm³/g)", "P (GPa)", "Us (m/s)", "Up (m/s)", "E (kJ/kg)", "T (K)"]],
        body: hugRows,
        headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontSize: 8, fontStyle: "bold" },
        bodyStyles: { textColor: BODY_TEXT, fontSize: 8, font: "courier" },
        alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
        margin: { left: 14, right: 14 },
        columnStyles: {
          0: { cellWidth: 18, halign: "right" },
          1: { cellWidth: 22, halign: "right" },
          2: { cellWidth: 18, halign: "right" },
          3: { cellWidth: 20, halign: "right" },
          4: { cellWidth: 20, halign: "right" },
          5: { cellWidth: 22, halign: "right" },
          6: { cellWidth: 18, halign: "right" },
        },
        theme: "plain",
        didParseCell: (data) => {
          if (data.section === "body") {
            const rowIdx = data.row.index;
            if (sample[rowIdx]?.is_cj) {
              data.cell.styles.fontStyle = "bold";
              data.cell.styles.textColor = [180, 100, 20] as [number, number, number];
            }
          }
        },
      });
      y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 2;

      doc.setFont("helvetica", "italic");
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text("D = D_CJ for all rows (Rayleigh-line constraint). Highlighted row = CJ state.", 14, y);
      y += 5;
    }

    // ── Isentrope table (condensed — 10-row sample) ───────────────────────────
    if (det.isentrope_table && det.isentrope_table.length > 0) {
      const it = det.isentrope_table;
      const step = Math.max(1, Math.floor((it.length - 1) / 9));
      const sample: typeof it = [];
      for (let i = 0; i < it.length; i += step) sample.push(it[i]);
      if (!sample.includes(it[it.length - 1])) sample.push(it[it.length - 1]);

      const rowsNeeded = sample.length * 6 + 22;
      y = checkPageBreak(doc, y, rowsNeeded, pageH);

      const eosSrc = det.jwl ? "JWL EOS" : "γ-law";
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...SECTION_TEXT);
      doc.text(`Expansion Isentrope (${eosSrc})`, 14, y);
      y += 4;

      type IRow = [string, string, string, string];
      const isoRows: IRow[] = sample.map((r): IRow => [
        r.v_rel.toFixed(4),
        r.V_cm3_g.toFixed(4),
        r.P_GPa.toFixed(4),
        r.T_K.toFixed(0),
      ]);

      autoTable(doc, {
        startY: y,
        head: [["V/V₀", "V (cm³/g)", "P (GPa)", "T (K)"]],
        body: isoRows,
        headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontSize: 8, fontStyle: "bold" },
        bodyStyles: { textColor: BODY_TEXT, fontSize: 8, font: "courier" },
        alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
        margin: { left: 14, right: 14 },
        columnStyles: {
          0: { cellWidth: 20, halign: "right" },
          1: { cellWidth: 26, halign: "right" },
          2: { cellWidth: 22, halign: "right" },
          3: { cellWidth: 20, halign: "right" },
        },
        theme: "plain",
        didParseCell: (data) => {
          if (data.section === "body") {
            const rowIdx = data.row.index;
            if (sample[rowIdx]?.is_cj) {
              data.cell.styles.fontStyle = "bold";
              data.cell.styles.textColor = [180, 100, 20] as [number, number, number];
            }
          }
        },
      });
      y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 2;

      doc.setFont("helvetica", "italic");
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      doc.text(`V = v/v₀ (relative specific volume). Highlighted row = CJ state. Source: ${eosSrc}.`, 14, y);
      y += 5;
    }
  }

  // ── Stability ────────────────────────────────────────────────────────────────
  const stab = f.stability;
  if (stab && (stab.thermal_onset_c != null || stab.shelf_life_years != null || stab.storage_conditions || stab.degradation_notes)) {
    y = checkPageBreak(doc, y, 15, pageH);
    y = addSectionHeader(doc, "Chemical Stability", y, pageW);

    const stabRows: [string, string][] = [];
    if (stab.thermal_onset_c != null) stabRows.push(["DSC onset temperature", `${stab.thermal_onset_c} °C`]);
    if (stab.shelf_life_years != null) stabRows.push(["Estimated shelf life", `~${stab.shelf_life_years} yr`]);
    if (stab.storage_conditions) stabRows.push(["Storage conditions", stab.storage_conditions]);

    if (stabRows.length > 0) {
      autoTable(doc, {
        startY: y,
        body: stabRows,
        bodyStyles: { textColor: BODY_TEXT, fontSize: 10 },
        alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
        margin: { left: 14, right: 14 },
        columnStyles: { 0: { cellWidth: 60, fontStyle: "bold" }, 1: { cellWidth: "auto" } },
        theme: "plain",
      });
      y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 2;
    }

    if (stab.degradation_notes) {
      y = checkPageBreak(doc, y, 10, pageH);
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(...WARNING_COLOR);
      const lines = doc.splitTextToSize(`Degradation: ${stab.degradation_notes}`, pageW - 28);
      doc.text(lines, 14, y);
      y += lines.length * 4 + 3;
    }
  }

  // ── Manufacturing / Regulatory ────────────────────────────────────────────────
  if (f.manufacturing_considerations) {
    y = checkPageBreak(doc, y, 15, pageH);
    y = addSectionHeader(doc, "Manufacturing Considerations", y, pageW);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...BODY_TEXT);
    const mfgLines = doc.splitTextToSize(f.manufacturing_considerations, pageW - 33);
    y = checkPageBreak(doc, y, mfgLines.length * 4.5, pageH);
    doc.text(mfgLines, 19, y);
    y += mfgLines.length * 4.5 + 4;
  }

  if (f.regulatory_notes) {
    y = checkPageBreak(doc, y, 12, pageH);
    y = addSectionHeader(doc, "Regulatory Notes", y, pageW);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...DANGER_COLOR);
    const regLines = doc.splitTextToSize(f.regulatory_notes, pageW - 33);
    y = checkPageBreak(doc, y, regLines.length * 4.5, pageH);
    doc.text(regLines, 19, y);
    y += regLines.length * 4.5 + 4;
  }

  // ── Physics details / provenance ──────────────────────────────────────────────
  if (isPhysics && physics.details) {
    const d = physics.details;
    const hasProvenance = d.thermochem_provenance || d.thermochem_note || (d.citations ?? []).length > 0;

    if (hasProvenance) {
      y = checkPageBreak(doc, y, 15, pageH);
      y = addSectionHeader(doc, "Physics & Provenance", y, pageW);

      if (d.thermochem_provenance) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(...SECTION_TEXT);
        doc.text("Thermochemistry source:", 19, y);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(...BODY_TEXT);
        doc.text(d.thermochem_provenance, 65, y);
        y += 5;
      }

      if (d.thermochem_note) {
        const noteLines = doc.splitTextToSize(d.thermochem_note, pageW - 33);
        y = checkPageBreak(doc, y, noteLines.length * 4, pageH);
        doc.setFont("helvetica", "italic");
        doc.setFontSize(7.5);
        doc.setTextColor(...SECTION_TEXT);
        doc.text(noteLines, 19, y);
        y += noteLines.length * 4 + 2;
      }

      if ((d.citations ?? []).length > 0) {
        y = checkPageBreak(doc, y, 8, pageH);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(...SECTION_TEXT);
        doc.text("Citations:", 19, y);
        y += 4;
        for (const cite of d.citations!) {
          const citeLines = doc.splitTextToSize(`• ${cite}`, pageW - 35);
          y = checkPageBreak(doc, y, citeLines.length * 4, pageH);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.5);
          doc.setTextColor(...BODY_TEXT);
          doc.text(citeLines, 21, y);
          y += citeLines.length * 4 + 1;
        }
        y += 2;
      }
    }
  }

  // ── Additional section reports appendix ──────────────────────────────────────
  // Engineers who export via the toolbar Export PDF button may not know the
  // per-section PDFs exist inside the Results Modal tabs.  This short appendix
  // at the end of the combined report lists each section report and tells them
  // exactly how to access it.
  {
    const SECTION_REPORTS: Array<{ name: string; nav: string; available: boolean }> = [
      {
        name: "Detonation Analysis Report",
        nav: "Open Results → Detonation tab → Download PDF",
        available: physics?.detonation != null,
      },
      {
        name: "Rocket Performance Report",
        nav: "Open Results → Rocket Performance tab → Download PDF",
        available: isPhysics,
      },
      {
        name: "Interior Ballistics Report",
        nav: "Open Results → Interior Ballistics tab → Download PDF",
        available: isPhysics,
      },
      {
        name: "Shelf-Life & Stability Report",
        nav: "Open Results → Shelf Life tab → Download PDF",
        available: isPhysics,
      },
      {
        name: "Sensitivity & Safety Report",
        nav: "Open Results → Sensitivity tab → Download PDF",
        available: isPhysics,
      },
    ];

    y = checkPageBreak(doc, y, 12, pageH);
    y += 4;
    y = addSectionHeader(doc, "Additional Section Reports Available", y, pageW);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...BODY_TEXT);
    const introLines = doc.splitTextToSize(
      "Detailed per-section PDF reports are available directly from each tab in the Results Modal. " +
      "Each report includes full tabular data, charts, and supplementary notes not reproduced in this summary.",
      pageW - 28,
    );
    y = checkPageBreak(doc, y, introLines.length * 4.2 + 2, pageH);
    doc.text(introLines, 14, y);
    y += introLines.length * 4.2 + 4;

    for (const sr of SECTION_REPORTS) {
      y = checkPageBreak(doc, y, 10, pageH);

      // Bullet dot
      doc.setFillColor(...(sr.available ? INFO_COLOR : SECTION_TEXT));
      doc.circle(17, y - 1.2, 0.9, "F");

      // Report name
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...(sr.available ? BODY_TEXT : SECTION_TEXT));
      doc.text(sr.name, 20, y);

      // Navigation instruction
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(...SECTION_TEXT);
      doc.text(sr.nav, 20, y + 4);

      if (!sr.available) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(6.5);
        doc.setTextColor(148, 163, 184);
        doc.text("(not available for this formulation)", 20, y + 7.5);
        y += 11;
      } else {
        y += 9;
      }
    }

    y += 2;
  }

  // ── Footer on every page ──────────────────────────────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...GRID_COLOR);
    doc.line(14, pageH - 10, pageW - 14, pageH - 10);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text("Generated by Valyris Systems — for research purposes only", 14, pageH - 6);
    doc.text(`Page ${p} of ${totalPages}`, pageW - 14, pageH - 6, { align: "right" });
  }

  // ── Save ──────────────────────────────────────────────────────────────────────
  doc.save(buildFormulationReportFilename({ label, docReference, composition: f.composition, physics }));
}

// ── Accelerated Ageing Test Matrix PDF ────────────────────────────────────────

export interface TestMatrixRow {
  temp: number;
  protocols: string[];
  accelFactor: number;
  t_actual_days: number;
  t_full_days: number;
  feasible: boolean;
  equivYrs: number;
  depletionAtEnd: number;
}

export interface TestMatrixPDFOpts {
  formulationName?: string;
  docReference?: string;
  stabiliserName: string;
  ea_kJ_mol: number;
  lnA: number;
  storageTempC: number;
  targetYears: number;
  maxDays: number;
  depletionAtTarget: number;
  rows: TestMatrixRow[];
  dataConfidence?: "high" | "medium" | "low";
}

function _fmtYearsPDF(y: number): string {
  if (y < 1 / 12) return `${(y * 365.25).toFixed(0)} d`;
  if (y < 1)      return `${(y * 12).toFixed(1)} mo`;
  return `${y.toFixed(1)} yr`;
}

const _CONFIDENCE_PDF_LABEL: Record<"high" | "medium" | "low", string> = {
  high:   "High — STANAG / validated literature",
  medium: "Medium — open literature fit",
  low:    "Low — estimated / extrapolated",
};

// ── Comparison PDF export ─────────────────────────────────────────────────────

interface ComparisonDetonation {
  D_m_per_s?: number | null;
  P_GPa?: number | null;
  gurney_velocity_km_s?: number | null;
  gurney_energy_kJ_g?: number | null;
  tnt_equiv_pct?: number | null;
  rho_charge_g_cm3?: number | null;
}

export function downloadComparisonPDF(opts: {
  labelA: string;
  labelB: string;
  platform?: string;
  detonationA?: ComparisonDetonation | null;
  detonationB?: ComparisonDetonation | null;
}): void {
  const { labelA, labelB, platform, detonationA, detonationB } = opts;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const HEADER_BG: [number, number, number] = [15, 23, 42];
  const ACCENT:    [number, number, number] = [59, 130, 246];
  const BODY_C:    [number, number, number] = [30, 41, 59];
  const MUTED_C:   [number, number, number] = [100, 116, 139];
  const WIN_C:     [number, number, number] = [37, 99, 235];

  // ── Header band ───────────────────────────────────────────────────────────
  doc.setFillColor(...HEADER_BG);
  doc.rect(0, 0, pageW, 22, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text("Formulation Side-by-Side Comparison", 14, 9);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  const dateStr = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const platformLabel = platform ? ` · ${platform.replace(/_/g, " ")}` : "";
  doc.text(`Valyris Systems — Detonex${platformLabel} · ${dateStr}`, 14, 15);
  doc.text("RESTRICTED — For authorised research use only", pageW - 14, 15, { align: "right" });

  let y = 28;

  // ── Candidate header ──────────────────────────────────────────────────────
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...ACCENT);
  doc.text("A", 138, y);
  doc.text("B", 176, y);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...BODY_C);
  doc.setFontSize(9);
  // Truncate labels if needed
  const truncA = labelA.length > 22 ? labelA.slice(0, 21) + "…" : labelA;
  const truncB = labelB.length > 22 ? labelB.slice(0, 21) + "…" : labelB;
  doc.text(truncA, 138, y + 5);
  doc.text(truncB, 176, y + 5);
  y += 11;

  // ── Detonation section ────────────────────────────────────────────────────
  if (detonationA || detonationB) {
    const dA = detonationA;
    const dB = detonationB;

    // Helper to pick winner
    function winner(a: number | null | undefined, b: number | null | undefined): "a" | "b" | "tie" | null {
      if (a == null && b == null) return null;
      if (a == null) return "b";
      if (b == null) return "a";
      if (Math.abs(a - b) < 1e-9) return "tie";
      return a > b ? "a" : "b";
    }
    function fmt(v: number | null | undefined, fn: (x: number) => string): string { return v != null ? fn(v) : "—"; }

    const dRows: [string, string, string, "a" | "b" | "tie" | null][] = [
      ["CJ detonation velocity (D)",
        fmt(dA?.D_m_per_s, v => `${(v / 1000).toFixed(3)} km/s`),
        fmt(dB?.D_m_per_s, v => `${(v / 1000).toFixed(3)} km/s`),
        winner(dA?.D_m_per_s, dB?.D_m_per_s)],
      ["CJ detonation pressure (P_CJ)",
        fmt(dA?.P_GPa, v => `${v.toFixed(2)} GPa`),
        fmt(dB?.P_GPa, v => `${v.toFixed(2)} GPa`),
        winner(dA?.P_GPa, dB?.P_GPa)],
      ["√2E_G  Gurney velocity",
        fmt(dA?.gurney_velocity_km_s, v => `${v.toFixed(3)} km/s`),
        fmt(dB?.gurney_velocity_km_s, v => `${v.toFixed(3)} km/s`),
        winner(dA?.gurney_velocity_km_s, dB?.gurney_velocity_km_s)],
      ["Gurney energy (E_G)",
        fmt(dA?.gurney_energy_kJ_g, v => `${v.toFixed(3)} kJ/g`),
        fmt(dB?.gurney_energy_kJ_g, v => `${v.toFixed(3)} kJ/g`),
        winner(dA?.gurney_energy_kJ_g, dB?.gurney_energy_kJ_g)],
      ["TNT equivalence (pressure basis)",
        fmt(dA?.tnt_equiv_pct, v => `${v.toFixed(1)}%`),
        fmt(dB?.tnt_equiv_pct, v => `${v.toFixed(1)}%`),
        winner(dA?.tnt_equiv_pct, dB?.tnt_equiv_pct)],
      ["Charge density (TMD blend)",
        fmt(dA?.rho_charge_g_cm3, v => `${v.toFixed(3)} g/cm³`),
        fmt(dB?.rho_charge_g_cm3, v => `${v.toFixed(3)} g/cm³`),
        winner(dA?.rho_charge_g_cm3, dB?.rho_charge_g_cm3)],
    ].filter(r => r[1] !== "—" || r[2] !== "—") as [string, string, string, "a" | "b" | "tie" | null][];

    // Section header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED_C);
    doc.text("DETONATION (CHAPMAN–JOUGUET)", 14, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      head: [["Metric", `A — ${truncA}`, `B — ${truncB}`]],
      body: dRows.map(([label, a, b, w]) => [
        label,
        w === "a" ? `${a} ▲` : a,
        w === "b" ? `${b} ▲` : b,
      ]),
      headStyles: { fillColor: [30, 41, 59], textColor: [148, 163, 184], fontSize: 8, fontStyle: "bold" },
      bodyStyles: { textColor: BODY_C, fontSize: 9 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: {
        0: { cellWidth: 84, fontStyle: "bold" },
        1: { cellWidth: "auto", halign: "right" },
        2: { cellWidth: "auto", halign: "right" },
      },
      theme: "plain",
      didParseCell: (data) => {
        if (data.section === "body") {
          const row = dRows[data.row.index];
          const w = row?.[3];
          if (data.column.index === 1 && w === "a") {
            data.cell.styles.textColor = WIN_C;
            data.cell.styles.fontStyle = "bold";
          } else if (data.column.index === 2 && w === "b") {
            data.cell.styles.textColor = WIN_C;
            data.cell.styles.fontStyle = "bold";
          }
        }
      },
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

    // Note: Gurney formula
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7);
    doc.setTextColor(...MUTED_C);
    doc.text("√2E_G = D / √(2(γ_CJ+1))  where D = CJ detonation velocity, γ_CJ = CJ product gas adiabatic index.", 14, y);
    doc.text("▲ = higher value (better metal-driving capability / brisance).", 14, y + 4);
    y += 10;
  }

  // ── Footer ────────────────────────────────────────────────────────────────
  const pageH = doc.internal.pageSize.getHeight();
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text("Generated by Valyris Systems Detonex — for authorised research use only. Not a substitute for experimental validation.", 14, pageH - 6);
  doc.text(dateStr, pageW - 14, pageH - 6, { align: "right" });

  // ── Save ──────────────────────────────────────────────────────────────────
  const slugA = labelA.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 18);
  const slugB = labelB.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 18);
  const dateSlug = new Date().toISOString().slice(0, 10);
  doc.save(`detonex-comparison-${slugA}-vs-${slugB}-${dateSlug}.pdf`);
}

export function downloadTestMatrixPDF(opts: TestMatrixPDFOpts): void {
  const {
    formulationName,
    docReference,
    stabiliserName,
    ea_kJ_mol,
    lnA,
    storageTempC,
    targetYears,
    maxDays,
    depletionAtTarget,
    rows,
    dataConfidence,
  } = opts;

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  const timestamp = new Date().toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });

  // ── Header banner ────────────────────────────────────────────────────────────
  doc.setFillColor(...BRAND_COLOR);
  doc.rect(0, 0, pageW, 22, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text("Detonex", 14, 10);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(186, 210, 255);
  doc.text("Accelerated Ageing Test Request — STANAG 4110 Ed. 3 / MIL-PRF-10547E", 14, 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(186, 210, 255);
  doc.text(timestamp, pageW - 14, 16, { align: "right" });
  if (docReference) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(186, 210, 255);
    doc.text(`Ref: ${docReference}`, pageW - 14, 21, { align: "right" });
  }

  // ── Title ─────────────────────────────────────────────────────────────────────
  let y = 30;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...BODY_TEXT);
  doc.text("Accelerated Ageing Test Matrix", 14, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...SECTION_TEXT);
  if (formulationName) {
    doc.text(`Formulation: ${formulationName}`, 14, y);
    y += 5;
  }
  doc.text(`Stabiliser: ${stabiliserName}`, 14, y);
  y += 8;

  // ── Test Parameters ────────────────────────────────────────────────────────────
  y = addSectionHeader(doc, "Test Parameters", y, pageW);

  const paramRows: [string, string][] = [
    ...(docReference ? [["Reference / Doc No.", docReference] as [string, string]] : []),
    ...(formulationName ? [["Formulation", formulationName] as [string, string]] : []),
    ["Stabiliser", stabiliserName],
    ["Activation energy (Eₐ)", `${ea_kJ_mol.toFixed(0)} kJ mol⁻¹`],
    ["Pre-exponential factor (ln A)", lnA.toFixed(2)],
    ["Storage temperature", `${storageTempC} °C`],
    ["Target service life", `${targetYears} yr`],
    ["Maximum test duration", `${maxDays} d`],
    ["Target stabiliser depletion", `${depletionAtTarget.toFixed(1)} %`],
    ...(dataConfidence ? [["Data confidence", _CONFIDENCE_PDF_LABEL[dataConfidence]] as [string, string]] : []),
  ];

  autoTable(doc, {
    startY: y,
    body: paramRows,
    bodyStyles: { textColor: BODY_TEXT, fontSize: 10 },
    alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
    margin: { left: 14, right: 14 },
    columnStyles: {
      0: { cellWidth: 70, fontStyle: "bold", textColor: TABLE_HEAD_TEXT as [number, number, number] },
      1: { cellWidth: "auto", fontStyle: "normal" },
    },
    theme: "plain",
  });

  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // ── Equivalence note ──────────────────────────────────────────────────────────
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(...SECTION_TEXT);
  const equivNote = doc.splitTextToSize(
    `Equivalence criterion: k(T_acc) · t_acc = k(T_storage) · t_service  (Arrhenius first-order kinetics). ` +
    `Depletion computed from C(t) = C₀ · exp(−k·t). ` +
    `✓ = feasible within max duration; rows without ✓ show partial equivalence achieved in max duration.`,
    pageW - 28,
  );
  doc.text(equivNote, 14, y);
  y += equivNote.length * 4 + 6;

  // ── Test Matrix Table ─────────────────────────────────────────────────────────
  y = checkPageBreak(doc, y, 20, pageH);
  y = addSectionHeader(doc, "Test Matrix", y, pageW);

  const EMERALD: [number, number, number] = [5, 150, 105];
  const ROSE: [number, number, number]    = [225, 29, 72];
  const AMBER: [number, number, number]   = [180, 83, 9];

  const tableBody = rows.map(row => {
    const protocolStr = row.protocols.length > 0 ? row.protocols.join(", ") : "—";

    let durationStr: string;
    if (row.t_actual_days < 1) {
      durationStr = `${(row.t_actual_days * 24).toFixed(1)} h`;
    } else {
      durationStr = `${row.t_actual_days.toFixed(1)} d`;
    }
    if (!row.feasible) {
      durationStr += ` (${row.t_full_days.toFixed(0)} d needed)`;
    }

    const feasMark = row.feasible ? "✓" : "✗";

    return [
      `${row.temp} °C  ${feasMark}`,
      protocolStr,
      `${row.accelFactor.toFixed(1)}×`,
      durationStr,
      _fmtYearsPDF(row.equivYrs),
      `${row.depletionAtEnd.toFixed(1)} %`,
    ];
  });

  autoTable(doc, {
    startY: y,
    head: [["Temp", "Protocol", "Accel. Factor", "Duration", "Equiv. Storage", "Depletion"]],
    body: tableBody,
    headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9.5 },
    bodyStyles: { textColor: BODY_TEXT, fontSize: 10 },
    alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
    margin: { left: 14, right: 14 },
    columnStyles: {
      0: { cellWidth: 28, fontStyle: "bold" },
      1: { cellWidth: 40 },
      2: { cellWidth: 24, halign: "right" },
      3: { cellWidth: "auto", halign: "right" },
      4: { cellWidth: 28, halign: "right" },
      5: { cellWidth: 22, halign: "right", fontStyle: "bold" },
    },
    theme: "grid",
    didDrawCell: (data) => {
      if (data.section !== "body") return;
      if (data.column.index === 0) {
        const text = String(data.cell.raw ?? "");
        if (text.includes("✓")) data.doc.setTextColor(...EMERALD);
        else data.doc.setTextColor(...ROSE);
      }
      if (data.column.index === 5) {
        const pct = parseFloat(String(data.cell.raw ?? "0"));
        if (pct >= 80) data.doc.setTextColor(...AMBER);
      }
    },
  });

  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // ── Disclaimer ────────────────────────────────────────────────────────────────
  y = checkPageBreak(doc, y, 30, pageH);
  y = addSectionHeader(doc, "Disclaimer", y, pageW);

  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(...AMBER);
  doc.setLineWidth(0.4);
  const disclaimerText =
    "SCREENING ESTIMATES ONLY — NOT VALIDATED TEST DATA. Results are derived from a first-order single-component " +
    "Arrhenius depletion model. Real propellant formulations may exhibit multi-step degradation pathways not " +
    "captured by this model. Results do not account for moisture ingress, UV exposure, mechanical stress, or " +
    "acid-catalysed side reactions. This document must not be used as the sole basis for storage decisions or " +
    "service-life certification. Mandatory laboratory testing per STANAG 4110 Edition 3 and/or MIL-PRF-10547E " +
    "is required to confirm accelerated ageing equivalence before operational deployment. The model uncertainty " +
    "is typically ±30 % for extrapolation beyond calibration data range.";
  const disclaimerLines = doc.splitTextToSize(disclaimerText, pageW - 36);
  const boxH = disclaimerLines.length * 4.5 + 8;
  doc.rect(14, y, pageW - 28, boxH, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...AMBER);
  doc.text("⚠  IMPORTANT", 20, y + 5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(92, 64, 8);
  doc.text(disclaimerLines, 20, y + 10);
  y += boxH + 6;

  // ── Standards reference ───────────────────────────────────────────────────────
  y = checkPageBreak(doc, y, 20, pageH);
  y = addSectionHeader(doc, "Standards Referenced", y, pageW);

  const stdRows: [string, string][] = [
    ["STANAG 4110 Ed. 3", "Explosives — Thermal Stability Requirements and Tests for Munitions"],
    ["MIL-PRF-10547E", "Propellants, Solid: General Specification for"],
    ["NATO AOP-48 Ed. 2", "Explosives Safety Principles for the Evaluation of Munitions"],
  ];

  autoTable(doc, {
    startY: y,
    body: stdRows,
    bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
    alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
    margin: { left: 14, right: 14 },
    columnStyles: {
      0: { cellWidth: 48, fontStyle: "bold", textColor: BRAND_COLOR as [number, number, number] },
      1: { cellWidth: "auto" },
    },
    theme: "plain",
  });

  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

  // ── Footer (and repeat header ref) on every page ─────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    if (p > 1 && docReference) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(186, 210, 255);
      doc.text(`Ref: ${docReference}`, pageW - 14, 21, { align: "right" });
    }

    doc.setDrawColor(...GRID_COLOR);
    doc.line(14, pageH - 10, pageW - 14, pageH - 10);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text("Generated by Valyris Systems — for research purposes only. STANAG 4110 Ed. 3 / MIL-PRF-10547E.", 14, pageH - 6);
    doc.text(`Page ${p} of ${totalPages}`, pageW - 14, pageH - 6, { align: "right" });
  }

  // ── Save ──────────────────────────────────────────────────────────────────────
  const stabSlug = stabiliserName.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  const formSlug = formulationName
    ? formulationName.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 30)
    : null;
  const refSlug = docReference
    ? docReference.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 20)
    : null;
  const dateStr = new Date().toISOString().slice(0, 10);
  const filenameParts = ["detonex-ageing-test-matrix", refSlug, formSlug, stabSlug, dateStr].filter(Boolean);
  doc.save(`${filenameParts.join("-")}.pdf`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Per-section detailed PDF reports
// ─────────────────────────────────────────────────────────────────────────────

/** Build a section-scoped filename: detonex-<section>-<label-slug>-<date>.pdf */
export function buildSectionReportFilename(section: string, label: string): string {
  const slug  = label.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 30);
  const date  = new Date().toISOString().slice(0, 10);
  return `detonex-${section}-${slug}-${date}.pdf`;
}

// ── Shared header/footer helpers (section PDFs) ───────────────────────────────
function _sectionPDFHeader(doc: jsPDF, title: string, subtitle: string, label: string, platform?: string): void {
  const pageW = doc.internal.pageSize.getWidth();
  const timestamp = new Date().toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
  doc.setFillColor(...BRAND_COLOR);
  doc.rect(0, 0, pageW, 22, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text("Detonex", 14, 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(186, 210, 255);
  doc.text(subtitle, 14, 16);
  doc.setFontSize(7.5);
  doc.text(timestamp, pageW - 14, 16, { align: "right" });

  let y = 30;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...BODY_TEXT);
  doc.text(label, 14, y);
  y += 5;

  const meta: string[] = [];
  if (platform) meta.push(`Platform: ${platform.replace(/_/g, " ")}`);
  if (meta.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...SECTION_TEXT);
    doc.text(meta.join("  ·  "), 14, y);
    y += 4;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...BODY_TEXT);
  doc.text(title, 14, y + 4);
}

function _sectionPDFFooter(doc: jsPDF): void {
  const pageW  = doc.internal.pageSize.getWidth();
  const pageH  = doc.internal.pageSize.getHeight();
  const total  = doc.getNumberOfPages();
  const dateStr = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setDrawColor(...GRID_COLOR);
    doc.setLineWidth(0.2);
    doc.line(14, pageH - 10, pageW - 14, pageH - 10);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text("Generated by Valyris Systems Detonex — RESTRICTED. For authorised research use only.", 14, pageH - 6);
    doc.text(`${dateStr}   Page ${p} of ${total}`, pageW - 14, pageH - 6, { align: "right" });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Rocket Performance
// ─────────────────────────────────────────────────────────────────────────────

export interface RocketPerformancePDFOpts {
  label: string;
  platform?: string;
  perf?: {
    specific_impulse_s?: number | null;
    c_star_m_s?: number | null;
    flame_temperature_k?: number | null;
    density_g_cm3?: number | null;
    confidence?: string;
  } | null;
  topMetrics?: Record<string, number | null | undefined> | null;
  correctionBreakdown?: {
    combustion_efficiency_loss_pct?: number;
    two_phase_drag_loss_pct?: number;
    divergence_loss_pct?: number;
    heat_loss_pct?: number;
    total_loss_pct?: number;
    delta_isp_s?: number;
    combustion_efficiency?: number;
    nozzle_expansion_ratio?: number;
  } | null;
  rocketTimeSeries?: {
    t_ms?: number[];
    pc_mpa?: number[];
    thrust_n?: number[];
    peak_thrust_n?: number | null;
    total_impulse_ns?: number | null;
    burn_time_s?: number | null;
  } | null;
  ispOfCurve?: {
    curve: Array<{ of_ratio: number; isp_s: number }>;
    current_of?: number | null;
    optimal_of?: number | null;
    optimal_isp_s?: number | null;
    propellant_class?: string | null;
  } | null;
  nozzleStations?: {
    chamber: { P_MPa?: number | null; T_K?: number | null; gamma?: number | null; Cp_kJ_kgK?: number | null; sonic_vel_m_s?: number | null; MW?: number | null };
    throat:  { P_MPa?: number | null; T_K?: number | null; mach?: number | null; sonic_vel_m_s?: number | null };
    exit:    { P_MPa?: number | null; T_K?: number | null; mach?: number | null };
    performance: {
      c_star_m_s?: number | null;
      CF_vac?: number | null;
      CF_sl?: number | null;
      Isp_vac_s?: number | null;
      Isp_sl_s?: number | null;
      expansion_ratio?: number | null;
    };
  } | null;
  combustionProducts?: Array<{ species: string; phase: string; mol_pct: number; mass_pct: number }> | null;
  physicsConfidence?: number | null;
}

export function downloadRocketPerformancePDF(opts: RocketPerformancePDFOpts): void {
  const { label, platform, perf, topMetrics: tm, correctionBreakdown: cb,
          rocketTimeSeries: rts, ispOfCurve, nozzleStations, combustionProducts,
          physicsConfidence } = opts;

  const doc   = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  _sectionPDFHeader(doc, "Rocket Performance Report", "CEA Equilibrium Thermochemistry & Sutton Nozzle Analysis", label, platform);
  let y = 52;

  // ── Key performance metrics ──────────────────────────────────────────────
  y = checkPageBreak(doc, y, 20, pageH);
  y = addSectionHeader(doc, "Key Performance Metrics", y, pageW);

  const ispVac   = (tm?.specific_impulse_s   ?? perf?.specific_impulse_s)   as number | null | undefined;
  const ispDel   = (tm?.isp_delivered_s)                                     as number | null | undefined;
  const ispSL    = (tm?.isp_sl_s)                                             as number | null | undefined;
  const cstar    = (tm?.c_star_m_s           ?? perf?.c_star_m_s)            as number | null | undefined;
  const Tf       = (tm?.flame_temperature_k  ?? perf?.flame_temperature_k)   as number | null | undefined;
  const rho      = (tm?.density_g_cm3        ?? perf?.density_g_cm3)         as number | null | undefined;

  const metricsRows: [string, string, string][] = [];
  if (ispVac   != null) metricsRows.push(["Isp (vacuum, theoretical)",      `${ispVac.toFixed(0)} s`,    "CEA equilibrium flow"]);
  if (ispDel   != null) metricsRows.push(["Isp (delivered)",                `${ispDel.toFixed(0)} s`,    "Sutton corrections (ηc, 2-phase, divergence, heat)"]);
  if (ispSL    != null) metricsRows.push(["Isp (sea-level)",                `${ispSL.toFixed(0)} s`,     "CEA optimum expansion"]);
  if (nozzleStations?.performance?.Isp_vac_s != null)
    metricsRows.push(["Isp (vac, nozzle stations)",   `${nozzleStations.performance.Isp_vac_s.toFixed(0)} s`, "1-D nozzle stations"]);
  if (nozzleStations?.performance?.Isp_sl_s  != null)
    metricsRows.push(["Isp (SL, nozzle stations)",    `${nozzleStations.performance.Isp_sl_s.toFixed(0)} s`,  "1-D nozzle stations"]);
  if (cstar    != null) metricsRows.push(["c* (characteristic velocity)",   `${cstar.toFixed(0)} m/s`,   "CEA-based"]);
  if (nozzleStations?.performance?.CF_vac != null)
    metricsRows.push(["C_F (vacuum thrust coefficient)", nozzleStations.performance.CF_vac.toFixed(4), "1-D nozzle stations"]);
  if (nozzleStations?.performance?.expansion_ratio != null)
    metricsRows.push(["Nozzle expansion ratio ε",     nozzleStations.performance.expansion_ratio.toFixed(2), "1-D nozzle stations"]);
  if (Tf       != null) metricsRows.push(["Flame temperature (Tc)",         `${Tf.toFixed(0)} K`,        "CEA equilibrium"]);
  if (rho      != null) metricsRows.push(["Propellant density",             `${rho.toFixed(3)} g/cm³`,   "Theoretical maximum density"]);
  if (physicsConfidence != null)
    metricsRows.push(["Physics confidence",             `${Math.round(physicsConfidence * 100)} %`,  "Engine calibration score"]);

  if (metricsRows.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [["Metric", "Value", "Method / Source"]],
      body: metricsRows,
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9.5 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto" }, 1: { cellWidth: 36, halign: "right", fontStyle: "bold" }, 2: { cellWidth: 56, fontStyle: "italic", fontSize: 8.5 } },
      theme: "grid",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── Correction breakdown ─────────────────────────────────────────────────
  if (cb) {
    y = checkPageBreak(doc, y, 32, pageH);
    y = addSectionHeader(doc, "Delivered Isp Correction Breakdown (Sutton RPE §3)", y, pageW);

    const cbRows: [string, string][] = [];
    if (cb.combustion_efficiency        != null) cbRows.push(["Combustion efficiency (ηc)",    `${(cb.combustion_efficiency * 100).toFixed(1)} %`]);
    if (cb.combustion_efficiency_loss_pct != null) cbRows.push(["  → Isp loss (combustion)",  `−${cb.combustion_efficiency_loss_pct.toFixed(1)} %`]);
    if (cb.two_phase_drag_loss_pct      != null) cbRows.push(["  → Isp loss (two-phase Al₂O₃ drag)", `−${cb.two_phase_drag_loss_pct.toFixed(1)} %`]);
    if (cb.divergence_loss_pct          != null) cbRows.push(["  → Isp loss (nozzle divergence)",     `−${cb.divergence_loss_pct.toFixed(1)} %`]);
    if (cb.heat_loss_pct                != null) cbRows.push(["  → Isp loss (wall heat)",             `−${cb.heat_loss_pct.toFixed(1)} %`]);
    if (cb.total_loss_pct               != null) cbRows.push(["Total loss",                           `−${cb.total_loss_pct.toFixed(1)} %`]);
    if (cb.delta_isp_s                  != null) cbRows.push(["ΔIsp (theoretical → delivered)",       `${cb.delta_isp_s.toFixed(1)} s`]);
    if (cb.nozzle_expansion_ratio       != null) cbRows.push(["Nozzle expansion ratio used",          cb.nozzle_expansion_ratio.toFixed(2)]);

    autoTable(doc, {
      startY: y,
      body: cbRows,
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto", fontStyle: "bold", textColor: TABLE_HEAD_TEXT as [number, number, number] }, 1: { cellWidth: 40, halign: "right" } },
      theme: "plain",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── Thrust–time chart ────────────────────────────────────────────────────
  if (rts && (rts.t_ms?.length ?? 0) > 1) {
    const chartH = 52;
    y = checkPageBreak(doc, y, chartH + 14, pageH);
    y = addSectionHeader(doc, "Thrust & Chamber Pressure vs. Time", y, pageW);

    const tSec = (rts.t_ms ?? []).map(t => t / 1000);
    const series: ChartSeries[] = [
      { values: rts.thrust_n ?? [], label: "Thrust (N)", color: CHART_LINE_1, yAxisLabel: "Thrust (N)" },
    ];
    if ((rts.pc_mpa ?? []).length > 0)
      series.push({ values: rts.pc_mpa!, label: "Pc (MPa)", color: CHART_LINE_2, yAxisLabel: "Pc (MPa)" });

    y = drawLineChart(doc, { x: 14, y, w: pageW - 28, h: chartH, xValues: tSec, series, xLabel: "Time (s)", title: "" });

    if (rts.peak_thrust_n != null || rts.total_impulse_ns != null || rts.burn_time_s != null) {
      const motorMeta: string[] = [];
      if (rts.peak_thrust_n   != null) motorMeta.push(`Peak thrust: ${rts.peak_thrust_n.toFixed(0)} N`);
      if (rts.total_impulse_ns != null) motorMeta.push(`Total impulse: ${rts.total_impulse_ns.toFixed(0)} N·s`);
      if (rts.burn_time_s     != null) motorMeta.push(`Burn time: ${rts.burn_time_s.toFixed(3)} s`);
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(...SECTION_TEXT);
      doc.text(motorMeta.join("   ·   "), 14, y);
      y += 6;
    }
  }

  // ── Isp–O/F curve ────────────────────────────────────────────────────────
  if (ispOfCurve && ispOfCurve.curve.length > 1) {
    const chartH = 48;
    y = checkPageBreak(doc, y, chartH + 14, pageH);
    y = addSectionHeader(doc, "Isp vs. O/F Ratio", y, pageW);

    const ofVals  = ispOfCurve.curve.map(pt => pt.of_ratio);
    const ispVals = ispOfCurve.curve.map(pt => pt.isp_s);
    y = drawLineChart(doc, {
      x: 14, y, w: pageW - 28, h: chartH,
      xValues: ofVals,
      series: [{ values: ispVals, label: "Isp (s)", color: CHART_LINE_1, yAxisLabel: "Isp (s)" }],
      xLabel: "O/F Ratio",
      title: ispOfCurve.propellant_class ? `Propellant class: ${ispOfCurve.propellant_class}` : "",
    });
    if (ispOfCurve.optimal_of != null || ispOfCurve.current_of != null) {
      const ofMeta: string[] = [];
      if (ispOfCurve.optimal_of  != null) ofMeta.push(`Optimal O/F: ${ispOfCurve.optimal_of.toFixed(2)}`);
      if (ispOfCurve.optimal_isp_s != null) ofMeta.push(`Optimal Isp: ${ispOfCurve.optimal_isp_s.toFixed(0)} s`);
      if (ispOfCurve.current_of  != null) ofMeta.push(`Current O/F: ${ispOfCurve.current_of.toFixed(2)}`);
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(...SECTION_TEXT);
      doc.text(ofMeta.join("   ·   "), 14, y);
      y += 6;
    }
  }

  // ── Nozzle stations ──────────────────────────────────────────────────────
  if (nozzleStations) {
    y = checkPageBreak(doc, y, 40, pageH);
    y = addSectionHeader(doc, "Nozzle Station Properties (1-D Isentropic)", y, pageW);

    const nsRows: [string, string, string, string][] = [
      ["Parameter", "Chamber", "Throat", "Exit"],
    ];
    const ns = nozzleStations;
    const fmtV = (v: number | null | undefined, d = 2) => v != null ? v.toFixed(d) : "—";
    const stRows: [string, string, string, string][] = [
      ["P (MPa)",          fmtV(ns.chamber.P_MPa, 3), fmtV(ns.throat.P_MPa, 3), fmtV(ns.exit.P_MPa, 3)],
      ["T (K)",            fmtV(ns.chamber.T_K, 0),   "—",                       fmtV(ns.exit.T_K, 0)],
      ["Mach",             "—",                        fmtV(ns.throat.mach, 3),   fmtV(ns.exit.mach, 3)],
      ["Sonic vel. (m/s)", fmtV(ns.chamber.sonic_vel_m_s, 0), fmtV(ns.throat.sonic_vel_m_s, 0), "—"],
      ["γ (adiabatic idx)","—",                        "—",                       fmtV(ns.chamber.gamma, 4)],
      ["Cp (kJ/kg·K)",     fmtV(ns.chamber.Cp_kJ_kgK, 4), "—",                  "—"],
      ["MW (g/mol)",       fmtV(ns.chamber.MW, 2),    "—",                       "—"],
    ];
    autoTable(doc, {
      startY: y,
      head: [nsRows[0]],
      body: stRows,
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto", fontStyle: "bold" }, 1: { cellWidth: 28, halign: "right" }, 2: { cellWidth: 28, halign: "right" }, 3: { cellWidth: 28, halign: "right" } },
      theme: "grid",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── Combustion product table ──────────────────────────────────────────────
  if (combustionProducts && combustionProducts.length > 0) {
    y = checkPageBreak(doc, y, 20, pageH);
    y = addSectionHeader(doc, "Combustion Products (CEA Chamber Equilibrium)", y, pageW);

    autoTable(doc, {
      startY: y,
      head: [["Species", "Phase", "Mol %", "Mass %"]],
      body: combustionProducts.map(p => [
        p.species,
        p.phase,
        p.mol_pct.toFixed(2),
        p.mass_pct.toFixed(2),
      ]),
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto", fontStyle: "bold" }, 1: { cellWidth: 22 }, 2: { cellWidth: 22, halign: "right" }, 3: { cellWidth: 22, halign: "right" } },
      theme: "grid",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── Validity note ────────────────────────────────────────────────────────
  y = checkPageBreak(doc, y, 18, pageH);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(...SECTION_TEXT);
  const note = doc.splitTextToSize(
    "Validity: single-phase equilibrium flow, P_c 0.1–20 MPa, O/F 0.5–12. Non-equilibrium delivered-Isp corrections per Sutton RPE §3 (combustion efficiency, two-phase Al₂O₃ drag, nozzle divergence, wall heat loss). Not a substitute for hot-fire test data.",
    pageW - 28,
  );
  doc.text(note, 14, y);

  _sectionPDFFooter(doc);
  doc.save(buildSectionReportFilename("rocket", label));
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Interior Ballistics
// ─────────────────────────────────────────────────────────────────────────────

export interface InteriorBallisticsPDFOpts {
  label: string;
  platform?: string;
  perf?: {
    burning_rate_mm_s?: number | null;
    reference_pressure_mpa?: number | null;
    pressure_exponent_n?: number | null;
    peak_chamber_pressure_mpa?: number | null;
    burn_time_s?: number | null;
    peak_thrust_n?: number | null;
    total_impulse_ns?: number | null;
    muzzle_velocity_m_s?: number | null;
  } | null;
  regressionCoefficients?: {
    a?: number;
    n?: number;
    r2?: number;
    law_form?: string;
    reference?: string;
  } | null;
  referenceLaw?: {
    a: number;
    n: number;
    label: string;
    pressure_min_mpa?: number | null;
    pressure_max_mpa?: number | null;
    citation?: string | null;
  } | null;
  rocketTimeSeries?: {
    t_ms?: number[];
    pc_mpa?: number[];
    thrust_n?: number[];
    peak_thrust_n?: number | null;
    total_impulse_ns?: number | null;
    burn_time_s?: number | null;
  } | null;
  ibTimeSeries?: {
    time_s?: number[];
    pressure_mpa?: number[];
    velocity_m_s?: number[];
    position_m?: number[];
  } | null;
  grainProfile?: {
    geometry_type?: string;
    burn_classification?: string;
    web_thickness_mm?: number;
    Ab_initial_cm2?: number;
    Ab_final_cm2?: number;
    Kn_initial?: number | null;
    Kn_final?: number | null;
    outer_diameter_mm?: number | null;
    port_diameter_mm?: number | null;
    segment_length_mm?: number | null;
    n_segments?: number | null;
    n_fins?: number | null;
    n_star_points?: number | null;
    provenance?: string;
  } | null;
  chargeMassG?: number | null;
  chamberPressureMpa?: number | null;
  ibAssumptions?: string[] | null;
}

export function downloadInteriorBallisticsPDF(opts: InteriorBallisticsPDFOpts): void {
  const { label, platform, perf, regressionCoefficients: rc, referenceLaw: rl,
          rocketTimeSeries: rts, ibTimeSeries: ibts, grainProfile: gp,
          chargeMassG, chamberPressureMpa, ibAssumptions } = opts;

  const doc   = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  _sectionPDFHeader(doc, "Interior Ballistics Report", "Noble–Abel EOS · Vieille Regression · 0-D Quasi-Steady Model", label, platform);
  let y = 52;

  // ── Key IB metrics ───────────────────────────────────────────────────────
  y = checkPageBreak(doc, y, 20, pageH);
  y = addSectionHeader(doc, "Key Interior Ballistics Metrics", y, pageW);

  const metRows: [string, string, string][] = [];
  if (perf?.burning_rate_mm_s       != null) metRows.push(["Burn rate (r @ P_ref)",       `${perf.burning_rate_mm_s.toFixed(2)} mm/s`, "Vieille's law r = a·P^n"]);
  if (perf?.reference_pressure_mpa  != null) metRows.push(["Reference pressure",          `${perf.reference_pressure_mpa.toFixed(1)} MPa`, ""]);
  if (perf?.pressure_exponent_n     != null) metRows.push(["Pressure exponent n",         perf.pressure_exponent_n.toFixed(3), "Vieille's law; n < 0.4 preferred"]);
  if (perf?.peak_chamber_pressure_mpa != null) metRows.push(["Peak chamber pressure",     `${perf.peak_chamber_pressure_mpa.toFixed(1)} MPa`, "0-D interior ballistics"]);
  if (perf?.burn_time_s             != null) metRows.push(["Burn time",                   `${perf.burn_time_s.toFixed(4)} s`, "0-D interior ballistics"]);
  if (perf?.peak_thrust_n           != null) metRows.push(["Peak thrust",                 `${perf.peak_thrust_n.toFixed(0)} N`, "0-D quasi-steady"]);
  if (perf?.total_impulse_ns        != null) metRows.push(["Total impulse",               `${perf.total_impulse_ns.toFixed(0)} N·s`, "∫F dt over full burn"]);
  if (perf?.muzzle_velocity_m_s     != null) metRows.push(["Muzzle velocity",             `${perf.muzzle_velocity_m_s.toFixed(0)} m/s`, "0-D gun ballistics"]);
  if (chargeMassG                   != null) metRows.push(["Propellant charge mass",      `${chargeMassG.toFixed(1)} g`, ""]);
  if (chamberPressureMpa            != null) metRows.push(["Nominal chamber pressure",    `${chamberPressureMpa.toFixed(1)} MPa`, ""]);

  if (metRows.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [["Metric", "Value", "Notes"]],
      body: metRows,
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9.5 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto" }, 1: { cellWidth: 38, halign: "right", fontStyle: "bold" }, 2: { cellWidth: 56, fontStyle: "italic", fontSize: 8.5 } },
      theme: "grid",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── Vieille / regression coefficients ───────────────────────────────────
  if (rc || rl) {
    y = checkPageBreak(doc, y, 28, pageH);
    y = addSectionHeader(doc, "Burn Rate Law (Vieille r = a·Pⁿ)", y, pageW);

    const coefRows: [string, string][] = [];
    if (rc?.a         != null) coefRows.push(["Coefficient a (engine-computed)", rc.a.toExponential(4)]);
    if (rc?.n         != null) coefRows.push(["Exponent n (engine-computed)",    rc.n.toFixed(4)]);
    if (rc?.r2        != null) coefRows.push(["R² (regression fit)",             rc.r2.toFixed(4)]);
    if (rc?.law_form)          coefRows.push(["Law form",                        rc.law_form]);
    if (rc?.reference)         coefRows.push(["Reference",                       rc.reference]);
    if (rl) {
      coefRows.push(["— Literature reference law —", ""]);
      coefRows.push(["Reference a",  rl.a.toExponential(4)]);
      coefRows.push(["Reference n",  rl.n.toFixed(4)]);
      coefRows.push(["Reference label", rl.label]);
      if (rl.pressure_min_mpa != null && rl.pressure_max_mpa != null)
        coefRows.push(["Valid pressure range", `${rl.pressure_min_mpa.toFixed(1)}–${rl.pressure_max_mpa.toFixed(1)} MPa`]);
      if (rl.citation) coefRows.push(["Citation", rl.citation]);
    }
    autoTable(doc, {
      startY: y,
      body: coefRows,
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto", fontStyle: "bold", textColor: TABLE_HEAD_TEXT as [number, number, number] }, 1: { cellWidth: 60, halign: "right" } },
      theme: "plain",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── Rocket motor time-series chart ───────────────────────────────────────
  if (rts && (rts.t_ms?.length ?? 0) > 1) {
    const chartH = 50;
    y = checkPageBreak(doc, y, chartH + 14, pageH);
    y = addSectionHeader(doc, "Thrust & Chamber Pressure vs. Time", y, pageW);

    const tSec   = (rts.t_ms ?? []).map(t => t / 1000);
    const series: ChartSeries[] = [
      { values: rts.thrust_n ?? [], label: "Thrust (N)", color: CHART_LINE_1, yAxisLabel: "Thrust (N)" },
    ];
    if ((rts.pc_mpa ?? []).length > 0)
      series.push({ values: rts.pc_mpa!, label: "Pc (MPa)", color: CHART_LINE_2, yAxisLabel: "Pc (MPa)" });
    y = drawLineChart(doc, { x: 14, y, w: pageW - 28, h: chartH, xValues: tSec, series, xLabel: "Time (s)", title: "" });
  }

  // ── IB time-series chart (gun/mortar) ────────────────────────────────────
  if (ibts && (ibts.time_s?.length ?? 0) > 1) {
    const chartH = 50;
    y = checkPageBreak(doc, y, chartH + 14, pageH);
    y = addSectionHeader(doc, "Interior Ballistics: P & Velocity vs. Time", y, pageW);

    const series: ChartSeries[] = [];
    if ((ibts.pressure_mpa ?? []).length > 0)
      series.push({ values: ibts.pressure_mpa!, label: "Pc (MPa)", color: CHART_LINE_1, yAxisLabel: "Pc (MPa)" });
    if ((ibts.velocity_m_s ?? []).length > 0)
      series.push({ values: ibts.velocity_m_s!, label: "v (m/s)", color: CHART_LINE_2, yAxisLabel: "v (m/s)" });
    if (series.length > 0)
      y = drawLineChart(doc, { x: 14, y, w: pageW - 28, h: chartH, xValues: ibts.time_s!, series, xLabel: "Time (s)", title: "" });
  }

  // ── Grain profile ────────────────────────────────────────────────────────
  if (gp) {
    y = checkPageBreak(doc, y, 32, pageH);
    y = addSectionHeader(doc, "Grain Profile", y, pageW);

    const gpRows: [string, string][] = [];
    if (gp.geometry_type)        gpRows.push(["Geometry type",          gp.geometry_type]);
    if (gp.burn_classification)  gpRows.push(["Burn classification",    gp.burn_classification]);
    if (gp.web_thickness_mm      != null) gpRows.push(["Web thickness",  `${gp.web_thickness_mm.toFixed(2)} mm`]);
    if (gp.Ab_initial_cm2        != null) gpRows.push(["A_b initial",    `${gp.Ab_initial_cm2.toFixed(2)} cm²`]);
    if (gp.Ab_final_cm2          != null) gpRows.push(["A_b final",      `${gp.Ab_final_cm2.toFixed(2)} cm²`]);
    if (gp.Kn_initial            != null) gpRows.push(["K_n initial",    gp.Kn_initial.toFixed(1)]);
    if (gp.Kn_final              != null) gpRows.push(["K_n final",      gp.Kn_final.toFixed(1)]);
    if (gp.outer_diameter_mm     != null) gpRows.push(["Outer diameter", `${gp.outer_diameter_mm.toFixed(1)} mm`]);
    if (gp.port_diameter_mm      != null) gpRows.push(["Port diameter",  `${gp.port_diameter_mm.toFixed(1)} mm`]);
    if (gp.segment_length_mm     != null) gpRows.push(["Segment length", `${gp.segment_length_mm.toFixed(1)} mm`]);
    if (gp.n_segments            != null) gpRows.push(["Segments",       String(gp.n_segments)]);
    if (gp.n_fins                != null) gpRows.push(["Fins",           String(gp.n_fins)]);
    if (gp.n_star_points         != null) gpRows.push(["Star points",    String(gp.n_star_points)]);
    if (gp.provenance)                    gpRows.push(["Source",         gp.provenance]);

    autoTable(doc, {
      startY: y,
      body: gpRows,
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto", fontStyle: "bold", textColor: TABLE_HEAD_TEXT as [number, number, number] }, 1: { cellWidth: 50, halign: "right" } },
      theme: "plain",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── IB assumptions ───────────────────────────────────────────────────────
  if (ibAssumptions && ibAssumptions.length > 0) {
    y = checkPageBreak(doc, y, 14, pageH);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...SECTION_TEXT);
    doc.text("Model assumptions:", 14, y);
    y += 4;
    ibAssumptions.forEach(a => {
      const lines = doc.splitTextToSize(`• ${a}`, pageW - 28);
      doc.text(lines, 14, y);
      y += lines.length * 3.5;
    });
    y += 3;
  }

  // ── Validity note ────────────────────────────────────────────────────────
  y = checkPageBreak(doc, y, 14, pageH);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(...SECTION_TEXT);
  const note = doc.splitTextToSize(
    "Quasi-steady 0-D model (Noble–Abel EOS). Does not capture ignition transient, erosive burning > 15 %, or combustion instability. Validate with closed-bomb and strand-burner tests before use.",
    pageW - 28,
  );
  doc.text(note, 14, y);

  _sectionPDFFooter(doc);
  doc.save(buildSectionReportFilename("ib", label));
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Detonation
// ─────────────────────────────────────────────────────────────────────────────

export interface DetonationSectionPDFOpts {
  label: string;
  platform?: string;
  detonation: {
    D_m_per_s: number;
    P_GPa: number;
    rho_charge_g_cm3: number;
    tnt_equiv_pct: number;
    explosive_mass_frac: number;
    t_cj_k?: number | null;
    gurney_velocity_km_s?: number | null;
    gurney_energy_kJ_g?: number | null;
    u_p_m_per_s?: number | null;
    c_J_m_per_s?: number | null;
    rho_products_g_cm3?: number | null;
    V_products_cm3_g?: number | null;
    gamma_CJ?: number | null;
    gas_volume_STP_dm3_kg?: number | null;
    oxygen_balance_pct?: number | null;
    heat_of_detonation_kJ_kg?: number | null;
    internal_energy_kJ_kg?: number | null;
    brutto_formula?: string | null;
    molar_mass_g_mol?: number | null;
    hf_kJ_kg?: number | null;
    ef_kJ_kg?: number | null;
    phi?: number | null;
    Q_blend_cal_g?: number | null;
    notes?: string | null;
    provenance?: string;
    detonation_warnings?: string[] | null;
    jwl?: {
      A?: number;
      B?: number;
      R1?: number;
      R2?: number;
      omega?: number;
      E0?: number;
      rho0?: number;
      jwl_coverage_frac?: number;
      ingredient_coverage?: Array<{ name: string; mass_fraction: number; source?: string; is_detonating?: boolean }>;
    } | null;
    detonation_products?: Array<{ species: string; phase: string; mol_per_mol: number; mol_per_kg: number; mol_pct: number; mass_pct: number }> | null;
    excluded_products?: string[] | null;
    eos_notes?: {
      equation_of_state: string;
      constant_set: string;
      alpha: number;
      beta: number;
      kappa: number;
      theta: number;
      covolume_set: string;
      activity_model_desc: string;
    } | null;
    hugoniot_table?: Array<{ v_rel: number; V_cm3_g: number; P_GPa: number; U_s_m_s: number; U_p_m_s: number; E_kJ_kg: number; T_K: number; is_cj?: boolean }> | null;
    isentrope_table?: Array<{ v_rel: number; V_cm3_g: number; P_GPa: number; T_K: number; is_cj?: boolean }> | null;
  };
}

export function downloadDetonationSectionPDF(opts: DetonationSectionPDFOpts): void {
  const { label, platform, detonation: det } = opts;

  const doc   = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  _sectionPDFHeader(doc, "Detonation Analysis Report", "Chapman–Jouguet Model · BKW EOS · Kamlet–Jacobs Empirical Equations", label, platform);
  let y = 52;

  // ── Warnings banner ──────────────────────────────────────────────────────
  if (det.detonation_warnings && det.detonation_warnings.length > 0) {
    const warnLines = det.detonation_warnings.flatMap(w => doc.splitTextToSize(`• ${w}`, pageW - 36));
    const boxH = warnLines.length * 4 + 10;
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(180, 83, 9);
    doc.setLineWidth(0.4);
    doc.rect(14, y, pageW - 28, boxH, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(180, 83, 9);
    doc.text("⚠  Partial result — CJ velocity and pressure are valid; some secondary outputs could not be computed.", 20, y + 5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(92, 64, 8);
    doc.text(warnLines, 20, y + 10);
    y += boxH + 6;
  }

  // ── Primary CJ parameters ────────────────────────────────────────────────
  y = checkPageBreak(doc, y, 28, pageH);
  y = addSectionHeader(doc, "Chapman–Jouguet Parameters", y, pageW);

  const cjRows: [string, string, string][] = [
    ["CJ detonation velocity (D)",        `${(det.D_m_per_s / 1000).toFixed(3)} km/s`, "Kamlet–Jacobs / BKW"],
    ["CJ pressure (P_CJ)",                `${det.P_GPa.toFixed(3)} GPa`,               "Kamlet–Jacobs / BKW"],
    ["CJ temperature (T_CJ)",             det.t_cj_k != null ? `${det.t_cj_k.toFixed(0)} K` : "—", "Gibbs energy balance"],
    ["Gurney velocity (√2E_G)",           det.gurney_velocity_km_s != null ? `${det.gurney_velocity_km_s.toFixed(3)} km/s` : "—", "√2E_G = D / √(2(γ_CJ+1))"],
    ["Gurney energy (E_G)",               det.gurney_energy_kJ_g   != null ? `${det.gurney_energy_kJ_g.toFixed(3)} kJ/g`  : "—", "Metal-driving energy"],
    ["Particle velocity (U_p)",           det.u_p_m_per_s          != null ? `${det.u_p_m_per_s.toFixed(0)} m/s`          : "—", "Rankine–Hugoniot"],
    ["Shock velocity (U_s)",              det.c_J_m_per_s          != null ? `${det.c_J_m_per_s.toFixed(0)} m/s`          : "—", "Rankine–Hugoniot (= D at CJ)"],
    ["Product density (ρ_CJ)",            det.rho_products_g_cm3   != null ? `${det.rho_products_g_cm3.toFixed(3)} g/cm³` : "—", ""],
    ["Product specific volume (V_CJ)",    det.V_products_cm3_g     != null ? `${det.V_products_cm3_g.toFixed(4)} cm³/g`  : "—", ""],
    ["Adiabatic index (γ_CJ)",            det.gamma_CJ             != null ? det.gamma_CJ.toFixed(4)                      : "—", ""],
    ["Gas volume (STP)",                  det.gas_volume_STP_dm3_kg != null ? `${det.gas_volume_STP_dm3_kg.toFixed(0)} dm³/kg` : "—", ""],
    ["Oxygen balance",                    det.oxygen_balance_pct   != null ? `${det.oxygen_balance_pct.toFixed(1)} %`    : "—", ""],
    ["Heat of detonation",                det.heat_of_detonation_kJ_kg != null ? `${det.heat_of_detonation_kJ_kg.toFixed(0)} kJ/kg` : "—", ""],
    ["Internal energy (E_int)",           det.internal_energy_kJ_kg    != null ? `${det.internal_energy_kJ_kg.toFixed(0)} kJ/kg` : "—", ""],
    ["TNT equivalence (pressure basis)",  `${det.tnt_equiv_pct.toFixed(1)} %`,             "P_CJ / P_CJ,TNT × 100; TNT ref: 21.0 GPa"],
    ["Charge density (TMD blend)",        `${det.rho_charge_g_cm3.toFixed(3)} g/cm³`,      "Harmonic-mean TMD"],
    ["Explosive mass fraction",           `${(det.explosive_mass_frac * 100).toFixed(1)} %`, ""],
  ].filter(r => r[1] !== "—") as [string, string, string][];

  autoTable(doc, {
    startY: y,
    head: [["Parameter", "Value", "Method"]],
    body: cjRows,
    headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9.5 },
    bodyStyles: { textColor: BODY_TEXT, fontSize: 9 },
    alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
    margin: { left: 14, right: 14 },
    columnStyles: { 0: { cellWidth: "auto" }, 1: { cellWidth: 36, halign: "right", fontStyle: "bold" }, 2: { cellWidth: 54, fontStyle: "italic", fontSize: 8.5 } },
    theme: "grid",
  });
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

  // ── Reactant input echo ──────────────────────────────────────────────────
  if (det.brutto_formula || det.molar_mass_g_mol != null || det.hf_kJ_kg != null) {
    y = checkPageBreak(doc, y, 22, pageH);
    y = addSectionHeader(doc, "Reactant Composition Echo", y, pageW);

    const reactRows: [string, string][] = [];
    if (det.brutto_formula)         reactRows.push(["Brutto formula",     det.brutto_formula]);
    if (det.molar_mass_g_mol != null) reactRows.push(["Molar mass",       `${det.molar_mass_g_mol.toFixed(2)} g/mol`]);
    if (det.hf_kJ_kg         != null) reactRows.push(["ΔHf (heat of formation)", `${det.hf_kJ_kg.toFixed(0)} kJ/kg`]);
    if (det.ef_kJ_kg         != null) reactRows.push(["Ef (formation energy)",   `${det.ef_kJ_kg.toFixed(0)} kJ/kg`]);
    if (det.phi              != null) reactRows.push(["φ (Kamlet–Jacobs)",        det.phi.toFixed(4)]);
    if (det.Q_blend_cal_g    != null) reactRows.push(["Q_blend",                 `${det.Q_blend_cal_g.toFixed(0)} cal/g`]);

    autoTable(doc, {
      startY: y,
      body: reactRows,
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto", fontStyle: "bold", textColor: TABLE_HEAD_TEXT as [number, number, number] }, 1: { cellWidth: 50, halign: "right" } },
      theme: "plain",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── Detonation products ──────────────────────────────────────────────────
  if (det.detonation_products && det.detonation_products.length > 0) {
    y = checkPageBreak(doc, y, 20, pageH);
    y = addSectionHeader(doc, "CJ Detonation Products (Equilibrium)", y, pageW);

    autoTable(doc, {
      startY: y,
      head: [["Species", "Phase", "mol/mol_EM", "mol/kg", "Mol %", "Mass %"]],
      body: det.detonation_products.map(p => [
        p.species,
        p.phase,
        p.mol_per_mol.toFixed(3),
        p.mol_per_kg.toFixed(2),
        p.phase === "condensed" ? "—" : p.mol_pct.toFixed(2),
        p.mass_pct.toFixed(2),
      ]),
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: {
        0: { cellWidth: "auto", fontStyle: "bold" },
        1: { cellWidth: 18 },
        2: { cellWidth: 22, halign: "right" },
        3: { cellWidth: 22, halign: "right" },
        4: { cellWidth: 18, halign: "right" },
        5: { cellWidth: 18, halign: "right" },
      },
      theme: "grid",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── JWL parameters ───────────────────────────────────────────────────────
  if (det.jwl && (det.jwl.A != null || det.jwl.R1 != null)) {
    const j = det.jwl;
    y = checkPageBreak(doc, y, 36, pageH);
    y = addSectionHeader(doc, "JWL Equation of State Parameters", y, pageW);

    const jwlRows: [string, string, string][] = [];
    if (j.A               != null) jwlRows.push(["A",            j.A.toExponential(4) + " GPa",              "Pre-exponential coefficient 1"]);
    if (j.B               != null) jwlRows.push(["B",            j.B.toExponential(4) + " GPa",              "Pre-exponential coefficient 2"]);
    if (j.R1              != null) jwlRows.push(["R₁",           j.R1.toFixed(4),                            "Exponential decay constant 1"]);
    if (j.R2              != null) jwlRows.push(["R₂",           j.R2.toFixed(4),                            "Exponential decay constant 2"]);
    if (j.omega           != null) jwlRows.push(["ω",            j.omega.toFixed(4),                         "Gruneisen coefficient"]);
    if (j.E0              != null) jwlRows.push(["E₀",           j.E0.toFixed(4) + " kJ/cm³",               "Chapman–Jouguet energy density"]);
    if (j.rho0            != null) jwlRows.push(["ρ₀",           j.rho0.toFixed(3) + " g/cm³",              "Reference density"]);
    if (j.jwl_coverage_frac != null) jwlRows.push(["JWL coverage", `${(j.jwl_coverage_frac * 100).toFixed(0)} %`, "Mass fraction with JWL data"]);

    autoTable(doc, {
      startY: y,
      head: [["Parameter", "Value", "Description"]],
      body: jwlRows,
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9.5 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: 20, fontStyle: "bold" }, 1: { cellWidth: 40, halign: "right", fontStyle: "bold" }, 2: { cellWidth: "auto", fontStyle: "italic", fontSize: 8.5 } },
      theme: "grid",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

    // LS-DYNA card snippet — only rendered when ALL six required parameters are present
    if (
      j.A     != null &&
      j.B     != null &&
      j.R1    != null &&
      j.R2    != null &&
      j.omega != null &&
      j.E0    != null
    ) {
      y = checkPageBreak(doc, y, 24, pageH);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...SECTION_TEXT);
      doc.text("LS-DYNA *EOS_JWL Card", 14, y);
      y += 4;
      doc.setFillColor(241, 245, 249);
      const cardH = 16;
      doc.rect(14, y, pageW - 28, cardH, "F");
      doc.setFont("courier", "normal");
      doc.setFontSize(7);
      doc.setTextColor(...BODY_TEXT);
      const lineA = `*EOS_JWL`;
      const lineB = `$# eosid  A          B          R1         R2         OMEG       E0         V0`;
      const aStr  = j.A.toExponential(4).padStart(10);
      const bStr  = j.B.toExponential(4).padStart(10);
      const r1Str = j.R1.toFixed(4).padStart(10);
      const r2Str = j.R2.toFixed(4).padStart(10);
      const omStr = j.omega.toFixed(4).padStart(10);
      const e0Str = j.E0.toFixed(4).padStart(10);
      const lineC = `         ${aStr}${bStr}${r1Str}${r2Str}${omStr}${e0Str}    1.0`;
      doc.text([lineA, lineB, lineC], 17, y + 4);
      y += cardH + 4;
    } else if (jwlRows.length > 0) {
      // Some parameters are missing — note it in the PDF instead of silently omitting the card
      y = checkPageBreak(doc, y, 10, pageH);
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(...WARNING_COLOR);
      const missingParams = (["A", "B", "R1", "R2", "omega", "E0"] as const)
        .filter(k => j[k] == null)
        .map(k => k === "omega" ? "ω" : k === "E0" ? "E₀" : k)
        .join(", ");
      doc.text(`LS-DYNA card not generated — incomplete JWL set. Missing: ${missingParams}.`, 14, y);
      y += 6;
    }

    // Ingredient coverage
    if (j.ingredient_coverage && j.ingredient_coverage.length > 0) {
      y = checkPageBreak(doc, y, 16, pageH);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...SECTION_TEXT);
      doc.text("JWL Ingredient Coverage", 14, y);
      y += 3;
      autoTable(doc, {
        startY: y,
        head: [["Ingredient", "Mass Frac.", "Has JWL?", "Source"]],
        body: j.ingredient_coverage.map(ic => [
          ic.name,
          (ic.mass_fraction * 100).toFixed(1) + " %",
          ic.is_detonating ? (ic.source === "no_data" ? "No data" : "Yes") : "N/A",
          ic.source ?? "—",
        ]),
        headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 8.5 },
        bodyStyles: { textColor: BODY_TEXT, fontSize: 8.5 },
        margin: { left: 14, right: 14 },
        columnStyles: { 0: { cellWidth: "auto" }, 1: { cellWidth: 22, halign: "right" }, 2: { cellWidth: 22, halign: "center" }, 3: { cellWidth: 28 } },
        theme: "plain",
      });
      y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
    }
  }

  // ── Hugoniot table (excerpt) ─────────────────────────────────────────────
  if (det.hugoniot_table && det.hugoniot_table.length > 0) {
    y = checkPageBreak(doc, y, 20, pageH);
    y = addSectionHeader(doc, "Hugoniot Curve (Rankine–Hugoniot, excerpt)", y, pageW);

    const tblRows = det.hugoniot_table.slice(0, 12).map(r => [
      r.v_rel.toFixed(4),
      r.V_cm3_g.toFixed(4),
      r.P_GPa.toFixed(3),
      r.U_s_m_s.toFixed(0),
      r.U_p_m_s.toFixed(0),
      r.E_kJ_kg.toFixed(0),
      r.T_K.toFixed(0),
      r.is_cj ? "◀ CJ" : "",
    ]);
    autoTable(doc, {
      startY: y,
      head: [["V/V₀", "V (cm³/g)", "P (GPa)", "Us (m/s)", "Up (m/s)", "E (kJ/kg)", "T (K)", ""]],
      body: tblRows,
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 8 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 8 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: {
        0: { cellWidth: 18, halign: "right" },
        1: { cellWidth: 22, halign: "right" },
        2: { cellWidth: 20, halign: "right" },
        3: { cellWidth: 22, halign: "right" },
        4: { cellWidth: 22, halign: "right" },
        5: { cellWidth: 24, halign: "right" },
        6: { cellWidth: 18, halign: "right" },
        7: { cellWidth: 14 },
      },
      theme: "grid",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── Isentrope table (excerpt) ────────────────────────────────────────────
  if (det.isentrope_table && det.isentrope_table.length > 0) {
    y = checkPageBreak(doc, y, 20, pageH);
    y = addSectionHeader(doc, "Product Release Isentrope (excerpt)", y, pageW);

    const iRows = det.isentrope_table.slice(0, 12).map(r => [
      r.v_rel.toFixed(4),
      r.V_cm3_g.toFixed(4),
      r.P_GPa.toFixed(3),
      r.T_K.toFixed(0),
      r.is_cj ? "◀ CJ" : "",
    ]);
    autoTable(doc, {
      startY: y,
      head: [["V/V₀", "V (cm³/g)", "P (GPa)", "T (K)", ""]],
      body: iRows,
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: {
        0: { cellWidth: 24, halign: "right" }, 1: { cellWidth: 28, halign: "right" },
        2: { cellWidth: 24, halign: "right" }, 3: { cellWidth: 22, halign: "right" },
        4: { cellWidth: 20 },
      },
      theme: "grid",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── EOS notes ────────────────────────────────────────────────────────────
  if (det.eos_notes) {
    const en = det.eos_notes;
    y = checkPageBreak(doc, y, 24, pageH);
    y = addSectionHeader(doc, "Equation of State — Calculation Notes", y, pageW);

    const eosRows: [string, string][] = [
      ["EOS",              en.equation_of_state],
      ["Constant set",     en.constant_set],
      ["Covolume set",     en.covolume_set],
      ["α (BKW)",          en.alpha.toFixed(4)],
      ["β (BKW)",          en.beta.toFixed(4)],
      ["κ (BKW)",          en.kappa.toFixed(4)],
      ["θ (BKW)",          en.theta.toFixed(4)],
      ["Activity model",   en.activity_model_desc],
    ];
    autoTable(doc, {
      startY: y,
      body: eosRows,
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: 38, fontStyle: "bold", textColor: TABLE_HEAD_TEXT as [number, number, number] }, 1: { cellWidth: "auto" } },
      theme: "plain",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── Notes ────────────────────────────────────────────────────────────────
  if (det.notes) {
    y = checkPageBreak(doc, y, 14, pageH);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...SECTION_TEXT);
    const noteLines = doc.splitTextToSize(det.notes, pageW - 28);
    doc.text(noteLines, 14, y);
    y += noteLines.length * 3.5 + 4;
  }

  _sectionPDFFooter(doc);
  doc.save(buildSectionReportFilename("detonation", label));
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Shelf Life / Stability
// ─────────────────────────────────────────────────────────────────────────────

export interface ShelfLifeSectionPDFOpts {
  label: string;
  platform?: string;
  ageing: {
    stabiliser_detected?: boolean;
    stabiliser_name?: string | null;
    stabiliser_mass_fraction?: number;
    service_life_years?: number | null;
    service_life_years_50c?: number | null;
    service_life_years_40c?: number | null;
    mission_profile_service_life_years?: number | null;
    mission_profile_effective_temp_c?: number | null;
    mode?: string | null;
    provenance?: string;
    note?: string | null;
    references?: string[];
    is_composite?: boolean;
    composite_shelf_life_range_years?: [number, number] | null;
    tg_initial_c?: number | null;
    max_service_temp_c?: number | null;
    max_storage_rh_pct?: number | null;
    debonding_risk?: "low" | "moderate" | "high" | null;
    composite_note?: string | null;
    composite_references?: string[];
    stabiliser_components?: Array<{ name: string; mass_fraction: number }> | null;
    curves?: Array<{
      temp_c: number;
      service_life_years: number;
      curve: Array<{ year: number; stabiliser_pct: number }>;
    }>;
    temp_vs_life_curve?: Array<{ temp_c: number; service_life_years: number }> | null;
  };
  kineticsMolecular?: {
    ea_kj_mol?: number | null;
    ln_a_s?: number | null;
    dsc_onset_c?: number | null;
    critical_storage_temp_c?: number | null;
    n_components_matched?: number;
    n_components_total?: number;
    provenance?: string;
    note?: string | null;
    references?: string[];
  } | null;
}

export function downloadShelfLifeSectionPDF(opts: ShelfLifeSectionPDFOpts): void {
  const { label, platform, ageing, kineticsMolecular: km } = opts;

  const doc   = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  _sectionPDFHeader(doc, "Stability & Shelf-Life Report", "First-Order Arrhenius Depletion · STANAG 4527 / NATO AOP-48", label, platform);
  let y = 52;

  // ── Mission profile service life headline ────────────────────────────────
  if (ageing.mission_profile_service_life_years != null) {
    const raw   = ageing.mission_profile_service_life_years;
    const CAP   = 30;
    const disp  = Math.min(raw, CAP);
    const extra = raw > CAP;
    y = checkPageBreak(doc, y, 16, pageH);
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.4);
    doc.rect(14, y, pageW - 28, 14, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(6, 95, 70);
    doc.text("Field mission profile service life (temperate climate):", 18, y + 5);
    doc.setFontSize(14);
    doc.text(`${extra ? ">" + CAP : disp.toFixed(1)} yr`, pageW - 18, y + 9, { align: "right" });
    if (ageing.stabiliser_name) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(6, 95, 70);
      doc.text(`Stabiliser: ${ageing.stabiliser_name}`, 18, y + 10);
    }
    y += 20;
  }

  // ── Key parameters ───────────────────────────────────────────────────────
  y = checkPageBreak(doc, y, 24, pageH);
  y = addSectionHeader(doc, "Shelf-Life Parameters", y, pageW);

  const slRows: [string, string, string][] = [];
  if (ageing.stabiliser_name)               slRows.push(["Stabiliser",                ageing.stabiliser_name,                            ageing.provenance ?? ""]);
  if (ageing.stabiliser_mass_fraction != null) slRows.push(["Stabiliser loading",     `${(ageing.stabiliser_mass_fraction * 100).toFixed(1)} %`, ""]);
  if (ageing.service_life_years       != null) slRows.push(["Service life (storage)", `${Math.min(ageing.service_life_years, 30).toFixed(1)} yr${ageing.service_life_years > 30 ? "+" : ""}`, "25 °C reference"]);
  if (ageing.service_life_years_40c   != null) slRows.push(["Service life @ 40 °C",  `${Math.min(ageing.service_life_years_40c, 30).toFixed(1)} yr`, ""]);
  if (ageing.service_life_years_50c   != null) slRows.push(["Service life @ 50 °C",  `${Math.min(ageing.service_life_years_50c, 30).toFixed(1)} yr`, ""]);
  if (ageing.mission_profile_effective_temp_c != null)
    slRows.push(["Mission profile effective temp", `${ageing.mission_profile_effective_temp_c.toFixed(1)} °C`, "Arrhenius-weighted annual mean"]);
  if (ageing.mode)                           slRows.push(["Ageing mode",              ageing.mode,                                       ""]);
  if (km?.ea_kj_mol               != null)   slRows.push(["Activation energy (Eₐ)",  `${km.ea_kj_mol.toFixed(0)} kJ/mol`,              "Arrhenius"]);
  if (km?.ln_a_s                  != null)   slRows.push(["ln(A) pre-exponential",    km.ln_a_s.toFixed(2),                              "Arrhenius"]);
  if (km?.dsc_onset_c             != null)   slRows.push(["DSC onset temperature",   `${km.dsc_onset_c.toFixed(0)} °C`,                "Differential scanning calorimetry"]);
  if (km?.critical_storage_temp_c != null)   slRows.push(["Critical storage limit",  `${km.critical_storage_temp_c.toFixed(0)} °C`,    "Max safe storage temperature"]);
  if (ageing.max_service_temp_c   != null)   slRows.push(["Max service temperature", `${ageing.max_service_temp_c.toFixed(0)} °C`,     "Composite binder limit"]);
  if (ageing.max_storage_rh_pct   != null)   slRows.push(["Max storage RH",          `${ageing.max_storage_rh_pct.toFixed(0)} %`,      ""]);
  if (ageing.tg_initial_c         != null)   slRows.push(["Tg (initial)",            `${ageing.tg_initial_c.toFixed(0)} °C`,           "Glass transition (composite)"]);
  if (ageing.debonding_risk)                 slRows.push(["Debonding risk (composite)", ageing.debonding_risk,                        ""]);
  if (km?.n_components_matched    != null && km.n_components_total != null)
    slRows.push(["Kinetics coverage",        `${km.n_components_matched} / ${km.n_components_total}`,       "Components with matched Eₐ"]);

  if (slRows.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [["Parameter", "Value", "Source / Notes"]],
      body: slRows,
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9.5 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto" }, 1: { cellWidth: 36, halign: "right", fontStyle: "bold" }, 2: { cellWidth: 54, fontStyle: "italic", fontSize: 8.5 } },
      theme: "grid",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── Blended stabiliser breakdown ─────────────────────────────────────────
  if (ageing.stabiliser_components && ageing.stabiliser_components.length > 1) {
    y = checkPageBreak(doc, y, 16, pageH);
    y = addSectionHeader(doc, "Blended Stabiliser Breakdown", y, pageW);

    autoTable(doc, {
      startY: y,
      head: [["Stabiliser Component", "Mass Fraction"]],
      body: ageing.stabiliser_components.map(sc => [sc.name, `${(sc.mass_fraction * 100).toFixed(1)} %`]),
      headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9.5 },
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto" }, 1: { cellWidth: 30, halign: "right" } },
      theme: "grid",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── Ageing curves chart ───────────────────────────────────────────────────
  if (ageing.curves && ageing.curves.length > 0) {
    const firstCurve = ageing.curves[0];
    if (firstCurve.curve.length > 1) {
      const chartH = 52;
      y = checkPageBreak(doc, y, chartH + 14, pageH);
      y = addSectionHeader(doc, `Stabiliser Depletion Curve @ ${firstCurve.temp_c} °C`, y, pageW);

      const years  = firstCurve.curve.map(pt => pt.year);
      const stab   = firstCurve.curve.map(pt => pt.stabiliser_pct);
      y = drawLineChart(doc, {
        x: 14, y, w: pageW - 28, h: chartH,
        xValues: years,
        series: [{ values: stab, label: `Stabiliser % @ ${firstCurve.temp_c} °C`, color: CHART_LINE_1, yAxisLabel: "Stabiliser %" }],
        xLabel: "Time (yr)",
        title: "",
      });
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7);
      doc.setTextColor(...SECTION_TEXT);
      doc.text(`Service life criterion: stabiliser depletion to safety threshold. Calibration range ≤ 30 yr.`, 14, y);
      y += 5;
    }
  }

  // ── Temperature vs service life chart ────────────────────────────────────
  if (ageing.temp_vs_life_curve && ageing.temp_vs_life_curve.length > 1) {
    const chartH = 48;
    y = checkPageBreak(doc, y, chartH + 14, pageH);
    y = addSectionHeader(doc, "Service Life vs. Storage Temperature", y, pageW);

    const temps   = ageing.temp_vs_life_curve.map(pt => pt.temp_c);
    const lives   = ageing.temp_vs_life_curve.map(pt => Math.min(pt.service_life_years, 30));
    y = drawLineChart(doc, {
      x: 14, y, w: pageW - 28, h: chartH,
      xValues: temps,
      series: [{ values: lives, label: "Service life (yr)", color: CHART_LINE_2, yAxisLabel: "Life (yr)" }],
      xLabel: "Temperature (°C)",
      title: "",
    });
  }

  // ── References ───────────────────────────────────────────────────────────
  const allRefs = [...(ageing.references ?? []), ...(ageing.composite_references ?? []), ...(km?.references ?? [])];
  if (allRefs.length > 0) {
    y = checkPageBreak(doc, y, 14, pageH);
    y = addSectionHeader(doc, "References", y, pageW);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...BODY_TEXT);
    allRefs.forEach((r, i) => {
      const lines = doc.splitTextToSize(`[${i + 1}] ${r}`, pageW - 28);
      y = checkPageBreak(doc, y, lines.length * 3.5 + 2, pageH);
      doc.text(lines, 14, y);
      y += lines.length * 3.5 + 1.5;
    });
    y += 3;
  }

  // ── Disclaimer ───────────────────────────────────────────────────────────
  y = checkPageBreak(doc, y, 22, pageH);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(...SECTION_TEXT);
  const disc = doc.splitTextToSize(
    "SCREENING ESTIMATES ONLY. Uncertainty ±30 % typical for extrapolation beyond calibration data. Does not account for moisture ingress, UV exposure, or acid-catalysed side reactions. Mandatory laboratory testing per NATO STANAG 4527 / AOP-48 is required before operational deployment.",
    pageW - 28,
  );
  doc.text(disc, 14, y);

  _sectionPDFFooter(doc);
  doc.save(buildSectionReportFilename("shelf-life", label));
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Sensitivity Screening
// ─────────────────────────────────────────────────────────────────────────────

export interface SensitivitySectionPDFOpts {
  label: string;
  platform?: string;
  formSensitivity?: {
    impact_j?: number | null;
    friction_n?: number | null;
    esd_mj?: number | null;
    notes?: string | null;
  } | null;
  physicsSensitivity?: {
    impact_j?: number | null;
    friction_n?: number | null;
    esd_mj?: number | null;
    dsc_onset_c?: number | null;
    shelf_life_years?: number | null;
    provenance?: string;
    note?: string | null;
  } | null;
  physicsAgeing?: {
    stabiliser_name?: string | null;
    service_life_years?: number | null;
    mission_profile_service_life_years?: number | null;
  } | null;
}

// UN GHS and BAM reference thresholds
const _SENS_THRESHOLDS = {
  impact_j:   { low: 40, moderate: 10, high: 2,  unit: "J",  higher_is_safer: true  },
  friction_n: { low: 80, moderate: 20, high: 5,  unit: "N",  higher_is_safer: true  },
  esd_mj:     { low: 3,  moderate: 0.5, high: 0.1, unit: "mJ", higher_is_safer: true },
};

function _sensRisk(metric: "impact_j" | "friction_n" | "esd_mj", value: number | null | undefined): string {
  if (value == null) return "—";
  const t = _SENS_THRESHOLDS[metric];
  if (value >= t.low)      return "LOW";
  if (value >= t.moderate) return "MODERATE";
  if (value >= t.high)     return "HIGH";
  return "EXTREME";
}

export function downloadSensitivitySectionPDF(opts: SensitivitySectionPDFOpts): void {
  const { label, platform, formSensitivity, physicsSensitivity, physicsAgeing } = opts;

  const impactJ  = physicsSensitivity?.impact_j   ?? formSensitivity?.impact_j;
  const frictionN = physicsSensitivity?.friction_n ?? formSensitivity?.friction_n;
  const esdMj    = physicsSensitivity?.esd_mj      ?? formSensitivity?.esd_mj;
  const dscC     = physicsSensitivity?.dsc_onset_c;
  const note     = physicsSensitivity?.note ?? formSensitivity?.notes;
  const provenance = physicsSensitivity?.provenance;

  const doc   = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  _sectionPDFHeader(doc, "Sensitivity Screening Report", "Literature Component Correlations — BAM / UN GHS / LLNL Dobratz", label, platform);
  let y = 52;

  // ── Risk summary colour-coded table ──────────────────────────────────────
  y = checkPageBreak(doc, y, 28, pageH);
  y = addSectionHeader(doc, "Sensitivity Risk Summary (UN GHS Class 1.1–1.6 Reference)", y, pageW);

  const RISK_COLORS: Record<string, [number, number, number]> = {
    "LOW":      [5, 150, 105],
    "MODERATE": [180, 83, 9],
    "HIGH":     [185, 28, 28],
    "EXTREME":  [109, 11, 11],
    "—":        [100, 116, 139],
  };

  const sensRows = [
    ["Impact sensitivity",   impactJ  != null ? `${impactJ.toFixed(1)} J`   : "—",   _sensRisk("impact_j",   impactJ),   "BAM drop hammer; UN GHS thresholds: >40 J LOW, 10–40 J MOD, 2–10 J HIGH, <2 J EXTREME"],
    ["Friction sensitivity", frictionN != null ? `${frictionN.toFixed(1)} N` : "—",  _sensRisk("friction_n", frictionN), "BAM friction machine; >80 N LOW, 20–80 N MOD, 5–20 N HIGH, <5 N EXTREME"],
    ["ESD sensitivity",      esdMj    != null ? `${esdMj.toFixed(2)} mJ`    : "—",   _sensRisk("esd_mj",     esdMj),     "Electrostatic spark; >3 mJ LOW, 0.5–3 mJ MOD, 0.1–0.5 mJ HIGH, <0.1 mJ EXTREME"],
  ] as [string, string, string, string][];

  autoTable(doc, {
    startY: y,
    head: [["Test", "Measured Value", "Risk Class", "Reference"]],
    body: sensRows.map(r => r.slice(0, 3)),
    headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 9.5 },
    bodyStyles: { textColor: BODY_TEXT, fontSize: 10 },
    margin: { left: 14, right: 14 },
    columnStyles: { 0: { cellWidth: "auto" }, 1: { cellWidth: 34, halign: "right", fontStyle: "bold" }, 2: { cellWidth: 28, halign: "center", fontStyle: "bold" } },
    theme: "grid",
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 2) {
        const risk = sensRows[data.row.index]?.[2] ?? "—";
        data.cell.styles.textColor = RISK_COLORS[risk] ?? RISK_COLORS["—"];
      }
    },
  });
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

  // Reference row footnotes
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(...SECTION_TEXT);
  sensRows.forEach((r, i) => {
    if (r[1] !== "—") {
      doc.text(`[${i + 1}] ${r[3]}`, 14, y);
      y += 4;
    }
  });
  y += 2;

  // ── Thermal stability ────────────────────────────────────────────────────
  if (dscC != null || physicsAgeing?.service_life_years != null) {
    y = checkPageBreak(doc, y, 20, pageH);
    y = addSectionHeader(doc, "Thermal & Chemical Stability", y, pageW);

    const stabRows: [string, string, string][] = [];
    if (dscC != null)  stabRows.push(["DSC onset temperature",    `${dscC.toFixed(0)} °C`,  "Exothermic decomposition onset"]);
    if (physicsSensitivity?.shelf_life_years != null)
      stabRows.push(["Shelf life (estimated)",    `${physicsSensitivity.shelf_life_years.toFixed(0)} yr`, "Arrhenius stabiliser depletion"]);
    if (physicsAgeing?.service_life_years != null)
      stabRows.push(["Service life @ 25 °C",      `${Math.min(physicsAgeing.service_life_years, 30).toFixed(1)} yr`, "Arrhenius ageing"]);
    if (physicsAgeing?.mission_profile_service_life_years != null)
      stabRows.push(["Mission profile service life", `${Math.min(physicsAgeing.mission_profile_service_life_years, 30).toFixed(1)} yr`, "Temperate field profile"]);
    if (physicsAgeing?.stabiliser_name)
      stabRows.push(["Stabiliser detected",        physicsAgeing.stabiliser_name, ""]);

    autoTable(doc, {
      startY: y,
      body: stabRows,
      bodyStyles: { textColor: BODY_TEXT, fontSize: 9.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: "auto", fontStyle: "bold", textColor: TABLE_HEAD_TEXT as [number, number, number] }, 1: { cellWidth: 34, halign: "right" }, 2: { cellWidth: 54, fontStyle: "italic", fontSize: 8.5 } },
      theme: "plain",
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // ── UN GHS / NATO reference thresholds table ──────────────────────────────
  y = checkPageBreak(doc, y, 36, pageH);
  y = addSectionHeader(doc, "UN GHS / BAM Classification Thresholds (Reference)", y, pageW);

  autoTable(doc, {
    startY: y,
    head: [["Test", "Low (<)", "Moderate", "High", "Extreme (>)", "Standard"]],
    body: [
      ["Impact (J)",     "> 40",   "10–40",   "2–10",    "< 2",     "UN GHS / BAM drop hammer"],
      ["Friction (N)",   "> 80",   "20–80",   "5–20",    "< 5",     "UN GHS / BAM friction"],
      ["ESD (mJ)",       "> 3.0",  "0.5–3.0", "0.1–0.5", "< 0.1",   "STANAG 4489 / ESD spark"],
    ],
    headStyles: { fillColor: TABLE_HEAD_BG, textColor: TABLE_HEAD_TEXT, fontStyle: "bold", fontSize: 8.5 },
    bodyStyles: { textColor: BODY_TEXT, fontSize: 8.5 },
    margin: { left: 14, right: 14 },
    columnStyles: {
      0: { cellWidth: "auto", fontStyle: "bold" },
      1: { cellWidth: 18, halign: "center" },
      2: { cellWidth: 20, halign: "center" },
      3: { cellWidth: 18, halign: "center" },
      4: { cellWidth: 18, halign: "center" },
      5: { cellWidth: 42, fontStyle: "italic", fontSize: 8 },
    },
    theme: "grid",
  });
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

  // ── Notes ────────────────────────────────────────────────────────────────
  if (note) {
    y = checkPageBreak(doc, y, 12, pageH);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...SECTION_TEXT);
    const noteLines = doc.splitTextToSize(note, pageW - 28);
    doc.text(noteLines, 14, y);
    y += noteLines.length * 3.5 + 4;
  }

  if (provenance) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...SECTION_TEXT);
    doc.text(`Source: ${provenance}`, 14, y);
    y += 5;
  }

  // ── Mandatory testing disclaimer ─────────────────────────────────────────
  y = checkPageBreak(doc, y, 20, pageH);
  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(185, 28, 28);
  doc.setLineWidth(0.4);
  const discText =
    "SCREENING MODEL — NOT VALIDATED EXPERIMENTAL DATA. Values are derived from open-literature " +
    "component class correlations (LLNL Dobratz LLNL-PD, Meyer–Köhler–Homburg, UN GHS). Mandatory " +
    "laboratory testing is required: BAM drop-hammer (DIN 7148), BAM friction machine (ISO 13225), " +
    "ESD spark test (STANAG 4489), and DSC onset measurement before any experimental handling.";
  const discLines = doc.splitTextToSize(discText, pageW - 36);
  const discBoxH  = discLines.length * 4.5 + 8;
  doc.rect(14, y, pageW - 28, discBoxH, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(185, 28, 28);
  doc.text("⚠  MANDATORY LAB VALIDATION REQUIRED", 20, y + 5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(127, 20, 20);
  doc.text(discLines, 20, y + 10);

  _sectionPDFFooter(doc);
  doc.save(buildSectionReportFilename("sensitivity", label));
}
