import { useState } from "react";
import { useLocation } from "wouter";
import { LabProvider, useLab } from "@/hooks/use-lab-state";
import { ChemicalLibrary } from "@/components/lab/chemical-library";
import { WorkspaceControls } from "@/components/lab/workspace-controls";
import { LabScene } from "@/components/lab/lab-scene";
import { ResultModal, type StepResult } from "@/components/lab/result-modal";
import { HistoryDrawer } from "@/components/lab/history-drawer";
import { useTestReaction } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import type { ReactionResult } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactionStep } from "@/hooks/use-lab-state";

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
        <p className="text-[9px] text-muted-foreground/60 tracking-[0.15em] uppercase leading-none mt-0.5 font-mono">
          Chemistry Platform
        </p>
      </div>
    </div>
  );
}

/** Build the hypothesis string for one step */
function buildHypothesis(step: ReactionStep, stepIndex: number, totalSteps: number): string {
  const equipmentNames =
    step.equipment.length > 0
      ? step.equipment.map(e => e.name).join(", ")
      : "Standard glassware (beaker, Erlenmeyer flask)";

  const charNames =
    step.characterizations.length > 0
      ? step.characterizations.map(t => `${t.abbr} (${t.name})`).join(", ")
      : "";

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

function LabContent() {
  const { steps } = useLab();
  const testReaction = useTestReaction();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const [isReacting, setIsReacting] = useState(false);
  const [reactingStep, setReactingStep] = useState<{ current: number; total: number } | null>(null);
  const [result, setResult] = useState<ReactionResult | null>(null);
  const [stepResults, setStepResults] = useState<StepResult[]>([]);
  const [showResult, setShowResult] = useState(false);

  const hasAnyChemical = steps.some(s => s.chemicals.length > 0);

  const handleReact = async () => {
    if (!hasAnyChemical) {
      toast({
        title: "No Reagents",
        description: "Add at least one chemical to a step first.",
        variant: "destructive",
      });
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

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden relative">
      {/* Top Navigation / Brand */}
      <header className="absolute top-0 left-0 right-0 h-12 bg-background/95 border-b border-border/60 z-50 flex items-center px-5 pointer-events-none">
        <MJLabsLogo />
        <div className="ml-auto flex items-center gap-3 pointer-events-auto">
          <button
            onClick={() => navigate("/retro")}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-border hover:border-primary/40 bg-transparent hover:bg-primary/8 text-muted-foreground hover:text-primary transition-all text-[11px] font-medium tracking-wide"
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12h18M3 6l9-3 9 3M3 18l9 3 9-3" />
            </svg>
            Retrosynthesis
          </button>
          <div className="w-px h-4 bg-border" />
          <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground/60 font-mono">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/80" />
            Online
          </span>
          <span className="text-[9px] font-mono px-1.5 py-0.5 bg-muted/50 border border-border rounded text-muted-foreground/50 tracking-widest">
            SANDBOX
          </span>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex w-full h-full pt-12 pb-4 px-4 gap-4 relative z-10">
        <ChemicalLibrary />

        <div className="flex-1 relative rounded-2xl overflow-hidden shadow-2xl border border-white/5 ring-1 ring-black/50">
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
                <p className="text-[10px] text-muted-foreground/50 font-mono">AI analysis in progress</p>
              </div>
            </div>
          )}
        </div>

        <WorkspaceControls onReact={handleReact} />
      </div>

      <HistoryDrawer />

      <ResultModal
        result={result}
        stepResults={stepResults}
        isOpen={showResult}
        onClose={() => setShowResult(false)}
      />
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
