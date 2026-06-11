import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useShell } from "@/components/shell/AppShell";
import { LabProvider, useLab } from "@/hooks/use-lab-state";
import { ChemicalLibrary } from "@/components/lab/chemical-library";
import { WorkspaceControls } from "@/components/lab/workspace-controls";
import { LabScene } from "@/components/lab/lab-scene";
import { ResultModal, type StepResult } from "@/components/lab/result-modal";
import { HistoryDrawer } from "@/components/lab/history-drawer";
import { GuideChat } from "@/components/lab/guide-chat";
import { ScanReactionDialog } from "@/components/lab/scan-reaction-dialog";
import { useTestReaction, useGetChemicals } from "@workspace/api-client-react";
import { consumePendingImport, convertImportToSteps } from "@/lib/routeImport";
import { useToast } from "@/hooks/use-toast";
import type { ReactionResult } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactionStep } from "@/hooks/use-lab-state";
import { Lock, ShieldAlert, Building2, X, FlaskConical, Loader2, Download, Clock, Pencil, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import jsPDF from "jspdf";
import {
  saveLabRecoveryDraft,
  getLabRecoveryDraft,
  clearLabRecoveryDraft,
  getLabSession,
  type LabRecoveryDraft,
} from "@/lib/formulation-storage";
import { useLabName } from "@/hooks/use-lab-name";

// ── Lab Report Preview Modal ─────────────────────────────────────────────────

function writeMechanismToPdf(
  doc: jsPDF,
  res: any,
  margin: number,
  pageW: number,
  y: number,
): number {
  if (!res?.reaction_mechanism?.summary) return y;
  if (y > 260) { doc.addPage(); y = 18; }
  doc.setFontSize(9).setFont("helvetica", "bold");
  doc.text("Mechanism:", margin + 4, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  const wrapped = doc.splitTextToSize(res.reaction_mechanism.summary, pageW - margin * 2 - 4);
  if (y + wrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
  doc.text(wrapped, margin + 6, y);
  y += wrapped.length * 4.5;
  const mechSteps: any[] = Array.isArray(res.reaction_mechanism.steps)
    ? res.reaction_mechanism.steps
    : Array.isArray(res.reaction_mechanism.key_steps)
    ? res.reaction_mechanism.key_steps
    : [];
  if (mechSteps.length > 0) {
    y += 2;
    mechSteps.forEach((ms: any, mi: number) => {
      const stepTxt = typeof ms === "string" ? ms : ms.description ?? String(ms);
      const line = `${mi + 1}. ${stepTxt}`;
      const wrappedStep = doc.splitTextToSize(line, pageW - margin * 2 - 8);
      if (y + wrappedStep.length * 4.5 > 275) { doc.addPage(); y = 18; }
      doc.text(wrappedStep, margin + 8, y);
      y += wrappedStep.length * 4.5 + 1;
    });
  }
  return y;
}

function renderMechanismSteps(res: any) {
  if (!res?.reaction_mechanism?.summary) return null;
  const mechSteps: any[] = Array.isArray(res.reaction_mechanism.steps)
    ? res.reaction_mechanism.steps
    : Array.isArray(res.reaction_mechanism.key_steps)
    ? res.reaction_mechanism.key_steps
    : [];
  return (
    <div>
      <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Mechanism</div>
      <p style={{ fontSize: 13, color: "#475569", margin: "0 0 6px", lineHeight: 1.55 }}>{res.reaction_mechanism.summary}</p>
      {mechSteps.length > 0 && (
        <ol style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {mechSteps.map((ms: any, mi: number) => {
            const txt = typeof ms === "string" ? ms : ms.description ?? String(ms);
            return (
              <li key={mi} style={{ fontSize: 13, color: "#334155", padding: "2px 0 2px 24px", position: "relative", lineHeight: 1.5 }}>
                <span style={{ position: "absolute", left: 0, color: "#0f766e", fontWeight: 700, minWidth: 18 }}>{mi + 1}.</span>
                {txt}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function downloadLabReportPdf(stepResults: StepResult[], result: ReactionResult | null) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 18;

  doc.setFontSize(16).setFont("helvetica", "bold");
  doc.text("Virtual Chemistry Lab — Reaction Report", margin, y);
  y += 7;
  doc.setFontSize(9).setFont("helvetica", "normal").setTextColor(120);
  doc.text(`Generated: ${new Date().toLocaleString()}`, margin, y);
  y += 8;
  doc.setTextColor(0);

  if (stepResults && stepResults.length > 0) {
    stepResults.forEach((step, si) => {
      if (y > 260) { doc.addPage(); y = 18; }
      doc.setFontSize(11).setFont("helvetica", "bold");
      doc.text(`Step ${si + 1}: ${step.stepLabel} (${step.stepDuration} min)`, margin, y);
      y += 6;

      const res = step.result as any;
      if (res?.products && Array.isArray(res.products)) {
        doc.setFontSize(9).setFont("helvetica", "bold");
        doc.text("Products:", margin + 4, y);
        y += 5;
        doc.setFont("helvetica", "normal");
        res.products.forEach((p: any) => {
          const line = `• ${p.name ?? p}${p.yield_percent != null ? `  (${p.yield_percent}% yield)` : ""}`;
          const wrapped = doc.splitTextToSize(line, pageW - margin * 2 - 4);
          if (y + wrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
          doc.text(wrapped, margin + 6, y);
          y += wrapped.length * 4.5;
        });
      }

      if (res?.safety_considerations && Array.isArray(res.safety_considerations) && res.safety_considerations.length > 0) {
        if (y > 260) { doc.addPage(); y = 18; }
        doc.setFontSize(9).setFont("helvetica", "bold");
        doc.text("Safety:", margin + 4, y);
        y += 5;
        doc.setFont("helvetica", "normal");
        res.safety_considerations.slice(0, 3).forEach((s: any) => {
          const txt = typeof s === "string" ? s : s.description ?? String(s);
          const wrapped = doc.splitTextToSize(`• ${txt}`, pageW - margin * 2 - 4);
          if (y + wrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
          doc.text(wrapped, margin + 6, y);
          y += wrapped.length * 4.5;
        });
      }

      y = writeMechanismToPdf(doc, res, margin, pageW, y);

      y += 4;
    });
  } else {
    const res = result as any;
    if (res?.products && Array.isArray(res.products)) {
      doc.setFontSize(11).setFont("helvetica", "bold");
      doc.text("Products", margin, y); y += 6;
      doc.setFontSize(9).setFont("helvetica", "normal");
      res.products.forEach((p: any) => {
        const line = `• ${p.name ?? p}${p.yield_percent != null ? `  (${p.yield_percent}% yield)` : ""}`;
        doc.text(doc.splitTextToSize(line, pageW - margin * 2), margin + 4, y);
        y += 5;
      });
    }

    if (res?.safety_considerations && Array.isArray(res.safety_considerations) && res.safety_considerations.length > 0) {
      if (y > 260) { doc.addPage(); y = 18; }
      doc.setFontSize(9).setFont("helvetica", "bold");
      doc.text("Safety:", margin + 4, y);
      y += 5;
      doc.setFont("helvetica", "normal");
      res.safety_considerations.slice(0, 3).forEach((s: any) => {
        const txt = typeof s === "string" ? s : s.description ?? String(s);
        const wrapped = doc.splitTextToSize(`• ${txt}`, pageW - margin * 2 - 4);
        if (y + wrapped.length * 4.5 > 275) { doc.addPage(); y = 18; }
        doc.text(wrapped, margin + 6, y);
        y += wrapped.length * 4.5;
      });
    }

    y = writeMechanismToPdf(doc, res, margin, pageW, y);
  }

  // Stamp footer on every page: border-top line + title left, page N of M right
  const totalPages = doc.internal.getNumberOfPages();
  const pageH = doc.internal.pageSize.getHeight();
  const footerTitle = "Virtual Chemistry Lab — Reaction Report";
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(180).setLineWidth(0.3);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);
    doc.setFontSize(8).setFont("helvetica", "normal").setTextColor(150);
    doc.text(footerTitle, margin, pageH - 7);
    doc.text(`Page ${i} of ${totalPages}`, pageW - margin, pageH - 7, { align: "right" });
  }

  doc.save(`lab-reaction-report-${Date.now()}.pdf`);
}

function LabReportPreviewModal({
  stepResults,
  result,
  onClose,
}: {
  stepResults: StepResult[];
  result: ReactionResult | null;
  onClose: () => void;
}) {
  const timestamp = new Date().toLocaleString();
  const { labName, setLabName } = useLabName();
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(labName);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  useEffect(() => {
    if (editingName) nameInputRef.current?.focus();
  }, [editingName]);

  function commitName() {
    setLabName(nameInput);
    setEditingName(false);
  }

  const activeSteps = stepResults.length > 0 ? stepResults : null;

  return (
    <>
    <div
      className="fixed inset-0 z-[300] bg-black/55 flex items-start justify-center overflow-y-auto py-8 px-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        id="vcl-lab-preview"
        className="relative bg-white text-slate-800 w-full max-w-3xl rounded shadow-2xl"
        style={{ fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif" }}
      >
        {/* Action bar */}
        <div className="vcl-preview-no-print flex items-center justify-between gap-2 px-5 py-3 border-b border-slate-200 bg-slate-50 rounded-t sticky top-0 z-10">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold text-slate-700 whitespace-nowrap">Preview — Reaction Report</span>
            <span className="text-slate-300">·</span>
            {editingName ? (
              <form
                onSubmit={(e) => { e.preventDefault(); commitName(); }}
                className="flex items-center gap-1"
              >
                <input
                  ref={nameInputRef}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onBlur={commitName}
                  className="text-xs border border-slate-300 rounded px-2 py-0.5 text-slate-700 bg-white focus:outline-none focus:border-teal-400 w-36"
                  placeholder="Lab / org name"
                />
                <button type="submit" className="text-teal-600 hover:text-teal-700 p-0.5">
                  <Check className="w-3 h-3" />
                </button>
              </form>
            ) : (
              <button
                onClick={() => { setNameInput(labName); setEditingName(true); }}
                className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 transition-colors group"
                title="Customise footer label"
              >
                <span className="font-mono">{labName}</span>
                <Pencil className="w-2.5 h-2.5 opacity-0 group-hover:opacity-60 transition-opacity" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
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
              onClick={() => downloadLabReportPdf(stepResults, result)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-blue-400 bg-blue-600 hover:bg-blue-700 text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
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

        {/* Content */}
        <div className="p-8">
          {/* Header banner */}
          <div style={{ background: "#0f766e", borderRadius: 6, padding: "12px 16px", marginBottom: 20 }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#fff", marginBottom: 2 }}>{labName} — Virtual Chemistry Lab</div>
            <div style={{ fontSize: 13, color: "#99f6e4", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Reaction Report</span>
              <span style={{ flexShrink: 0, marginLeft: 16 }}>{timestamp}</span>
            </div>
          </div>

          <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 18px", color: "#1e293b" }}>
            Reaction Report
          </h2>

          {activeSteps ? (
            activeSteps.map((step, si) => {
              const res = step.result as any;
              return (
                <div key={si} style={{ marginBottom: 20, paddingBottom: 20, borderBottom: si < activeSteps.length - 1 ? "1px solid #e2e8f0" : "none" }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: "#1e293b", margin: "0 0 8px" }}>
                    Step {si + 1}: {step.stepLabel}
                    <span style={{ fontWeight: 400, color: "#64748b", marginLeft: 8, fontSize: 13 }}>({step.stepDuration} min)</span>
                  </h3>

                  {res?.products && Array.isArray(res.products) && res.products.length > 0 && (
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 5 }}>Products</div>
                      <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                        {res.products.map((p: any, pi: number) => (
                          <li key={pi} style={{ fontSize: 14, color: "#334155", padding: "2px 0 2px 12px", position: "relative" }}>
                            <span style={{ position: "absolute", left: 0, color: "#0f766e" }}>•</span>
                            {p.name ?? String(p)}
                            {p.yield_percent != null && (
                              <span style={{ marginLeft: 8, fontSize: 13, color: "#64748b" }}>{p.yield_percent}% yield</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {res?.safety_considerations && Array.isArray(res.safety_considerations) && res.safety_considerations.length > 0 && (
                    <div style={{ marginBottom: 10, background: "#fff7ed", borderRadius: 4, padding: "8px 10px" }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#c2410c", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 5 }}>Safety</div>
                      <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                        {res.safety_considerations.slice(0, 4).map((s: any, si2: number) => {
                          const txt = typeof s === "string" ? s : s.description ?? String(s);
                          return (
                            <li key={si2} style={{ fontSize: 13, color: "#7c3c1c", padding: "2px 0 2px 12px", position: "relative" }}>
                              <span style={{ position: "absolute", left: 0, color: "#c2410c" }}>•</span>
                              {txt}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {renderMechanismSteps(res)}
                </div>
              );
            })
          ) : result ? (
            (() => {
              const res = result as any;
              return (
                <div>
                  {res?.products && Array.isArray(res.products) && (
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 5 }}>Products</div>
                      <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                        {res.products.map((p: any, pi: number) => (
                          <li key={pi} style={{ fontSize: 14, color: "#334155", padding: "2px 0 2px 12px", position: "relative" }}>
                            <span style={{ position: "absolute", left: 0, color: "#0f766e" }}>•</span>
                            {p.name ?? String(p)}
                            {p.yield_percent != null && (
                              <span style={{ marginLeft: 8, fontSize: 13, color: "#64748b" }}>{p.yield_percent}% yield</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {res?.safety_considerations && Array.isArray(res.safety_considerations) && res.safety_considerations.length > 0 && (
                    <div style={{ marginBottom: 10, background: "#fff7ed", borderRadius: 4, padding: "8px 10px" }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#c2410c", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 5 }}>Safety</div>
                      <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                        {res.safety_considerations.slice(0, 4).map((s: any, si: number) => {
                          const txt = typeof s === "string" ? s : s.description ?? String(s);
                          return (
                            <li key={si} style={{ fontSize: 13, color: "#7c3c1c", padding: "2px 0 2px 12px", position: "relative" }}>
                              <span style={{ position: "absolute", left: 0, color: "#c2410c" }}>•</span>
                              {txt}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {renderMechanismSteps(res)}
                </div>
              );
            })()
          ) : (
            <p style={{ fontSize: 14, color: "#94a3b8", fontStyle: "italic" }}>No results to preview.</p>
          )}
        </div>
      </div>
    </div>
    </>
  );
}

// ── Explosive compound IDs present in the chemical database ─────────────────
const EXPLOSIVE_IDS = new Set([
  "nitroglycerin","picric-acid","ammonium-nitrate","nitrocellulose",
  "tnt","trinitrotoluene","rdx","hmx","petn","tatp","hmtd",
  "lead-azide","mercury-fulminate","lead-styphnate","nitrogen-triiodide",
]);

const EXPLOSIVE_ID_PATTERNS = [
  /trinitro/i, /nitroglycerin/i, /picric/i, /azide/i, /fulminate/i,
  /styphnate/i, /(rdx|hmx|petn|tatp|hmtd|tatb|anfo)/i, /guncotton/i,
];

function isExplosiveChemical(chemicalId: string): boolean {
  const id = chemicalId.toLowerCase();
  if (EXPLOSIVE_IDS.has(id)) return true;
  return EXPLOSIVE_ID_PATTERNS.some(p => p.test(id));
}

const APPROVED_INSTITUTIONS_LAB = ["DRDO","BARC","ISRO","DSTL","LLNL","LANL","SNL","ANL","PNNL","NRL","ARL","DERA"];

function MJLabsLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="28" height="28" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <polygon points="20,2 36,11 36,29 20,38 4,29 4,11" fill="hsl(187 55% 42% / 0.12)" stroke="hsl(187 55% 42% / 0.6)" strokeWidth="1.5" />
        <path d="M15 10 L15 20 L10 30 L30 30 L25 20 L25 10 Z" fill="none" stroke="hsl(187 55% 42% / 0.8)" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M12 26 L28 26 L25 30 L15 30 Z" fill="hsl(187 55% 42% / 0.5)" />
        <circle cx="17" cy="24" r="1.2" fill="hsl(187 55% 55%)" opacity="0.9" />
        <circle cx="23" cy="25" r="1" fill="hsl(187 55% 55%)" opacity="0.7" />
        <rect x="14" y="9" width="12" height="1.5" rx="0.75" fill="hsl(187 55% 42% / 0.7)" />
      </svg>
      <div>
        <h1 className="text-sm font-bold tracking-[0.12em] text-foreground/90 leading-none uppercase">
          MJ Labs
        </h1>
        <p className="text-[11px] text-muted-foreground/60 tracking-[0.15em] uppercase leading-none mt-0.5 font-mono">
          Chemistry Platform
        </p>
      </div>
    </div>
  );
}

/** Build the hypothesis string for one step.
 *
 * Special case — compound_characterization_mode:
 *   If exactly ONE resolved (non-unresolved) chemical is in the step AND at least one
 *   characterization technique is selected, the backend should characterize the single
 *   compound rather than run a reaction analysis.  We signal this with a MODE: prefix
 *   that the backend detects to switch system prompts.
 */
function buildHypothesis(step: ReactionStep, stepIndex: number, totalSteps: number): string {
  const resolvedChemicals = step.chemicals.filter(c => !c.chemicalId.startsWith("unresolved_"));

  const charNames =
    step.characterizations.length > 0
      ? step.characterizations.map(t => `${t.abbr} (${t.name})`).join(", ")
      : "";

  // ── Single-compound characterization mode ────────────────────────────────
  if (resolvedChemicals.length === 1 && step.characterizations.length > 0) {
    const chem = resolvedChemicals[0];
    const name    = chem.chemicalData?.name    ?? chem.chemicalId;
    const formula = chem.chemicalData?.formula ?? "";
    return [
      "MODE:compound_characterization",
      `compound: ${name}`,
      formula ? `formula: ${formula}` : null,
      charNames ? `characterization_techniques: ${charNames}` : null,
    ].filter(Boolean).join(" | ");
  }

  // ── Standard reaction analysis mode ──────────────────────────────────────
  const equipmentNames =
    step.equipment.length > 0
      ? step.equipment.map(e => e.name).join(", ")
      : "Standard glassware (beaker, Erlenmeyer flask)";

  return [
    totalSteps > 1 ? `This is Step ${stepIndex + 1} of ${totalSteps} (${step.label}, ${step.duration} min)` : null,
    `Equipment in use: ${equipmentNames}`,
    charNames ? `Characterization techniques: ${charNames}` : null,
    `Predict all possible reaction products and analyze the chemistry at ${step.temperature}°C and ${step.pressure} atm.`,
  ]
    .filter(Boolean)
    .join(" | ");
}

/** Run one step via the API — wraps the mutation in a promise */
function runStep(
  step: ReactionStep,
  stepIndex: number,
  totalSteps: number,
  mutate: ReturnType<typeof useTestReaction>["mutate"]
): Promise<ReactionResult> {
  return new Promise((resolve, reject) => {
    mutate(
      {
        data: {
          hypothesis: buildHypothesis(step, stepIndex, totalSteps),
          temperature: step.temperature,
          pressure: step.pressure,
          atmosphere: step.atmosphere as any,
          stirring: step.stirring as any,
          equipmentParams: step.equipmentParams as any,
          chemicals: step.chemicals.map(c => ({
            chemicalId: c.chemicalId,
            amount: c.amount,
            unit: c.unit,
          })),
        },
      },
      { onSuccess: resolve, onError: reject }
    );
  });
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

function LabContent() {
  const { labName } = useLabName();
  const { steps, loadSteps } = useLab();
  const testReaction = useTestReaction();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const { data: chemicalsList } = useGetChemicals();

  // Unmatched chemicals from route/scan import — must be declared before
  // tryConsumePendingImport (which calls setUnmatchedImportChemicals).
  const [unmatchedImportChemicals, setUnmatchedImportChemicals] = useState<string[]>([]);
  const [isSavingCustom, setIsSavingCustom] = useState(false);

  // ── Recovery draft ──────────────────────────────────────────────────────────
  // Suppress the banner when a live sessionStorage session already exists —
  // the hook has already hydrated state from it, so the older localStorage
  // draft is superseded. Mirrors the SS_RETRO_KEY suppression in RetroPage.
  const [recoveryDraft, setRecoveryDraft] = useState<LabRecoveryDraft | null>(() => {
    const draft = getLabRecoveryDraft();
    if (!draft) return null;
    try {
      const session = getLabSession();
      if (session?.steps?.some((s: { chemicals?: unknown[] }) => (s.chemicals?.length ?? 0) > 0)) {
        clearLabRecoveryDraft();
        return null;
      }
    } catch { /* ignore */ }
    return draft;
  });

  // ── Shell (must be before auto-save effect so setStatusMessage is in scope) ──
  const { topOffset, bottomOffset, registerRun, registerExportPdf, registerPrint, registerSave, setCurrentFormulationName, setStatusMessage, setLastAutoSavedAt } = useShell();

  // Keep a ref to the latest steps for the beforeunload handler (avoids stale closure)
  const stepsForDraftRef = useRef(steps);
  useEffect(() => { stepsForDraftRef.current = steps; }, [steps]);

  // Track whether the one-time first-save flash has already fired.
  // Pre-set to true when steps already have chemicals (e.g. restored from a draft)
  // so we don't flash spuriously on mount.
  const hasFirstSavedRef = useRef(steps.some(s => s.chemicals.length > 0));

  // Hold the revert-timer id in a ref so it survives re-runs of the detection
  // effect without being cancelled by effect cleanup.
  const firstSaveFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clear the revert timer on unmount only.
  useEffect(() => {
    return () => {
      if (firstSaveFlashTimerRef.current !== null) clearTimeout(firstSaveFlashTimerRef.current);
    };
  }, []);

  // Fire an immediate save + "Auto-saved" flash the very first time a chemical
  // is added to any step, so new users don't wait up to 60 s for feedback.
  // The effect intentionally returns no cleanup so subsequent steps changes
  // (e.g. adding a second chemical within 3 s) do not cancel the revert timer.
  useEffect(() => {
    if (hasFirstSavedRef.current) return;
    const hasMeaningfulWork = steps.some(step => step.chemicals.length > 0);
    if (!hasMeaningfulWork) return;
    hasFirstSavedRef.current = true;
    saveLabRecoveryDraft({ savedAt: new Date().toISOString(), steps, activeStepIndex: 0 });
    setLastAutoSavedAt(new Date());
    setStatusMessage("Auto-saved");
    firstSaveFlashTimerRef.current = setTimeout(() => {
      setStatusMessage("Virtual Chemistry Lab");
      firstSaveFlashTimerRef.current = null;
    }, 3000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steps, setStatusMessage, setLastAutoSavedAt]);

  // Write a recovery draft every 60 s and synchronously on tab close.
  // Interval writes flash "Auto-saved" in the status bar for 3 s then revert.
  // beforeunload writes are silent (the tab is closing).
  useEffect(() => {
    function writeDraft() {
      const s = stepsForDraftRef.current;
      const hasMeaningfulWork = s.some(step => step.chemicals.length > 0);
      if (!hasMeaningfulWork) return;
      saveLabRecoveryDraft({ savedAt: new Date().toISOString(), steps: s, activeStepIndex: 0 });
    }
    let flashTimer: ReturnType<typeof setTimeout>;
    function writeDraftAndFlash() {
      writeDraft();
      setLastAutoSavedAt(new Date());
      setStatusMessage("Auto-saved");
      flashTimer = setTimeout(() => {
        setStatusMessage("Virtual Chemistry Lab");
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

  // Register the toolbar Save button (and Ctrl+S via MenuBar's global handler) —
  // writes the same recovery draft. Ctrl+S is routed here via MenuBar → onSave,
  // so no separate window keydown listener is needed on this page.
  // Uses "" as the currentFormulationName sentinel so handleSave bypasses the
  // Ballistics-style "Save As" name dialog while leaving the document title unchanged.
  useEffect(() => {
    let flashTimer: ReturnType<typeof setTimeout>;
    setCurrentFormulationName("");
    registerSave(() => {
      const s = stepsForDraftRef.current;
      const hasMeaningfulWork = s.some(step => step.chemicals.length > 0);
      if (!hasMeaningfulWork) return;
      saveLabRecoveryDraft({ savedAt: new Date().toISOString(), steps: s, activeStepIndex: 0 });
      setLastAutoSavedAt(new Date());
      setStatusMessage("Saved");
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => setStatusMessage("Virtual Chemistry Lab"), 3000);
    });
    return () => {
      clearTimeout(flashTimer);
      registerSave(null);
      setCurrentFormulationName(null);
    };
  }, [registerSave, setCurrentFormulationName, setStatusMessage, setLastAutoSavedAt]);

  // Centralized: consume any pending import handoff (from RetroPage or the
  // Scan dialog) and apply it to the workspace. Returns true when something
  // was loaded so callers can react accordingly.
  const tryConsumePendingImport = useCallback((): boolean => {
    if (!chemicalsList) return false;
    const pending = consumePendingImport();
    if (!pending) return false;
    const chems = (chemicalsList as any).chemicals ?? chemicalsList;
    const list = Array.isArray(chems) ? chems : [];
    const result = convertImportToSteps(pending, list);

    const matchedCount  = result.steps.reduce((n, s) => n + s.chemicals.length, 0);
    const blockedCount  = result.blockedChemicals?.length ?? 0;
    const totalAttempted = matchedCount + blockedCount;

    if (totalAttempted === 0) {
      toast({
        title: pending.source === "scan" ? "Scan had no usable chemicals" : "Import had no usable chemicals",
        description: "The route did not contain any chemicals.",
        variant: "destructive",
      });
      return false;
    }

    // Only load steps that contain at least one matched chemical
    const usableSteps = result.steps.filter(s => s.chemicals.length > 0);
    if (usableSteps.length > 0) {
      loadSteps(usableSteps);
    }

    // Surface blocked chemicals in the persistent banner so the user can
    // save them as custom materials and retry the import.
    if (blockedCount > 0) {
      setUnmatchedImportChemicals(result.blockedChemicals.map(b => b.name));
    }

    const summary = [
      usableSteps.length > 0 ? `${usableSteps.length} step${usableSteps.length === 1 ? "" : "s"} loaded` : "No steps loaded",
      matchedCount > 0 ? `${matchedCount} reagent${matchedCount === 1 ? "" : "s"} matched` : null,
      blockedCount > 0 ? `${blockedCount} unresolved — see banner below` : null,
      result.unmatchedEquipment.length > 0 ? `${result.unmatchedEquipment.length} equipment unmatched` : null,
      result.defaultedAmounts.length > 0 ? `${result.defaultedAmounts.length} amount${result.defaultedAmounts.length === 1 ? "" : "s"} defaulted` : null,
    ].filter(Boolean).join(" · ");

    toast({
      title: pending.source === "scan" ? "Scanned reaction loaded" : "Route imported",
      description: `${pending.title}\n${summary}${
        result.defaultedAmounts.length > 0
          ? `\nVerify quantities: ${result.defaultedAmounts.slice(0, 5).join(", ")}${result.defaultedAmounts.length > 5 ? "…" : ""}`
          : ""
      }`,
      variant: blockedCount > 0 && matchedCount === 0 ? "destructive" : "default",
    });
    return true;
  }, [chemicalsList, loadSteps, toast, setUnmatchedImportChemicals]);

  // On mount (and once the chemicals list is available), check for a pending
  // handoff stored by RetroPage's "Import to Virtual Lab" navigation.
  useEffect(() => {
    tryConsumePendingImport();
  }, [tryConsumePendingImport]);

  const [scanOpen, setScanOpen] = useState(false);
  const [isReacting, setIsReacting] = useState(false);
  const [reactingStep, setReactingStep] = useState<{ current: number; total: number } | null>(null);
  const [result, setResult] = useState<ReactionResult | null>(null);
  const [stepResults, setStepResults] = useState<StepResult[]>([]);
  const [showResult, setShowResult] = useState(false);

  // ARM / Authorization state
  const [armEnabled, setArmEnabled] = useState(false);
  const [armInstitution, setArmInstitution] = useState("DRDO");
  const [showArmPanel, setShowArmPanel] = useState(false);

  // Explosive detection
  const allChemicals = steps.flatMap(s => s.chemicals);
  const explosiveChemicals = allChemicals.filter(c => isExplosiveChemical(c.chemicalId));
  const hasExplosives = explosiveChemicals.length > 0;

  const hasAnyChemical = steps.some(s => s.chemicals.length > 0);

  // Save unmatched import chemicals as custom / unresolved materials so the
  // user can find them in the Reagent Library on their next import attempt.
  const handleSaveUnmatchedAsCustom = async () => {
    if (!unmatchedImportChemicals.length) return;
    setIsSavingCustom(true);
    try {
      let saved = 0;
      let deduped = 0;
      for (const name of unmatchedImportChemicals) {
        const resp = await fetch("/api/custom-materials", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, material_class: "imported_unknown", review_required: true }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.deduped) deduped++;
          else saved++;
        }
      }
      // Refresh the merged chemicals list so future imports can match these entries.
      await queryClient.invalidateQueries({ queryKey: ["/api/chemicals"] });
      toast({
        title: `${saved} material${saved === 1 ? "" : "s"} saved${deduped > 0 ? ` · ${deduped} already existed` : ""}`,
        description: "Added to Custom Materials. They will auto-match on your next import.",
      });
      setUnmatchedImportChemicals([]);
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message ?? "Unknown error", variant: "destructive" });
    } finally {
      setIsSavingCustom(false);
    }
  };

  const handleReact = async () => {
    if (!hasAnyChemical) {
      toast({
        title: "No Reagents",
        description: "Add at least one chemical to a step first.",
        variant: "destructive",
      });
      return;
    }

    // Block explosive compounds unless ARM is enabled
    if (hasExplosives && !armEnabled) {
      setShowArmPanel(true);
      return;
    }

    // Only run steps that have at least one chemical
    const activeSteps = steps.filter(s => s.chemicals.length > 0);
    setIsReacting(true);
    setStepResults([]);

    const collectedSteps: StepResult[] = [];
    let lastResult: ReactionResult | null = null;

    try {
      for (let i = 0; i < activeSteps.length; i++) {
        const step = activeSteps[i];
        setReactingStep({ current: i + 1, total: activeSteps.length });

        // Artificial delay before each step to show the overlay
        await new Promise(r => setTimeout(r, 1200));

        const res = await runStep(step, i, activeSteps.length, testReaction.mutate);

        // Handle blocked response from backend
        if ((res as any).access_status === "BLOCKED") {
          const blockedRes = res as any;
          toast({
            title: "Simulation Blocked",
            description: blockedRes.warning_message ?? "This compound is restricted. Authorization required.",
            variant: "destructive",
          });
          setIsReacting(false);
          setReactingStep(null);
          return;
        }

        collectedSteps.push({
          stepLabel: step.label,
          stepDuration: step.duration,
          result: res,
        });
        lastResult = res;
      }

      setStepResults(collectedSteps);
      setResult(lastResult);
      setShowResult(true);
      queryClient.invalidateQueries({ queryKey: ["/api/reactions/history"] });
    } catch (err: any) {
      toast({
        title: "Synthesis Error",
        description: err.message || "A catastrophic failure occurred in the simulation engine.",
        variant: "destructive",
      });
    } finally {
      setIsReacting(false);
      setReactingStep(null);
    }
  };

  // ── Wire shell Run button → handleReact ────────────────────────────────────
  const handleReactRef = useRef(handleReact);
  useEffect(() => { handleReactRef.current = handleReact; });
  useEffect(() => {
    registerRun(() => handleReactRef.current());
    return () => registerRun(null);
  }, [registerRun]);

  const [showReportPreview, setShowReportPreview] = useState(false);

  // ── Wire shell Export PDF button → open preview modal ──────────────────────
  const stepResultsRef = useRef(stepResults);
  const resultRef = useRef(result);
  useEffect(() => { stepResultsRef.current = stepResults; resultRef.current = result; });
  useEffect(() => {
    registerExportPdf(() => {
      const r = resultRef.current;
      if (!r) {
        toast({ title: "Nothing to export", description: "Run a reaction first to generate a report." });
        return;
      }
      setShowReportPreview(true);
    });
    return () => registerExportPdf(null);
  }, [registerExportPdf]);

  // ── Wire shell Print button → window.print ─────────────────────────────────
  useEffect(() => {
    registerPrint(() => window.print());
    return () => registerPrint(null);
  }, [registerPrint]);

  return (
    <div className="flex flex-col h-screen w-full bg-background overflow-hidden relative" style={{ paddingTop: topOffset, paddingBottom: bottomOffset }}>

      {/* Print-only header — hidden in browser, visible on printed page */}
      <div className="hidden print:flex items-center justify-between px-6 py-4 border-b border-gray-300 mb-4">
        <div>
          <div className="text-lg font-bold tracking-tight text-gray-900">{labName} — Virtual Chemistry Lab</div>
          <div className="text-xs text-gray-500 mt-0.5">Printed {new Date().toLocaleString()}</div>
        </div>
        <div className="text-xs text-gray-400 font-mono">mjlabs.io</div>
      </div>

      {/* ARM Authorization Panel — modal overlay when explosive is detected without ARM */}
      {showArmPanel && !armEnabled && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm print:hidden">
          <div className="w-full max-w-sm mx-4 bg-background border border-red-500/30 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 bg-red-500/10 border-b border-red-500/20">
              <Lock className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span className="text-sm font-semibold text-red-300 uppercase tracking-wide">Restricted Compound</span>
              <button onClick={() => setShowArmPanel(false)} className="ml-auto text-muted-foreground/50 hover:text-foreground transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-4 py-4 space-y-3">
              <p className="text-[13px] text-muted-foreground/70 leading-relaxed">
                One or more chemicals in your workspace are classified as <strong className="text-red-400">explosive / restricted</strong>:
              </p>
              <ul className="space-y-1">
                {explosiveChemicals.map((c, i) => (
                  <li key={i} className="flex items-center gap-2 text-[13px] font-mono text-red-300/80">
                    <ShieldAlert className="w-3 h-3 text-red-400/60" />
                    {c.chemicalId}
                  </li>
                ))}
              </ul>
              <p className="text-[13px] text-muted-foreground/60 leading-relaxed border-t border-border/30 pt-3">
                Simulation is only available under <strong className="text-amber-400">Authorized Research Mode (ARM)</strong>. All sessions are audit logged and access is controlled.
              </p>
              <div className="space-y-2">
                <label className="text-[12px] font-mono uppercase tracking-widest text-muted-foreground/40">Authorizing Institution</label>
                <select
                  value={armInstitution}
                  onChange={e => setArmInstitution(e.target.value)}
                  className="w-full bg-muted/30 border border-border rounded text-[13px] font-mono px-2 py-1.5 text-foreground/80"
                >
                  {APPROVED_INSTITUTIONS_LAB.map(inst => (
                    <option key={inst} value={inst}>{inst}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setShowArmPanel(false)}
                  className="flex-1 px-3 py-1.5 rounded border border-border text-[13px] text-muted-foreground hover:bg-muted/20 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setArmEnabled(true);
                    setShowArmPanel(false);
                  }}
                  className="flex-1 px-3 py-1.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[13px] font-medium hover:bg-amber-500/25 transition-colors"
                >
                  Enable ARM
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ARM active banner */}
      {armEnabled && (
        <div className="flex-shrink-0 z-30 flex items-center gap-2 px-4 py-1.5 bg-amber-500/8 border-b border-amber-500/20 print:hidden">
          <ShieldAlert className="w-3 h-3 text-amber-400/70 flex-shrink-0" />
          <span className="text-[12px] text-amber-400/80 font-mono">
            ARM ACTIVE — {armInstitution} — All sessions are audit logged
          </span>
          <button
            onClick={() => setArmEnabled(false)}
            className="ml-auto text-[11px] font-mono text-amber-400/50 hover:text-amber-400 transition-colors flex items-center gap-1"
          >
            <X className="w-2.5 h-2.5" /> Disable
          </button>
        </div>
      )}

      {/* Explosive warning banner — visible when explosive chemicals are loaded and ARM is OFF */}
      {hasExplosives && !armEnabled && (
        <div className="flex-shrink-0 z-30 flex items-center gap-2 px-4 py-1.5 bg-red-500/8 border-b border-red-500/20 print:hidden">
          <Lock className="w-3 h-3 text-red-400/70 flex-shrink-0" />
          <span className="text-[12px] text-red-400/70 font-mono">
            Restricted compounds detected — simulation blocked until ARM authorization
          </span>
          <button
            onClick={() => setShowArmPanel(true)}
            className="ml-auto text-[11px] font-mono text-red-400/60 hover:text-red-300 underline underline-offset-2 transition-colors"
          >
            Authorize
          </button>
        </div>
      )}

      {/* Unmatched chemicals banner — shown after import when chemicals couldn't be resolved */}
      {unmatchedImportChemicals.length > 0 && (
        <div className="flex-shrink-0 z-30 flex items-start gap-2 px-4 py-2 bg-sky-500/8 border-b border-sky-500/20 print:hidden">
          <FlaskConical className="w-3 h-3 text-sky-400/70 flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <span className="text-[12px] text-sky-400/80 font-mono">
              {unmatchedImportChemicals.length} chemical{unmatchedImportChemicals.length === 1 ? "" : "s"} not in database:{" "}
              <span className="text-sky-300/60">
                {unmatchedImportChemicals.slice(0, 5).join(", ")}{unmatchedImportChemicals.length > 5 ? `… +${unmatchedImportChemicals.length - 5} more` : ""}
              </span>
            </span>
            <span className="text-[11px] text-sky-400/50 font-mono ml-2">— Save as custom materials to enable future matching</span>
          </div>
          <button
            onClick={handleSaveUnmatchedAsCustom}
            disabled={isSavingCustom}
            className="flex-shrink-0 flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded border border-sky-500/30 bg-sky-500/10 text-sky-300/80 hover:bg-sky-500/20 hover:text-sky-200 transition-colors disabled:opacity-50"
          >
            {isSavingCustom ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <FlaskConical className="w-2.5 h-2.5" />}
            {isSavingCustom ? "Saving…" : "Save as custom"}
          </button>
          <button
            onClick={() => setUnmatchedImportChemicals([])}
            className="flex-shrink-0 text-[11px] font-mono text-sky-400/50 hover:text-sky-400 transition-colors"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>
      )}

      {/* Recovery draft popup (Chrome-style) */}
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
              onClick={() => { clearLabRecoveryDraft(); setRecoveryDraft(null); setLastAutoSavedAt(null); }}
              className="shrink-0 mt-0.5 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={() => {
              loadSteps(recoveryDraft.steps as ReactionStep[]);
              clearLabRecoveryDraft();
              setRecoveryDraft(null);
              setLastAutoSavedAt(null);
              toast({ title: "Recovery draft restored", description: "Your previous workspace has been restored." });
            }}
            className="w-full py-2 rounded-full text-sm font-semibold bg-[hsl(225_70%_40%)] hover:bg-[hsl(225_70%_35%)] text-white transition-colors"
          >
            Restore
          </button>
        </div>
      )}

      {/* Main Layout */}
      <div className="flex flex-1 w-full pb-4 px-4 gap-4 relative z-10 min-h-0">
        <div className="print:hidden"><ChemicalLibrary /></div>

        <div className="flex-1 relative rounded-2xl overflow-hidden shadow-2xl border border-white/5 ring-1 ring-black/50 lab-center-panel print:hidden">
          <LabScene isReacting={isReacting} />

          {/* Reaction overlay — professional progress */}
          {isReacting && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80 backdrop-blur-[2px] z-50 gap-3">
              <div className="w-56 space-y-3 text-center">
                <div className="flex items-center justify-center gap-2 text-primary">
                  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                  </svg>
                  <span className="text-xs font-medium text-foreground/80 tracking-wide">
                    {reactingStep && reactingStep.total > 1
                      ? `Analysing step ${reactingStep.current} of ${reactingStep.total}…`
                      : "Analysing reaction…"}
                  </span>
                </div>
                <div className="h-0.5 bg-border rounded-full overflow-hidden">
                  <div className="h-full bg-primary/70 rounded-full animate-[progress_1.8s_ease-in-out_infinite]" style={{ width: "60%" }} />
                </div>
                <p className="text-[12px] text-muted-foreground/50 font-mono">AI analysis in progress</p>
              </div>
            </div>
          )}
        </div>

        <div className="print:hidden"><WorkspaceControls onReact={handleReact} /></div>
      </div>

      {/* Print-only workspace summary — replaces the animated flask */}
      <div className="hidden print:block px-8 py-4 space-y-3">
        {steps.some(s => s.chemicals.length > 0) ? (
          steps.map((step, idx) => (
            <div key={step.id ?? idx} className="border border-gray-300 rounded-lg p-4 break-inside-avoid">
              <div className="mb-3">
                <span className="font-semibold text-sm">{step.label || `Step ${idx + 1}`}</span>
              </div>
              {/* Conditions section */}
              <div className="mb-3 border border-gray-200 rounded p-2 bg-gray-50">
                <p className="text-[12px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Conditions</p>
                <div className="grid grid-cols-3 gap-x-4 gap-y-0.5 text-xs text-gray-700">
                  <div><span className="font-medium text-gray-500">Temperature:</span> {step.temperature}&nbsp;°C</div>
                  <div><span className="font-medium text-gray-500">Pressure:</span> {step.pressure}&nbsp;atm</div>
                  <div><span className="font-medium text-gray-500">Duration:</span> {step.duration}&nbsp;min</div>
                  <div><span className="font-medium text-gray-500">Atmosphere:</span> <span className="capitalize">{step.atmosphere}</span></div>
                  <div><span className="font-medium text-gray-500">Stirring:</span> <span className="capitalize">{step.stirring === "none" ? "None" : step.stirring}</span></div>
                  {step.equipment.length > 0 && (
                    <div className="col-span-3 mt-0.5">
                      <span className="font-medium text-gray-500">Equipment:</span>{" "}
                      {step.equipment.map(e => e.name).join(", ")}
                    </div>
                  )}
                </div>
              </div>
              {step.chemicals.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No reagents loaded</p>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-1 pr-4 text-gray-600 font-semibold">Reagent</th>
                      <th className="text-left py-1 pr-4 text-gray-600 font-semibold">Amount</th>
                      <th className="text-left py-1 text-gray-600 font-semibold">Phase</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.chemicals.map((c, ci) => (
                      <tr key={c.chemicalId ?? ci} className="border-b border-gray-100 last:border-0">
                        <td className="py-1 pr-4 font-medium">{c.chemicalData.name}</td>
                        <td className="py-1 pr-4 font-mono">{c.amount} {c.unit}</td>
                        <td className="py-1 capitalize text-gray-500">{c.chemicalData.state}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))
        ) : (
          <p className="text-sm text-gray-400 italic">No reagents loaded in workspace</p>
        )}
      </div>

      {/* Print-only footer — repeats on every page via fixed positioning */}
      <style>{`
        @media print {
          .lab-print-footer {
            display: flex !important;
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            align-items: center;
            justify-content: space-between;
            padding: 5px 24px;
            border-top: 1px solid #d1d5db;
            font-size: 10.5px;
            color: #6b7280;
            background: white;
          }
          .lab-print-footer .page-num::after {
            content: "Page " counter(page);
          }
        }
        @media screen {
          .lab-print-footer { display: none; }
        }
      `}</style>
      <div className="lab-print-footer">
        <span>{labName} — Virtual Chemistry Lab</span>
        <span className="page-num" />
      </div>

      <div className="print:hidden"><HistoryDrawer /></div>
      <div className="print:hidden"><GuideChat pageContext={{ currentPage: "/" }} /></div>
      <ScanReactionDialog
        open={scanOpen}
        onOpenChange={setScanOpen}
        onImport={() => {
          // The dialog has already called setPendingImport(payload). Drain it
          // through the same pipeline that handles RetroPage handoffs so toasts,
          // unmatched-warnings, and "no usable chemicals" handling stay consistent.
          tryConsumePendingImport();
        }}
      />

      <ResultModal
        result={result}
        stepResults={stepResults}
        isOpen={showResult}
        onClose={() => setShowResult(false)}
      />

      {showReportPreview && (
        <LabReportPreviewModal
          stepResults={stepResults}
          result={result}
          onClose={() => setShowReportPreview(false)}
        />
      )}
    </div>
  );
}

export default function LabPage() {
  return (
    <LabProvider>
      <LabContent />
    </LabProvider>
  );
}
