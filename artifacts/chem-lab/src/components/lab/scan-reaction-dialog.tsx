import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Loader2, Upload, ScanLine, FileText, AlertTriangle, X, CheckCircle2, AlertCircle, PackagePlus, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  setPendingImport,
  validateImportPayload,
  IMPORT_CONFIDENCE_THRESHOLD,
  type RouteImportPayload,
  type ImportStep,
  type ImportMaterial,
} from "@/lib/routeImport";

interface ScanReactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (payload: RouteImportPayload) => void;
}

/** A field from the new source-tagged schema: { value, source } or a raw number/string. */
type SourceTagged<T> = { value: T | null; source: "explicit_text" | "explicit_image" | "inferred_common" | "inferred_literature" | "unknown" } | T | null | undefined;

/** Normalise a source-tagged value, returning { value, source } consistently. */
function unwrap<T>(field: SourceTagged<T>): { value: T | null; source: string } {
  if (field == null) return { value: null, source: "unknown" };
  if (typeof field === "object" && !Array.isArray(field) && "value" in (field as object)) {
    const f = field as { value: T | null; source: string };
    return { value: f.value, source: f.source ?? "unknown" };
  }
  return { value: field as T, source: "explicit_text" };
}

/** Returns true if the source is an inference (not explicitly stated). */
function isInferred(source: string) {
  return source === "inferred_common" || source === "inferred_literature";
}

interface ScanResult {
  scanned: boolean;
  reason?: string;
  overall_confidence?: number | null;
  title?: string;
  summary?: string;
  source_notes?: string;
  hazard_notes?: string[];
  missing_fields?: Array<{ step_number?: number; field: string; reason: string }>;
  ambiguities?: Array<{ step_number?: number; field: string; description: string; candidates?: string[] }>;
  steps?: any[];
  unmatched_chemicals?: string[];
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function ScanReactionDialog({ open, onOpenChange, onImport }: ScanReactionDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [validation, setValidation] = useState<any>(null);
  const [validating, setValidating] = useState(false);
  const [savingCustom, setSavingCustom] = useState(false);
  const [importApprovedLowConf, setImportApprovedLowConf] = useState(false);

  function reset() {
    setImageDataUrl(null);
    setText("");
    setResult(null);
    setScanning(false);
    setValidation(null);
    setValidating(false);
    setImportApprovedLowConf(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast({ title: "Unsupported file", description: "Please upload an image (PNG, JPG, WebP).", variant: "destructive" });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast({ title: "Image too large", description: "Maximum size is 8 MB.", variant: "destructive" });
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    setImageDataUrl(dataUrl);
    setResult(null);
  }

  async function runScan() {
    if (!imageDataUrl && !text.trim()) {
      toast({ title: "Nothing to scan", description: "Upload an image or paste text.", variant: "destructive" });
      return;
    }
    setScanning(true);
    setResult(null);
    try {
      const res = await fetch("/api/reactions/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_base64: imageDataUrl || undefined,
          text: text.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || `Scan failed (${res.status})`);
      }
      setResult(json);
      if (json.scanned === false) {
        toast({
          title: "No reaction detected",
          description: json.reason || "The scanner could not extract a reaction.",
          variant: "destructive",
        });
      } else if (json.scanned && Array.isArray(json.steps) && json.steps.length > 0) {
        // Fire-and-forget validation against precedent DB
        setValidating(true);
        setValidation(null);
        fetch("/api/reactions/validate-scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ extracted_reaction: { steps: json.steps, title: json.title } }),
        })
          .then((r) => r.json())
          .then((v) => setValidation(v))
          .catch(() => {})
          .finally(() => setValidating(false));
      }
    } catch (e: any) {
      toast({ title: "Scan failed", description: e.message ?? "Unknown error", variant: "destructive" });
    } finally {
      setScanning(false);
    }
  }

  function handleConfirmImport() {
    if (!result || result.scanned === false || !Array.isArray(result.steps)) return;

    const importedSteps: ImportStep[] = result.steps.map((s: any, idx: number) => {
      const materials: ImportMaterial[] = (Array.isArray(s.materials) ? s.materials : []).map((m: any) => {
        // Amount may be source-tagged or plain
        const amt = unwrap<number>(m?.amount);
        return {
          name: m?.matched_name ?? m?.name ?? "",
          smiles: m?.smiles ?? null,
          amount: typeof amt.value === "number" ? amt.value : null,
          unit: m?.unit ?? null,
          role: m?.role ?? null,
          status: m?.chemical_id ? "resolved" : "unresolved_placeholder",
        };
      });
      // All condition fields may be source-tagged or plain numbers/strings
      const dur  = unwrap<number>(s.duration_min);
      const temp = unwrap<number>(s.temperature_C);
      const pres = unwrap<number>(s.pressure_atm);
      const atm  = unwrap<string>(s.atmosphere);
      const stir = unwrap<string>(s.stirring);
      return {
        label: s.label ?? `Step ${idx + 1}`,
        duration_min:  typeof dur.value  === "number" ? dur.value  : 30,
        temperature_C: typeof temp.value === "number" ? temp.value : 25,
        pressure_atm:  typeof pres.value === "number" ? pres.value : 1,
        atmosphere:    atm.value  ?? "air",
        stirring:      stir.value ?? "medium",
        materials,
        equipment_names: Array.isArray(s.equipment_names) ? s.equipment_names : [],
        characterization: Array.isArray(s.characterization) ? s.characterization : [],
      };
    });

    const noteParts = [
      result.summary,
      result.source_notes ? `Source: ${result.source_notes}` : "",
      result.hazard_notes && result.hazard_notes.length > 0 ? `Hazards: ${result.hazard_notes.join("; ")}` : "",
    ].filter(Boolean);

    // Normalise target_product from the backend result
    const rawProduct = (result as any).target_product as { name?: string | null; smiles?: string | null; inchikey?: string | null } | null | undefined;

    const payload: RouteImportPayload = {
      source: "scan",
      title: result.title ?? "Scanned reaction",
      notes: noteParts.join(" · "),
      steps: importedSteps,
      target_product: rawProduct ?? null,
      confidence: typeof result.overall_confidence === "number" ? result.overall_confidence : null,
    };

    // ── Pre-import validation ──────────────────────────────────────────────────
    const validation = validateImportPayload(payload);

    // Hard blocks always abort (regardless of user override)
    if (validation.hard_blocks.length > 0) {
      toast({
        title: "Import blocked",
        description: validation.hard_blocks[0],
        variant: "destructive",
      });
      return;
    }

    // Low confidence: require explicit user acknowledgement
    if (validation.low_confidence && !importApprovedLowConf) {
      toast({
        title: "Confirm low-confidence import",
        description: `Confidence is below ${Math.round(IMPORT_CONFIDENCE_THRESHOLD * 100)}%. Check the "I understand" box below the step list to proceed.`,
        variant: "destructive",
      });
      return;
    }

    setPendingImport(payload);
    onImport(payload);
    onOpenChange(false);
    reset();
  }

  /** Whether the current result requires an explicit low-confidence override. */
  const needsLowConfOverride = !!(
    result?.scanned &&
    typeof result.overall_confidence === "number" &&
    result.overall_confidence < IMPORT_CONFIDENCE_THRESHOLD
  );

  async function handleSaveUnresolvedAsCustom() {
    if (!result?.unmatched_chemicals?.length) return;
    setSavingCustom(true);
    try {
      let saved = 0;
      let deduped = 0;
      for (const name of result.unmatched_chemicals) {
        const resp = await fetch("/api/custom-materials", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, material_class: "undefined_extract", review_required: true }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.deduped) deduped++;
          else saved++;
        }
      }
      // Invalidate the merged chemicals list so matchChemical() finds the
      // newly saved entries immediately on the next import attempt.
      await queryClient.invalidateQueries({ queryKey: ["/api/chemicals"] });
      toast({
        title: `${saved} reagent${saved === 1 ? "" : "s"} saved${deduped > 0 ? ` · ${deduped} already existed` : ""}`,
        description: 'Saved to Custom Materials. They will now match automatically when you click "Load into Virtual Lab".',
      });
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message ?? "Unknown error", variant: "destructive" });
    } finally {
      setSavingCustom(false);
    }
  }

  function handleClose(open: boolean) {
    onOpenChange(open);
    if (!open) reset();
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="w-5 h-5" />
            Scan Reaction
          </DialogTitle>
          <DialogDescription>
            Upload a photo of a research paper page, lab notebook, or handwritten reaction scheme.
            The scanner will extract reagents, conditions, equipment and characterization techniques and
            load them into your virtual lab.
          </DialogDescription>
        </DialogHeader>

        {!result && (
          <div className="space-y-4">
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                }}
              />
              {imageDataUrl ? (
                <div className="relative border rounded-lg overflow-hidden bg-muted">
                  <img src={imageDataUrl} alt="upload preview" className="w-full max-h-72 object-contain" />
                  <Button
                    variant="secondary"
                    size="sm"
                    className="absolute top-2 right-2"
                    onClick={() => setImageDataUrl(null)}
                  >
                    <X className="w-3 h-3 mr-1" /> Remove
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full border-2 border-dashed rounded-lg p-8 text-center hover:bg-muted/50 transition"
                >
                  <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                  <div className="font-medium">Click to upload an image</div>
                  <div className="text-xs text-muted-foreground mt-1">PNG · JPG · WebP · up to 8 MB</div>
                </button>
              )}
            </div>

            <div>
              <label className="text-sm font-medium flex items-center gap-2 mb-2">
                <FileText className="w-4 h-4" /> Or paste a reaction description
              </label>
              <Textarea
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder='e.g. "Phenol (1 g) was treated with acetic anhydride (1.1 eq) and pyridine (cat.) at 25 °C for 1 h, then quenched with water."'
                className="min-h-[100px]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
              <Button onClick={runScan} disabled={scanning || (!imageDataUrl && !text.trim())}>
                {scanning ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ScanLine className="w-4 h-4 mr-2" />}
                {scanning ? "Scanning…" : "Scan"}
              </Button>
            </div>
          </div>
        )}

        {result && result.scanned && Array.isArray(result.steps) && (
          <div className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="font-semibold text-base">{result.title}</div>
                {typeof result.overall_confidence === "number" && (
                  <div className={cn(
                    "flex-shrink-0 flex items-center gap-1.5 text-[12px] font-semibold px-2 py-1 rounded-full border",
                    result.overall_confidence >= 0.9
                      ? "text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/8"
                      : result.overall_confidence >= 0.7
                      ? "text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/8"
                      : "text-orange-600 dark:text-orange-400 border-orange-500/30 bg-orange-500/8"
                  )}>
                    <span className="text-[13px]">
                      {result.overall_confidence >= 0.9 ? "●" : result.overall_confidence >= 0.7 ? "◑" : "○"}
                    </span>
                    {Math.round(result.overall_confidence * 100)}% confidence
                  </div>
                )}
              </div>
              {result.summary && (
                <p className="text-sm text-muted-foreground mt-1">{result.summary}</p>
              )}
              {result.source_notes && (
                <p className="text-xs text-muted-foreground mt-2 italic">Source: {result.source_notes}</p>
              )}
            </div>

            {/* ── Extraction quality alerts (missing fields + ambiguities) ── */}
            {((result.missing_fields && result.missing_fields.length > 0) ||
              (result.ambiguities && result.ambiguities.length > 0)) && (
              <div className="rounded-lg border border-orange-500/30 bg-orange-500/5 p-3 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 font-medium text-orange-700 dark:text-orange-400">
                  <Info className="w-3.5 h-3.5 flex-shrink-0" />
                  Extraction quality notes — review before importing
                </div>
                {result.missing_fields && result.missing_fields.length > 0 && (
                  <div className="space-y-0.5">
                    <p className="text-[12px] uppercase tracking-wider text-muted-foreground mb-1">Missing values</p>
                    {result.missing_fields.slice(0, 6).map((mf, idx) => (
                      <div key={idx} className="flex items-start gap-1.5 text-muted-foreground">
                        <span className="text-orange-500 mt-0.5">⚠</span>
                        <span>
                          {mf.step_number != null ? `Step ${mf.step_number} · ` : ""}
                          <span className="font-mono text-orange-600 dark:text-orange-400">{mf.field.replace(/_/g, " ")}</span>
                          {mf.reason ? ` — ${mf.reason}` : ""}
                        </span>
                      </div>
                    ))}
                    {result.missing_fields.length > 6 && (
                      <p className="text-[12px] text-muted-foreground/60 pl-4">+{result.missing_fields.length - 6} more missing fields</p>
                    )}
                  </div>
                )}
                {result.ambiguities && result.ambiguities.length > 0 && (
                  <div className="space-y-0.5 border-t border-border/30 pt-1.5">
                    <p className="text-[12px] uppercase tracking-wider text-muted-foreground mb-1">Ambiguous values</p>
                    {result.ambiguities.slice(0, 4).map((amb, idx) => (
                      <div key={idx} className="flex items-start gap-1.5 text-muted-foreground">
                        <span className="text-blue-400 mt-0.5">?</span>
                        <span>
                          {amb.step_number != null ? `Step ${amb.step_number} · ` : ""}
                          <span className="font-mono text-blue-500 dark:text-blue-400">{amb.field.replace(/_/g, " ")}</span>
                          {" — "}{amb.description}
                          {amb.candidates && amb.candidates.length > 0 && (
                            <span className="ml-1 text-[12px] font-mono text-blue-400">
                              [{amb.candidates.join(" or ")}]
                            </span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── Precedent validation block ── */}
            {validating && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground rounded-lg border border-border/50 bg-muted/20 px-3 py-2.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin flex-shrink-0" />
                Checking against reaction precedent database…
              </div>
            )}

            {!validating && validation?.validation && (
              <div className={`rounded-lg border px-3 py-2.5 text-xs space-y-2 ${
                validation.validation.confidence === "high"
                  ? "border-green-500/30 bg-green-500/5"
                  : validation.validation.confidence === "medium"
                  ? "border-yellow-500/30 bg-yellow-500/5"
                  : validation.validation.confidence === "low"
                  ? "border-orange-400/30 bg-orange-400/5"
                  : "border-border/50 bg-muted/10"
              }`}>
                <div className="flex items-center justify-between">
                  <span className="font-medium text-foreground">Precedent check</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] text-muted-foreground">{validation.n_precedents} precedent{validation.n_precedents !== 1 ? "s" : ""}</span>
                    <span className={`text-[12px] uppercase font-semibold px-1.5 py-0.5 rounded border ${
                      validation.validation.confidence === "high"
                        ? "text-green-500 border-green-500/30 bg-green-500/10"
                        : validation.validation.confidence === "medium"
                        ? "text-yellow-500 border-yellow-500/30 bg-yellow-500/10"
                        : validation.validation.confidence === "low"
                        ? "text-orange-400 border-orange-400/30 bg-orange-400/10"
                        : "text-muted-foreground border-border bg-muted/20"
                    }`}>
                      {validation.validation.confidence ?? "no data"}
                    </span>
                  </div>
                </div>

                {/* Comments */}
                {validation.validation.comments?.length > 0 && (
                  <ul className="space-y-0.5 text-muted-foreground">
                    {validation.validation.comments.slice(0, 3).map((c: string, i: number) => (
                      <li key={i} className="flex items-start gap-1">
                        <span className="mt-0.5 opacity-40">·</span>
                        {c}
                      </li>
                    ))}
                  </ul>
                )}

                {/* Suggested fills */}
                {validation.validation.suggested_fills && Object.keys(validation.validation.suggested_fills).length > 0 && (
                  <div>
                    <p className="text-[12px] uppercase tracking-wider text-muted-foreground mb-1">Suggested from precedents</p>
                    <div className="rounded border border-border/40 divide-y divide-border/30">
                      {Object.entries(validation.validation.suggested_fills).map(([field, fill]: [string, any]) => (
                        <div key={field} className="flex items-center justify-between px-2 py-1.5 gap-2">
                          <span className="text-[12px] text-muted-foreground capitalize">{field.replace(/_/g, " ")}</span>
                          <span className="text-[12px] font-mono text-foreground">
                            {fill.range ? `${fill.range[0]}–${fill.range[1]}` : fill.value ?? "—"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* References */}
                {validation.validation.top_references?.length > 0 && (
                  <div className="flex items-center gap-2 text-[12px] text-muted-foreground flex-wrap">
                    {validation.validation.top_references.slice(0, 3).map((r: string, i: number) => {
                      const doi = r.startsWith("doi:") ? r.slice(4) : null;
                      return doi ? (
                        <a key={i} href={`https://doi.org/${doi}`} target="_blank" rel="noopener noreferrer"
                          className="text-blue-400 hover:underline flex items-center gap-0.5">
                          {r.slice(0, 28)}… <CheckCircle2 className="w-2.5 h-2.5" />
                        </a>
                      ) : (
                        <span key={i}>{r.slice(0, 30)}</span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {result.unmatched_chemicals && result.unmatched_chemicals.length > 0 && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                <div className="flex items-center gap-2 font-medium text-amber-700 dark:text-amber-300">
                  <AlertCircle className="w-4 h-4" />
                  {result.unmatched_chemicals.length} unresolved reagent{result.unmatched_chemicals.length === 1 ? "" : "s"}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  These require resolution; step will still be loaded.
                </div>
                <div className="text-xs text-amber-700/80 dark:text-amber-300/80 mt-1 font-mono">
                  {result.unmatched_chemicals.slice(0, 8).join(" · ")}
                  {result.unmatched_chemicals.length > 8 ? ` +${result.unmatched_chemicals.length - 8} more` : ""}
                </div>
                <div className="text-[12px] text-muted-foreground/60 mt-1.5">
                  Placeholders are highlighted in the step list below. Resolve them in the Reagent Library after loading.
                </div>
              </div>
            )}

            {result.hazard_notes && result.hazard_notes.length > 0 && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm">
                <div className="flex items-center gap-2 font-medium text-red-700 dark:text-red-300 mb-1">
                  <AlertTriangle className="w-4 h-4" /> Hazards
                </div>
                <ul className="list-disc list-inside text-xs text-muted-foreground">
                  {result.hazard_notes.map((h, i) => <li key={i}>{h}</li>)}
                </ul>
              </div>
            )}

            <div className="space-y-3">
              {result.steps.map((s: any, i: number) => {
                const temp  = unwrap<number>(s.temperature_C);
                const dur   = unwrap<number>(s.duration_min);
                const atm   = unwrap<string>(s.atmosphere);
                // Collect missing fields for this step
                const stepMissing = (result.missing_fields ?? []).filter(
                  mf => mf.step_number == null || mf.step_number === (s.step_number ?? i + 1)
                );
                return (
                  <div key={i} className="rounded-lg border p-3">
                    <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                      <div className="font-medium text-sm">
                        Step {s.step_number ?? i + 1}: {s.label ?? "—"}
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                        {temp.value != null && (
                          <Badge variant="outline" className={cn(isInferred(temp.source) && "border-dashed opacity-70")}>
                            {temp.value}°C
                            {isInferred(temp.source) && <span className="ml-1 text-[11px] font-mono opacity-60">~inferred</span>}
                          </Badge>
                        )}
                        {dur.value != null && (
                          <Badge variant="outline" className={cn(isInferred(dur.source) && "border-dashed opacity-70")}>
                            {dur.value} min
                            {isInferred(dur.source) && <span className="ml-1 text-[11px] font-mono opacity-60">~inferred</span>}
                          </Badge>
                        )}
                        {atm.value && (
                          <Badge variant="outline" className={cn(isInferred(atm.source) && "border-dashed opacity-70")}>
                            {atm.value}
                            {isInferred(atm.source) && <span className="ml-1 text-[11px] font-mono opacity-60">~inferred</span>}
                          </Badge>
                        )}
                      </div>
                    </div>
                    {s.transformation && (
                      <p className="text-xs text-muted-foreground mb-2">{s.transformation}</p>
                    )}
                    {Array.isArray(s.materials) && s.materials.length > 0 && (
                      <div className="text-xs space-y-1">
                        {s.materials.map((m: any, j: number) => {
                          const resolved = !!m.chemical_id;
                          const amt = unwrap<number>(m.amount);
                          return (
                            <div key={j} className={`flex items-center gap-2 flex-wrap ${resolved ? "" : "bg-amber-500/5 rounded px-1 -mx-1"}`}>
                              {resolved ? (
                                <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                              ) : (
                                <AlertTriangle className="w-3 h-3 text-amber-500 flex-shrink-0" />
                              )}
                              <span className={resolved ? "" : "text-amber-700 dark:text-amber-400 font-medium"}>
                                {m.matched_name ?? m.name}
                              </span>
                              {amt.value != null && (
                                <span className={cn("text-muted-foreground", isInferred(amt.source) && "opacity-60 line-through decoration-dashed")}>
                                  — {amt.value} {m.unit}
                                  {isInferred(amt.source) && <span className="no-underline ml-1 text-[11px] font-mono">~inferred</span>}
                                </span>
                              )}
                              {m.role && <Badge variant="secondary" className="text-[12px] py-0 h-4">{m.role}</Badge>}
                              {!resolved && (
                                <span className="text-[11px] font-mono text-amber-500/80 border border-amber-500/30 rounded px-1 py-0.5 uppercase tracking-wide">
                                  Unresolved reagent
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {/* Inline missing fields for this step */}
                    {stepMissing.length > 0 && (
                      <div className="mt-2 space-y-0.5">
                        {stepMissing.map((mf, mi) => (
                          <div key={mi} className="text-[12px] flex items-center gap-1 text-orange-600 dark:text-orange-400">
                            <span>⚠</span>
                            <span className="font-mono">{mf.field.replace(/_/g, " ")}</span>
                            <span className="text-muted-foreground">— not found in source</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {Array.isArray(s.equipment_names) && s.equipment_names.length > 0 && (
                      <div className="text-xs text-muted-foreground mt-2">
                        Equipment: {s.equipment_names.join(", ")}
                      </div>
                    )}
                    {Array.isArray(s.characterization) && s.characterization.length > 0 && (
                      <div className="text-xs text-muted-foreground mt-1">
                        Characterization: {s.characterization.join(", ")}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* ── Low-confidence import gate ──────────────────────────────── */}
            {needsLowConfOverride && (
              <label className={cn(
                "flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors",
                importApprovedLowConf
                  ? "border-amber-500/50 bg-amber-500/8"
                  : "border-orange-500/30 bg-orange-500/5",
              )}>
                <input
                  type="checkbox"
                  className="mt-0.5 w-4 h-4 accent-amber-500 cursor-pointer flex-shrink-0"
                  checked={importApprovedLowConf}
                  onChange={e => setImportApprovedLowConf(e.target.checked)}
                />
                <span className="text-xs leading-relaxed text-muted-foreground">
                  <span className={cn("font-semibold", importApprovedLowConf ? "text-amber-600 dark:text-amber-400" : "text-orange-700 dark:text-orange-400")}>
                    I understand this is a low-confidence extraction.&nbsp;
                  </span>
                  Confidence is below {Math.round(IMPORT_CONFIDENCE_THRESHOLD * 100)}%. Some reagents, quantities, or conditions may be inferred rather than explicitly stated. I will review all highlighted fields before running the reaction.
                </span>
              </label>
            )}

            <div className="flex justify-between gap-2 flex-wrap">
              <Button variant="outline" onClick={reset}>Scan another</Button>
              <div className="flex gap-2 flex-wrap">
                {result.unmatched_chemicals && result.unmatched_chemicals.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSaveUnresolvedAsCustom}
                    disabled={savingCustom}
                    className="border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
                  >
                    {savingCustom
                      ? <><Loader2 className="w-3 h-3 mr-1.5 animate-spin" />Saving…</>
                      : <><PackagePlus className="w-3 h-3 mr-1.5" />Save unresolved to library</>}
                  </Button>
                )}
                <Button variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
                <Button
                  onClick={handleConfirmImport}
                  disabled={needsLowConfOverride && !importApprovedLowConf}
                  title={needsLowConfOverride && !importApprovedLowConf ? "Check the acknowledgement box to enable import" : undefined}
                >
                  Load into Virtual Lab
                </Button>
              </div>
            </div>
          </div>
        )}

        {result && result.scanned === false && (
          <div className="space-y-4">
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm">
              <div className="flex items-center gap-2 font-medium text-red-700 dark:text-red-300">
                <AlertTriangle className="w-4 h-4" /> No reaction detected
              </div>
              <p className="text-xs text-muted-foreground mt-1">{result.reason}</p>
            </div>
            <div className="flex justify-end">
              <Button onClick={reset}>Try again</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
