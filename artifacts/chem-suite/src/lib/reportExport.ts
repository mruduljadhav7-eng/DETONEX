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
