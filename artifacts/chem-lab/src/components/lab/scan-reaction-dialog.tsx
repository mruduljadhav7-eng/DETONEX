import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Loader2, Upload, ScanLine, FileText, AlertTriangle, X, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  setPendingImport,
  type RouteImportPayload,
  type ImportStep,
  type ImportMaterial,
} from "@/lib/routeImport";

interface ScanReactionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (payload: RouteImportPayload) => void;
}

interface ScanResult {
  scanned: boolean;
  reason?: string;
  title?: string;
  summary?: string;
  source_notes?: string;
  hazard_notes?: string[];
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
  const fileRef = useRef<HTMLInputElement>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);

  function reset() {
    setImageDataUrl(null);
    setText("");
    setResult(null);
    setScanning(false);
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
      const materials: ImportMaterial[] = (Array.isArray(s.materials) ? s.materials : []).map((m: any) => ({
        name: m?.matched_name ?? m?.name ?? "",
        smiles: m?.smiles ?? null,
        amount: typeof m?.amount === "number" ? m.amount : null,
        unit: m?.unit ?? null,
        role: m?.role ?? null,
      }));
      return {
        label: s.label ?? `Step ${idx + 1}`,
        duration_min: typeof s.duration_min === "number" ? s.duration_min : 30,
        temperature_C: typeof s.temperature_C === "number" ? s.temperature_C : 25,
        pressure_atm: typeof s.pressure_atm === "number" ? s.pressure_atm : 1,
        atmosphere: s.atmosphere ?? "air",
        stirring: s.stirring ?? "medium",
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

    const payload: RouteImportPayload = {
      source: "scan",
      title: result.title ?? "Scanned reaction",
      notes: noteParts.join(" · "),
      steps: importedSteps,
    };

    setPendingImport(payload);
    onImport(payload);
    onOpenChange(false);
    reset();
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
              <div className="font-semibold text-base">{result.title}</div>
              {result.summary && (
                <p className="text-sm text-muted-foreground mt-1">{result.summary}</p>
              )}
              {result.source_notes && (
                <p className="text-xs text-muted-foreground mt-2 italic">Source: {result.source_notes}</p>
              )}
            </div>

            {result.unmatched_chemicals && result.unmatched_chemicals.length > 0 && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                <div className="flex items-center gap-2 font-medium text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4" />
                  {result.unmatched_chemicals.length} chemical{result.unmatched_chemicals.length === 1 ? "" : "s"} not in database
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  These will be skipped: {result.unmatched_chemicals.slice(0, 8).join(", ")}
                  {result.unmatched_chemicals.length > 8 ? "…" : ""}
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
              {result.steps.map((s: any, i: number) => (
                <div key={i} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-medium text-sm">
                      Step {s.step_number ?? i + 1}: {s.label ?? "—"}
                    </div>
                    <div className="flex gap-2 text-xs text-muted-foreground">
                      {typeof s.temperature_C === "number" && <Badge variant="outline">{s.temperature_C}°C</Badge>}
                      {typeof s.duration_min === "number" && <Badge variant="outline">{s.duration_min} min</Badge>}
                      {s.atmosphere && <Badge variant="outline">{s.atmosphere}</Badge>}
                    </div>
                  </div>
                  {s.transformation && (
                    <p className="text-xs text-muted-foreground mb-2">{s.transformation}</p>
                  )}
                  {Array.isArray(s.materials) && s.materials.length > 0 && (
                    <div className="text-xs space-y-1">
                      {s.materials.map((m: any, j: number) => (
                        <div key={j} className="flex items-center gap-2">
                          {m.chemical_id ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                          ) : (
                            <X className="w-3 h-3 text-amber-500 flex-shrink-0" />
                          )}
                          <span className={m.chemical_id ? "" : "text-muted-foreground line-through"}>
                            {m.matched_name ?? m.name}
                          </span>
                          {m.amount && <span className="text-muted-foreground">— {m.amount} {m.unit}</span>}
                          {m.role && <Badge variant="secondary" className="text-[10px] py-0 h-4">{m.role}</Badge>}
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
              ))}
            </div>

            <div className="flex justify-between gap-2">
              <Button variant="outline" onClick={reset}>Scan another</Button>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
                <Button onClick={handleConfirmImport}>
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
