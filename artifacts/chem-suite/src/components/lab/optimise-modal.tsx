import { useState } from "react";
import jsPDF from "jspdf";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Zap, Target, Leaf, Clock, FlaskConical, ShieldAlert,
  FileText, Download, ChevronRight, AlertTriangle, CheckCircle2,
  Loader2, Beaker, BarChart3, ClipboardList, Settings2,
  GraduationCap, Star, ListOrdered,
} from "lucide-react";
import type { ReactionResult } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme";

// ── Types ─────────────────────────────────────────────────────────────────────

type Mode = "STANDARD" | "EXTERNAL_ROUTE_STEP" | "BATCH_COMPARISON" | "ASSESSMENT";
type Goal = "MAX_YIELD" | "SAFER_GREENER" | "SHORTEST_TIME";
type ResultTab = "overview" | "mechanism" | "doe" | "safety" | "sop" | "export";

interface OptimiseResult {
  routing: string;
  best_conditions: any;
  sensitivity_preview: any;
  safety_constraints: any;
  explanations: any;
  mechanism?: any;
  eln_record: any;
  batch_comparison: any;
  sop_draft: any;
  safety_indices: any;
  assessment_result: any;
  human_escalation: any;
}

interface OptimiseModalProps {
  result: ReactionResult;
  isOpen: boolean;
  onClose: () => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function safetyFlagBadge(flag: string, isDark: boolean) {
  if (flag === "OK") return <span className={cn("text-[12px] px-1.5 py-0.5 rounded bg-emerald-500/20 font-medium", isDark ? "text-emerald-400" : "text-emerald-700")}>OK</span>;
  if (flag === "CLOSE_TO_DECOMPOSITION") return <span className={cn("text-[12px] px-1.5 py-0.5 rounded bg-amber-500/20 font-medium", isDark ? "text-amber-400" : "text-amber-700")}>⚠ Near Limit</span>;
  if (flag === "EXCEEDS_SAFE_LIMIT") return <span className={cn("text-[12px] px-1.5 py-0.5 rounded bg-orange-500/20 font-medium", isDark ? "text-orange-400" : "text-orange-700")}>⚠ Exceeds Safe</span>;
  return <span className="text-[12px] px-1.5 py-0.5 rounded bg-destructive/20 text-destructive font-medium">✕ Unsafe</span>;
}

function IndexBar({ label, value, color, isDark }: { label: string; value: number; color: string; isDark: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[13px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono font-semibold" style={{ color }}>{value.toFixed(2)}</span>
      </div>
      <div className={cn("h-1.5 rounded-full overflow-hidden", isDark ? "bg-white/8" : "bg-muted/40")}>
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

function confidenceBadge(level: string, isDark: boolean) {
  if (level === "HIGH") return <span className={cn("px-2 py-0.5 text-[12px] rounded-full bg-emerald-500/20 font-semibold", isDark ? "text-emerald-400" : "text-emerald-700")}>HIGH CONFIDENCE</span>;
  if (level === "MEDIUM") return <span className={cn("px-2 py-0.5 text-[12px] rounded-full bg-amber-500/20 font-semibold", isDark ? "text-amber-400" : "text-amber-700")}>MEDIUM CONFIDENCE</span>;
  return <span className="px-2 py-0.5 text-[12px] rounded-full bg-destructive/20 text-destructive font-semibold">LOW CONFIDENCE</span>;
}

// ── PDF export ────────────────────────────────────────────────────────────────

function downloadOptimisePdf(data: OptimiseResult) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 18;

  doc.setFontSize(16).setFont("helvetica", "bold");
  doc.text("Optimisation Report — Detonex", margin, y); y += 7;
  doc.setFontSize(9).setFont("helvetica", "normal").setTextColor(120);
  doc.text(`Generated: ${new Date().toLocaleString()}`, margin, y); y += 8;
  doc.setTextColor(0);

  const bc = data.best_conditions;
  if (bc) {
    doc.setFontSize(11).setFont("helvetica", "bold");
    doc.text("Best Conditions", margin, y); y += 6;
    doc.setFontSize(9).setFont("helvetica", "normal");
    const fields: [string, unknown][] = [
      ["Goal", bc.goal_used],
      ["Temperature", bc.recommended_temperature_profile
        ? `${bc.recommended_temperature_profile.start_C}→${bc.recommended_temperature_profile.end_C} °C`
        : undefined],
      ["Time", bc.time_h != null ? `${bc.time_h} h` : undefined],
      ["Atmosphere", bc.atmosphere?.type],
      ["Stirring", bc.stirring],
      ["Expected Yield", bc.expected_yield_percent_range
        ? `${bc.expected_yield_percent_range[0]}–${bc.expected_yield_percent_range[1]}%`
        : undefined],
    ];
    fields.forEach(([label, val]) => {
      if (val == null) return;
      doc.text(`${label}: ${val}`, margin + 4, y); y += 5;
    });
    y += 2;
  }

  const ex = data.explanations;
  if (ex?.summary) {
    if (y > 260) { doc.addPage(); y = 18; }
    doc.setFontSize(9).setFont("helvetica", "bold");
    doc.text("Why These Changes:", margin, y); y += 5;
    doc.setFont("helvetica", "normal");
    const wrapped = doc.splitTextToSize(ex.summary, pageW - margin * 2);
    if (y + wrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
    doc.text(wrapped, margin + 4, y); y += wrapped.length * 4.5 + 2;
  }

  const mechSummary: string | undefined = data.mechanism?.summary;
  const mechSteps: any[] = Array.isArray(data.mechanism?.key_steps)
    ? data.mechanism.key_steps
    : Array.isArray(data.mechanism?.steps)
    ? data.mechanism.steps
    : [];
  if (mechSummary || mechSteps.length > 0) {
    if (y > 260) { doc.addPage(); y = 18; }
    doc.setFontSize(9).setFont("helvetica", "bold");
    doc.text("Mechanism:", margin, y); y += 5;
    doc.setFont("helvetica", "normal");
    if (mechSummary) {
      const wrapped = doc.splitTextToSize(mechSummary, pageW - margin * 2 - 4);
      if (y + wrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
      doc.text(wrapped, margin + 4, y); y += wrapped.length * 4.5 + 1;
    }
    mechSteps.forEach((ms: any, mi: number) => {
      const txt = typeof ms === "string" ? ms : ms.description ?? String(ms);
      const line = `${mi + 1}. ${txt}`;
      const wrapped = doc.splitTextToSize(line, pageW - margin * 2 - 8);
      if (y + wrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
      doc.text(wrapped, margin + 8, y); y += wrapped.length * 4.5 + 1;
    });
    y += 2;
  }

  // ── Synthesis Protocol (SOP) ────────────────────────────────────────────────
  const sop = data.sop_draft;
  if (sop) {
    if (y > 250) { doc.addPage(); y = 18; }
    doc.setFontSize(11).setFont("helvetica", "bold");
    doc.text("Synthesis Protocol", margin, y); y += 6;

    if (sop.title) {
      doc.setFontSize(9).setFont("helvetica", "italic").setTextColor(80);
      const titleWrapped = doc.splitTextToSize(sop.title, pageW - margin * 2);
      if (y + titleWrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
      doc.text(titleWrapped, margin + 4, y); y += titleWrapped.length * 4.5 + 2;
      doc.setTextColor(0);
    }

    const sopSteps: any[] = Array.isArray(sop.steps) ? sop.steps : [];
    sopSteps.forEach((step: any) => {
      const num = step.step_number ?? "";
      const instruction: string = step.instruction ?? String(step);
      const stepLine = `${num}. ${instruction}`;
      const stepWrapped = doc.splitTextToSize(stepLine, pageW - margin * 2 - 8);
      if (y + stepWrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
      doc.setFontSize(9).setFont("helvetica", "bold").setTextColor(0);
      doc.text(stepWrapped, margin + 4, y); y += stepWrapped.length * 4.5 + 1;

      const equipment: string[] = Array.isArray(step.equipment) ? step.equipment : [];
      if (equipment.length > 0) {
        const eqLine = `Equipment: ${equipment.map((e: string) => e.replace(/_/g, " ")).join(", ")}`;
        const eqWrapped = doc.splitTextToSize(eqLine, pageW - margin * 2 - 12);
        if (y + eqWrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
        doc.setFontSize(8).setFont("helvetica", "normal").setTextColor(100);
        doc.text(eqWrapped, margin + 8, y); y += eqWrapped.length * 4.5 + 1;
      }

      const safetyNotes: string[] = Array.isArray(step.safety_notes) ? step.safety_notes : [];
      safetyNotes.forEach((note: string) => {
        const noteWrapped = doc.splitTextToSize(`⚠ ${note}`, pageW - margin * 2 - 12);
        if (y + noteWrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
        doc.setFontSize(8).setFont("helvetica", "italic").setTextColor(160, 100, 0);
        doc.text(noteWrapped, margin + 8, y); y += noteWrapped.length * 4.5 + 1;
      });

      doc.setTextColor(0);
      y += 1;
    });

    const charSeq: string[] = Array.isArray(sop.characterisation_sequence) ? sop.characterisation_sequence : [];
    if (charSeq.length > 0) {
      if (y > 255) { doc.addPage(); y = 18; }
      y += 2;
      doc.setFontSize(9).setFont("helvetica", "bold").setTextColor(0);
      doc.text("Characterisation Sequence:", margin, y); y += 5;
      charSeq.forEach((cs: string, ci: number) => {
        const line = `${ci + 1}. ${cs}`;
        const wrapped = doc.splitTextToSize(line, pageW - margin * 2 - 8);
        if (y + wrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
        doc.setFontSize(9).setFont("helvetica", "normal").setTextColor(0);
        doc.text(wrapped, margin + 8, y); y += wrapped.length * 4.5 + 1;
      });
    }

    y += 2;
  }

  doc.save(`optimise-report-${Date.now()}.pdf`);
}

// ── Sub-panels ─────────────────────────────────────────────────────────────────

function OverviewTab({ data }: { data: OptimiseResult }) {
  const { theme } = useTheme();
  const isDark = theme !== "light";
  const bc = data.best_conditions;
  const ex = data.explanations;
  if (!bc) return <p className="text-muted-foreground text-sm">No optimisation data available.</p>;

  return (
    <div className="space-y-5">
      {/* Best Conditions card */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" /> Best Conditions
          </p>
          <div className="flex items-center gap-2">
            <span className="text-[12px] px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary/80">
              {bc.goal_used?.replace("_", " ")}
            </span>
            {bc.confidence_level && confidenceBadge(bc.confidence_level, isDark)}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {bc.recommended_temperature_profile && (
            <div className="bg-muted/20 rounded-lg p-3 space-y-0.5">
              <p className="text-[12px] text-muted-foreground uppercase tracking-wider">Temperature</p>
              <p className="text-sm font-bold text-foreground">
                {bc.recommended_temperature_profile.start_C === bc.recommended_temperature_profile.end_C
                  ? `${bc.recommended_temperature_profile.end_C} °C`
                  : `${bc.recommended_temperature_profile.start_C}→${bc.recommended_temperature_profile.end_C} °C`}
              </p>
              <p className="text-[12px] text-muted-foreground/60">{bc.recommended_temperature_profile.type}</p>
            </div>
          )}
          <div className="bg-muted/20 rounded-lg p-3 space-y-0.5">
            <p className="text-[12px] text-muted-foreground uppercase tracking-wider">Time</p>
            <p className="text-sm font-bold text-foreground">{bc.time_h} h</p>
          </div>
          <div className="bg-muted/20 rounded-lg p-3 space-y-0.5">
            <p className="text-[12px] text-muted-foreground uppercase tracking-wider">Atmosphere</p>
            <p className="text-sm font-bold text-foreground">{bc.atmosphere?.type ?? "—"}</p>
          </div>
          <div className="bg-muted/20 rounded-lg p-3 space-y-0.5">
            <p className="text-[12px] text-muted-foreground uppercase tracking-wider">Stirring</p>
            <p className="text-sm font-bold text-foreground capitalize">{bc.stirring ?? "—"}</p>
          </div>
        </div>

        {bc.expected_yield_percent_range && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2 text-sm">
            <span className={cn("font-semibold", isDark ? "text-emerald-400" : "text-emerald-700")}>Expected Yield: </span>
            <span className="text-foreground font-bold">{bc.expected_yield_percent_range[0]}–{bc.expected_yield_percent_range[1]}%</span>
          </div>
        )}

        {/* Atmosphere justification */}
        {bc.atmosphere?.justification && (
          <p className="text-[13px] text-muted-foreground/70 italic">
            Atmosphere rationale: {bc.atmosphere.justification}
          </p>
        )}

        {/* Microwave */}
        {bc.microwave_settings?.use_microwave && (
          <div className="bg-violet-500/10 border border-violet-500/20 rounded-lg px-3 py-2 text-[13px]">
            <span className={cn("font-semibold", isDark ? "text-violet-400" : "text-violet-700")}>Microwave: </span>
            {bc.microwave_settings.power_W}W, {bc.microwave_settings.time_min} min, {bc.microwave_settings.mode} — {bc.microwave_settings.notes}
          </div>
        )}
      </div>

      {/* Reagent quantities */}
      {bc.reagent_quantities?.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Optimised Reagent Quantities</p>
          <div className="rounded-lg border border-border/40 overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-muted/10">
                <tr>
                  {["Reagent", "Role", "Amount", "Equiv.", "Change"].map(h => (
                    <th key={h} className="px-3 py-2 text-left text-muted-foreground font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bc.reagent_quantities.map((rq: any, i: number) => (
                  <tr key={i} className={cn("border-t border-border/30", i % 2 === 0 ? "" : "bg-muted/5")}>
                    <td className="px-3 py-2 font-medium">{rq.name}</td>
                    <td className="px-3 py-2 text-muted-foreground capitalize">{rq.role}</td>
                    <td className="px-3 py-2 font-mono">{rq.amount} {rq.unit}</td>
                    <td className="px-3 py-2 font-mono">{rq.equivalents} eq</td>
                    <td className={cn("px-3 py-2 text-[12px]",
                      rq.change_vs_original === "same" ? "text-muted-foreground/50" : (isDark ? "text-amber-400" : "text-amber-700")
                    )}>{rq.change_vs_original}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Temperature profile notes */}
      {bc.recommended_temperature_profile?.notes && (
        <p className="text-[13px] text-muted-foreground/70 italic">
          {bc.recommended_temperature_profile.notes}
        </p>
      )}

      {/* Explanations */}
      {ex && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Why These Changes?</p>
          {ex.summary && (
            <p className="text-[14px] text-muted-foreground leading-relaxed">{ex.summary}</p>
          )}
          {ex.per_parameter?.length > 0 && (
            <div className="space-y-2">
              {ex.per_parameter.map((pp: any, i: number) => (
                <div key={i} className="bg-muted/20 rounded-lg p-3 border border-border/30">
                  <div className="flex items-center gap-2 mb-1">
                    <ChevronRight className="w-3 h-3 text-primary/60" />
                    <span className="text-[13px] font-semibold capitalize text-foreground/90">{pp.parameter}</span>
                    {pp.change && <span className="text-[12px] font-mono text-primary/70 ml-auto">{pp.change}</span>}
                  </div>
                  <p className="text-[13px] text-muted-foreground/80 pl-5">{pp.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Human escalation */}
      {data.human_escalation?.needed && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
          <p className={cn("text-xs font-semibold flex items-center gap-1.5", isDark ? "text-amber-400" : "text-amber-700")}>
            <AlertTriangle className="w-3.5 h-3.5" /> Expert Review Recommended
          </p>
          <p className={cn("text-[13px]", isDark ? "text-amber-300/80" : "text-amber-800/80")}>{data.human_escalation.message_for_user}</p>
          {data.human_escalation.reason && (
            <p className={cn("text-[12px] italic", isDark ? "text-amber-300/60" : "text-amber-800/60")}>Reason: {data.human_escalation.reason}</p>
          )}
        </div>
      )}
    </div>
  );
}

function MechanismTab({ data }: { data: OptimiseResult }) {
  const { theme } = useTheme();
  const isDark = theme !== "light";
  const mechSummary: string | undefined = data.mechanism?.summary;
  const mechSteps: any[] = Array.isArray(data.mechanism?.key_steps)
    ? data.mechanism.key_steps
    : Array.isArray(data.mechanism?.steps)
    ? data.mechanism.steps
    : [];

  if (!mechSummary && mechSteps.length === 0) {
    return <p className="text-muted-foreground text-sm">No mechanism data available.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5">
        <ListOrdered className="w-3.5 h-3.5 text-teal-500/80" />
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Reaction Mechanism</p>
      </div>

      {mechSummary && (
        <div className={cn(
          "rounded-xl border p-4",
          isDark ? "border-teal-700/30 bg-teal-900/10" : "border-teal-300/40 bg-teal-50/60"
        )}>
          <p className="text-[14px] leading-relaxed text-foreground/80">{mechSummary}</p>
        </div>
      )}

      {mechSteps.length > 0 && (
        <ol className="space-y-2">
          {mechSteps.map((ms: any, mi: number) => {
            const txt = typeof ms === "string" ? ms : ms.description ?? String(ms);
            return (
              <li key={mi} className="flex items-start gap-3 rounded-lg border border-border/30 bg-muted/10 px-4 py-3">
                <span className={cn(
                  "font-bold font-mono text-sm flex-shrink-0 min-w-[22px]",
                  isDark ? "text-teal-400" : "text-teal-700"
                )}>
                  {mi + 1}.
                </span>
                <p className="text-[14px] text-foreground/80 leading-relaxed">{txt}</p>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function DoeTab({ data }: { data: OptimiseResult }) {
  const { theme } = useTheme();
  const isDark = theme !== "light";
  const sp = data.sensitivity_preview;
  const sc = data.safety_constraints;
  const doeMatrix: any[] | undefined = (data as any).doe_matrix;

  if (!sp && (!doeMatrix || doeMatrix.length === 0)) {
    return <p className="text-muted-foreground text-sm">No sensitivity data available.</p>;
  }

  return (
    <div className="space-y-5">
      {/* DoE Experiment Matrix (from new prompt) */}
      {doeMatrix && doeMatrix.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            DoE Experiment Matrix
          </p>
          <div className="rounded-lg border border-border/40 overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-muted/10">
                <tr>
                  <th className="px-2 py-2 text-left text-muted-foreground font-medium">ID</th>
                  <th className="px-2 py-2 text-left text-muted-foreground font-medium">Temp (°C)</th>
                  <th className="px-2 py-2 text-left text-muted-foreground font-medium">Time (h)</th>
                  <th className="px-2 py-2 text-left text-muted-foreground font-medium">Atmosphere</th>
                  <th className="px-2 py-2 text-left text-muted-foreground font-medium">Yield (%)</th>
                  <th className="px-2 py-2 text-left text-muted-foreground font-medium">Safety</th>
                </tr>
              </thead>
              <tbody>
                {doeMatrix.map((exp: any, i: number) => {
                  const safety = typeof exp.safety_index === "number" ? exp.safety_index : null;
                  const safetyPct = safety !== null ? Math.round(safety * 100) : null;
                  const safetyColour = safety === null
                    ? "text-muted-foreground"
                    : safety >= 0.7
                      ? (isDark ? "text-red-400" : "text-red-700")
                      : safety >= 0.4
                        ? (isDark ? "text-amber-400" : "text-amber-700")
                        : (isDark ? "text-emerald-400" : "text-emerald-700");
                  return (
                    <tr key={i} className={cn("border-t border-border/30", i % 2 === 0 ? "" : "bg-muted/5")}>
                      <td className={cn("px-2 py-2 font-mono font-semibold", isDark ? "text-primary/70" : "text-primary/80")}>{exp.experiment_id ?? `E${i+1}`}</td>
                      <td className="px-2 py-2 font-mono">{exp.temperature_c ?? "—"}</td>
                      <td className="px-2 py-2 font-mono">{exp.time_h ?? "—"}</td>
                      <td className="px-2 py-2 text-muted-foreground">{exp.atmosphere ?? "—"}</td>
                      <td className="px-2 py-2">
                        <div className="flex items-center gap-2">
                          <div className={cn("flex-1 h-1.5 rounded-full overflow-hidden", isDark ? "bg-white/8" : "bg-muted/40")}>
                            <div
                              className="h-full bg-primary/60 rounded-full"
                              style={{ width: `${Math.min(100, exp.predicted_yield_percent ?? 0)}%` }}
                            />
                          </div>
                          <span className="font-mono font-semibold text-foreground">{exp.predicted_yield_percent ?? "—"}%</span>
                        </div>
                      </td>
                      <td className={cn("px-2 py-2 font-mono font-semibold", safetyColour)}>
                        {safetyPct !== null ? `${safetyPct}%` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {/* Note column shown below table */}
          {doeMatrix.some((e: any) => e.note) && (
            <div className="space-y-1 mt-1">
              {doeMatrix.filter((e: any) => e.note).map((e: any, i: number) => (
                <p key={i} className="text-[12px] text-muted-foreground/60 italic">
                  <span className={cn("font-semibold not-italic", isDark ? "text-primary/60" : "text-primary/70")}>{e.experiment_id}:</span> {e.note}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sensitivity Grid (legacy from sensitivity_preview) */}
      {sp && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Sensitivity Grid — {sp.parameters_varied?.join(" × ")}
          </p>
          <div className="rounded-lg border border-border/40 overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-muted/10">
                <tr>
                  <th className="px-3 py-2 text-left text-muted-foreground font-medium">Temp (°C)</th>
                  <th className="px-3 py-2 text-left text-muted-foreground font-medium">Equiv.</th>
                  <th className="px-3 py-2 text-left text-muted-foreground font-medium">Yield (%)</th>
                  <th className="px-3 py-2 text-left text-muted-foreground font-medium">Safety</th>
                </tr>
              </thead>
              <tbody>
                {sp.grid_points?.map((gp: any, i: number) => (
                  <tr key={i} className={cn("border-t border-border/30", i % 2 === 0 ? "" : "bg-muted/5")}>
                    <td className="px-3 py-2 font-mono">{gp.temperature_C}</td>
                    <td className="px-3 py-2 font-mono">{gp.limiting_reagent_equiv}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div className={cn("flex-1 h-1.5 rounded-full overflow-hidden", isDark ? "bg-white/8" : "bg-muted/40")}>
                          <div
                            className="h-full bg-primary/60 rounded-full"
                            style={{ width: `${Math.min(100, gp.simulated_yield_percent ?? 0)}%` }}
                          />
                        </div>
                        <span className="font-mono font-semibold text-foreground">{gp.simulated_yield_percent}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-2">{safetyFlagBadge(gp.safety_flag, isDark)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sp.interpretation && (
            <p className="text-[13px] text-muted-foreground/80 italic leading-relaxed mt-2">{sp.interpretation}</p>
          )}
        </div>
      )}

      {/* Safety Constraints */}
      {sc && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Safety Constraints</p>
          {sc.temperature_limits && (
            <div className="bg-muted/20 rounded-lg p-3 border border-border/30 text-[13px] space-y-1">
              <p className="font-semibold text-foreground/80">Temperature Window</p>
              <p className="text-muted-foreground">
                Recommended: <span className="text-foreground font-mono">{sc.temperature_limits.recommended_min_C}–{sc.temperature_limits.recommended_max_C} °C</span>
                &nbsp;·&nbsp;Hard max: <span className="text-destructive font-mono">{sc.temperature_limits.hard_max_C} °C</span>
              </p>
              <p className="text-muted-foreground/60 italic">{sc.temperature_limits.rationale}</p>
            </div>
          )}
          {sc.pressure_limits_bar && (
            <div className="bg-muted/20 rounded-lg p-3 border border-border/30 text-[13px]">
              <p className="font-semibold text-foreground/80">Pressure Limits</p>
              <p className="text-muted-foreground">
                Recommended max: <span className="text-foreground font-mono">{sc.pressure_limits_bar.recommended_max_bar} bar</span>
                &nbsp;·&nbsp;Hard max: <span className="text-destructive font-mono">{sc.pressure_limits_bar.hard_max_bar} bar</span>
              </p>
            </div>
          )}
          {sc.atmosphere_constraints?.length > 0 && (
            <div className="space-y-1">
              {sc.atmosphere_constraints.map((c: string, i: number) => (
                <div key={i} className={cn("flex items-start gap-2 text-[13px]", isDark ? "text-amber-400/80" : "text-amber-700/80")}>
                  <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />{c}
                </div>
              ))}
            </div>
          )}
          {sc.reagent_constraints?.length > 0 && (
            <div className="space-y-1">
              {sc.reagent_constraints.map((c: string, i: number) => (
                <div key={i} className={cn("flex items-start gap-2 text-[13px]", isDark ? "text-amber-400/80" : "text-amber-700/80")}>
                  <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />{c}
                </div>
              ))}
            </div>
          )}
          {sc.equipment_required?.length > 0 && (
            <div className="space-y-1">
              {sc.equipment_required.map((e: string, i: number) => (
                <div key={i} className="flex items-start gap-2 text-[13px] text-primary/70">
                  <CheckCircle2 className="w-3 h-3 mt-0.5 flex-shrink-0" />{e.replace(/_/g, " ")}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SafetyTab({ data }: { data: OptimiseResult }) {
  const { theme } = useTheme();
  const isDark = theme !== "light";
  const si = data.safety_indices;
  if (!si) return <p className="text-muted-foreground text-sm">No safety index data available.</p>;

  const overallColor = si.overall_index >= 0.7 ? "#ef4444" : si.overall_index >= 0.4 ? "#f59e0b" : "#10b981";

  return (
    <div className="space-y-5">
      {/* Overall score ring-like display */}
      <div className="rounded-xl border border-border/40 bg-muted/20 p-5 flex items-center gap-5">
        <div className="relative w-16 h-16 flex-shrink-0">
          <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
            <circle cx="32" cy="32" r="26" fill="none" stroke={isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.08)"} strokeWidth="8" />
            <circle
              cx="32" cy="32" r="26" fill="none"
              stroke={overallColor} strokeWidth="8"
              strokeDasharray={`${Math.round(si.overall_index * 163.4)} 163.4`}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[15px] font-bold" style={{ color: overallColor }}>
              {Math.round(si.overall_index * 100)}
            </span>
          </div>
        </div>
        <div>
          <p className="text-sm font-bold text-foreground">Overall Safety Index</p>
          <p className="text-[13px] text-muted-foreground mt-0.5">
            {si.overall_index >= 0.7 ? "High hazard — exercise strict protocols" :
              si.overall_index >= 0.4 ? "Moderate hazard — standard precautions apply" :
                "Low hazard — routine safety measures sufficient"}
          </p>
          <p className="text-[12px] text-muted-foreground/50 mt-1">0 = safest · 1 = most hazardous</p>
        </div>
      </div>

      {/* Individual indices */}
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Hazard Breakdown</p>
        <IndexBar label="Flammability" value={si.flammability} color="#f97316" isDark={isDark} />
        <IndexBar label="Toxicity" value={si.toxicity} color="#a855f7" isDark={isDark} />
        <IndexBar label="Exotherm Risk" value={si.exotherm_risk} color="#ef4444" isDark={isDark} />
        <IndexBar label="Environmental Burden" value={si.environmental_burden} color="#22c55e" isDark={isDark} />
      </div>

      {/* Flags */}
      {si.flags?.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Safety Flags</p>
          {si.flags.map((f: string, i: number) => (
            <div key={i} className="flex items-start gap-2 bg-muted/20 rounded-lg p-2.5 border border-border/30">
              <ShieldAlert className={cn("w-3.5 h-3.5 flex-shrink-0 mt-0.5", isDark ? "text-amber-400" : "text-amber-600")} />
              <p className="text-[13px] text-muted-foreground/80">{f}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SopTab({ data }: { data: OptimiseResult }) {
  const { theme } = useTheme();
  const isDark = theme !== "light";
  const sop = data.sop_draft;
  if (!sop) return <p className="text-muted-foreground text-sm">No SOP available.</p>;

  return (
    <div className="space-y-5">
      <p className="text-sm font-bold text-foreground">{sop.title}</p>

      <div className="space-y-3">
        {sop.steps?.map((step: any) => (
          <div key={step.step_number} className="rounded-xl border border-border/40 bg-muted/10 overflow-hidden">
            <div className="flex items-center gap-2 px-3 py-2 bg-muted/20 border-b border-border/30">
              <div className="w-5 h-5 rounded-full bg-primary/20 text-primary text-[12px] font-bold flex items-center justify-center flex-shrink-0">
                {step.step_number}
              </div>
              <p className="text-[13px] text-muted-foreground uppercase tracking-wider">Step {step.step_number}</p>
            </div>
            <div className="p-3 space-y-2">
              <p className="text-[14px] text-foreground/90 leading-relaxed">{step.instruction}</p>
              {step.equipment?.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {step.equipment.map((eq: string, i: number) => (
                    <span key={i} className="text-[12px] px-1.5 py-0.5 bg-muted/20 border border-border/40 rounded text-muted-foreground">
                      {eq.replace(/_/g, " ")}
                    </span>
                  ))}
                </div>
              )}
              {step.safety_notes?.length > 0 && (
                <div className="space-y-1 border-t border-border/30 pt-2 mt-2">
                  {step.safety_notes.map((note: string, i: number) => (
                    <div key={i} className={cn("flex items-start gap-1.5 text-[12px]", isDark ? "text-amber-400/80" : "text-amber-700/80")}>
                      <ShieldAlert className="w-3 h-3 flex-shrink-0 mt-0.5" />{note}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {sop.characterisation_sequence?.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Characterisation Sequence</p>
          <ol className="space-y-1.5">
            {sop.characterisation_sequence.map((cs: string, i: number) => (
              <li key={i} className="flex items-start gap-2 text-[13px] text-muted-foreground/80">
                <span className="text-primary/60 font-mono font-bold flex-shrink-0">{i + 1}.</span>{cs}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function ExportTab({ data }: { data: OptimiseResult }) {
  const { theme } = useTheme();
  const isDark = theme !== "light";
  const eln = data.eln_record;

  const handleDownload = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mj-labs-eln-${eln?.reaction_id ?? "record"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* PDF report download */}
      <button
        onClick={() => downloadOptimisePdf(data)}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 transition-colors font-medium text-sm"
      >
        <FileText className="w-4 h-4" />
        Download PDF Report
      </button>

      {/* ELN JSON download */}
      <button
        onClick={handleDownload}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-muted/30 border border-border/40 text-muted-foreground hover:bg-muted/50 transition-colors font-medium text-sm"
      >
        <Download className="w-4 h-4" />
        Download Full ELN Record (JSON)
      </button>

      {/* ELN Summary */}
      {eln && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">ELN / LIMS Record Preview</p>

          {eln.external_source?.source && (
            <div className="bg-violet-500/10 border border-violet-500/20 rounded-lg p-3 text-[13px]">
              <p className={cn("font-semibold", isDark ? "text-violet-400" : "text-violet-700")}>External Source: {eln.external_source.source}</p>
              {eln.external_source.citation && (
                <p className="text-muted-foreground/70 mt-0.5">{eln.external_source.citation}</p>
              )}
            </div>
          )}

          {[
            ["Reaction ID", eln.reaction_id],
            ["Setup Summary", eln.setup_summary],
            ["Outcome Summary", eln.simulated_outcome_summary],
            ["Best Conditions Applied", eln.best_conditions_applied],
            ["Safety Summary", eln.safety_summary],
          ].map(([label, val]) => val ? (
            <div key={label as string} className="bg-muted/20 rounded-lg p-3 border border-border/30">
              <p className="text-[12px] text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
              <p className="text-[13px] text-foreground/80">{val}</p>
            </div>
          ) : null)}

          {eln.characterisation_plan?.length > 0 && (
            <div className="bg-muted/20 rounded-lg p-3 border border-border/30">
              <p className="text-[12px] text-muted-foreground uppercase tracking-wider mb-2">Characterisation Plan</p>
              <ul className="space-y-1">
                {eln.characterisation_plan.map((cp: string, i: number) => (
                  <li key={i} className="flex items-start gap-1.5 text-[13px] text-foreground/70">
                    <span className="text-primary/50">·</span>{cp}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {eln.metadata && (
            <p className="text-[12px] text-muted-foreground/40 text-right">
              Generated by {eln.metadata.created_by} · v{eln.metadata.version} · {eln.metadata.created_at_utc}
            </p>
          )}
        </div>
      )}

      {/* Assessment result */}
      {data.assessment_result && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5" /> Assessment Result
          </p>
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="text-3xl font-black text-primary">{data.assessment_result.score_0_to_100}</div>
              <div className="text-muted-foreground text-sm">/ 100</div>
              <div className="flex gap-1 ml-auto">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className={cn("w-4 h-4", i < Math.round(data.assessment_result.score_0_to_100 / 20) ? "text-amber-400 fill-amber-400" : (isDark ? "text-white/10" : "text-muted/50"))} />
                ))}
              </div>
            </div>
            {data.assessment_result.subscores && (
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(data.assessment_result.subscores).map(([k, v]) => (
                  <div key={k} className="bg-muted/20 rounded px-2 py-1.5 text-[12px]">
                    <span className="text-muted-foreground capitalize">{k.replace("_", " ")}: </span>
                    <span className="font-bold text-foreground">{v as number}</span>
                  </div>
                ))}
              </div>
            )}
            {data.assessment_result.feedback?.length > 0 && (
              <div className="space-y-1.5 border-t border-border/30 pt-3">
                {data.assessment_result.feedback.map((fb: string, i: number) => (
                  <div key={i} className="flex items-start gap-1.5 text-[13px] text-muted-foreground">
                    <CheckCircle2 className="w-3 h-3 text-primary/60 flex-shrink-0 mt-0.5" />{fb}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Modal ─────────────────────────────────────────────────────────────────

export function OptimiseModal({ result, isOpen, onClose }: OptimiseModalProps) {
  const { theme } = useTheme();
  const isDark = theme !== "light";
  const [mode, setMode] = useState<Mode>("STANDARD");
  const [goal, setGoal] = useState<Goal>("MAX_YIELD");
  const [externalCitation, setExternalCitation] = useState("");
  const [externalConditions, setExternalConditions] = useState("");
  const [loading, setLoading] = useState(false);
  const [optimResult, setOptimResult] = useState<OptimiseResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>("overview");

  const BASE_URL = import.meta.env.BASE_URL ?? "/";

  async function runOptimisation() {
    setLoading(true);
    setError(null);
    setOptimResult(null);

    const reactionContext = JSON.stringify({
      name: result.reactionName,
      type: result.reactionType,
      products: result.products,
      mechanism: result.mechanismDescription,
      safety: result.safetyWarnings,
      conditions: result.conditions,
    });

    // Structured BASE_REACTION: the actual lab reaction the optimiser must stay faithful to.
    // This prevents the LLM from substituting arbitrary reagents or inventing a different product.
    const baseReaction = {
      target_product: Array.isArray(result.products)
        ? result.products.map((p: any) => p.name ?? p).join(", ")
        : result.reactionName,
      reactants: Array.isArray((result as any).reactants)
        ? (result as any).reactants
        : [],
      reagents: Array.isArray((result as any).reagents)
        ? (result as any).reagents
        : [],
      solvents: Array.isArray((result as any).solvents)
        ? (result as any).solvents
        : [],
      conditions: result.conditions ?? {},
      reaction_type: result.reactionType ?? "unknown",
      stoichiometry_constraint: "optimisation must not change the overall transformation or target product",
    };

    try {
      const body: any = {
        reactionContext,
        baseReaction,
        mode,
        optimisationGoal: goal,
      };

      if (mode === "EXTERNAL_ROUTE_STEP" && externalCitation) {
        body.externalRouteContext = {
          source: "LITERATURE",
          citation: externalCitation,
          originalConditionsText: externalConditions,
        };
      }

      const apiUrl = `${BASE_URL}api/reactions/optimise`.replace(/\/\//g, "/").replace(":/", "://");
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setOptimResult(data);
      setActiveTab("overview");
    } catch (e: any) {
      setError(e?.message ?? "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  const hasMechanism = !!optimResult && (
    (Array.isArray(optimResult.mechanism?.key_steps) && optimResult.mechanism.key_steps.length > 0) ||
    (Array.isArray(optimResult.mechanism?.steps) && optimResult.mechanism.steps.length > 0) ||
    !!optimResult.mechanism?.summary
  );

  const tabs: { id: ResultTab; label: string; icon: any }[] = [
    { id: "overview", label: "Best Conditions", icon: Target },
    ...(hasMechanism ? [{ id: "mechanism" as ResultTab, label: "Mechanism", icon: ListOrdered }] : []),
    { id: "doe", label: "DoE Preview", icon: BarChart3 },
    { id: "safety", label: "Safety", icon: ShieldAlert },
    { id: "sop", label: "SOP", icon: ClipboardList },
    { id: "export", label: "Export", icon: Download },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60]"
            onClick={onClose}
          />
          <div className="fixed inset-0 z-[61] flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: "spring", damping: 28, stiffness: 360 }}
              className="pointer-events-auto w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-card border border-border shadow-2xl overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center gap-3 px-5 py-4 border-b border-border/40 bg-muted/10 flex-shrink-0">
                <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center">
                  <Zap className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-foreground tracking-wide">Reaction Optimisation Engine</h2>
                  <p className="text-[12px] text-muted-foreground/60">{result.reactionName}</p>
                </div>
                <button onClick={onClose} className="ml-auto w-7 h-7 rounded-lg bg-muted/20 hover:bg-muted/40 flex items-center justify-center transition-colors">
                  <X className="w-3.5 h-3.5 text-muted-foreground" />
                </button>
              </div>

              <div className="flex flex-1 overflow-hidden">
                {/* Left sidebar — config */}
                <div className="w-56 flex-shrink-0 border-r border-border/40 bg-muted/10 flex flex-col p-4 gap-4 overflow-y-auto">
                  {/* Mode */}
                  <div className="space-y-2">
                    <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Mode</p>
                    {([
                      ["STANDARD", "Standard", Beaker],
                      ["EXTERNAL_ROUTE_STEP", "External Route", FlaskConical],
                      ["ASSESSMENT", "Assessment", GraduationCap],
                    ] as const).map(([m, label, Icon]) => (
                      <button
                        key={m}
                        onClick={() => setMode(m as Mode)}
                        className={cn(
                          "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors",
                          mode === m
                            ? "bg-primary/15 border border-primary/30 text-primary"
                            : "bg-muted/10 border border-border/40 text-muted-foreground hover:bg-muted/20"
                        )}
                      >
                        <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Goal */}
                  <div className="space-y-2">
                    <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Goal</p>
                    {([
                      ["MAX_YIELD", "Max Yield", Target, "text-emerald-400"],
                      ["SAFER_GREENER", "Safer / Greener", Leaf, "text-green-400"],
                      ["SHORTEST_TIME", "Shortest Time", Clock, "text-blue-400"],
                    ] as const).map(([g, label, Icon, col]) => (
                      <button
                        key={g}
                        onClick={() => setGoal(g as Goal)}
                        className={cn(
                          "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors",
                          goal === g
                            ? "bg-muted/30 border border-border/60 text-foreground"
                            : "bg-muted/10 border border-border/40 text-muted-foreground hover:bg-muted/20"
                        )}
                      >
                        <Icon className={cn("w-3.5 h-3.5 flex-shrink-0", goal === g ? col : "")} />
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* External context */}
                  {mode === "EXTERNAL_ROUTE_STEP" && (
                    <div className="space-y-2">
                      <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Literature Reference</p>
                      <input
                        value={externalCitation}
                        onChange={e => setExternalCitation(e.target.value)}
                        placeholder="DOI or citation"
                        className="w-full px-2 py-1.5 bg-background border border-border/50 rounded-lg text-[13px] text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary/40"
                      />
                      <textarea
                        value={externalConditions}
                        onChange={e => setExternalConditions(e.target.value)}
                        placeholder="Original conditions text…"
                        rows={3}
                        className="w-full px-2 py-1.5 bg-background border border-border/50 rounded-lg text-[13px] text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary/40 resize-none"
                      />
                    </div>
                  )}

                  {/* Run button */}
                  <button
                    onClick={runOptimisation}
                    disabled={loading}
                    className="w-full mt-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-[14px] hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {loading ? (
                      <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Running…</>
                    ) : (
                      <><Zap className="w-3.5 h-3.5" /> Optimise</>
                    )}
                  </button>
                </div>

                {/* Main content */}
                <div className="flex-1 flex flex-col overflow-hidden">
                  {!optimResult && !loading && !error && (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                        <Settings2 className="w-7 h-7 text-primary/60" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-foreground/70">Configure & Run</p>
                        <p className="text-[13px] text-muted-foreground/50 mt-1 max-w-xs">
                          Select a mode and optimisation goal, then click Optimise to get AI-powered condition recommendations, safety analysis, SOP, and ELN export.
                        </p>
                      </div>
                    </div>
                  )}

                  {loading && (
                    <div className="flex-1 flex flex-col items-center justify-center gap-4">
                      <Loader2 className="w-8 h-8 text-primary animate-spin" />
                      <p className="text-sm text-muted-foreground">Analysing reaction and generating optimised conditions…</p>
                    </div>
                  )}

                  {error && (
                    <div className="flex-1 flex items-center justify-center p-8">
                      <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-center max-w-sm">
                        <p className="text-sm text-destructive font-semibold">Optimisation failed</p>
                        <p className="text-[13px] text-muted-foreground mt-1">{error}</p>
                      </div>
                    </div>
                  )}

                  {optimResult && !loading && (
                    <>
                      {/* Tab bar */}
                      <div className="flex border-b border-border/40 px-4 gap-1 flex-shrink-0 bg-muted/10 overflow-x-auto">
                        {tabs.map(tab => {
                          const Icon = tab.icon;
                          return (
                            <button
                              key={tab.id}
                              onClick={() => setActiveTab(tab.id)}
                              className={cn(
                                "flex items-center gap-1.5 px-3 py-3 text-[13px] font-medium border-b-2 transition-colors whitespace-nowrap",
                                activeTab === tab.id
                                  ? "border-primary text-primary"
                                  : "border-transparent text-muted-foreground hover:text-foreground"
                              )}
                            >
                              <Icon className="w-3 h-3" />
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Tab content */}
                      <div className="flex-1 overflow-y-auto p-5">
                        {activeTab === "overview" && <OverviewTab data={optimResult} />}
                        {activeTab === "mechanism" && <MechanismTab data={optimResult} />}
                        {activeTab === "doe" && <DoeTab data={optimResult} />}
                        {activeTab === "safety" && <SafetyTab data={optimResult} />}
                        {activeTab === "sop" && <SopTab data={optimResult} />}
                        {activeTab === "export" && <ExportTab data={optimResult} />}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
