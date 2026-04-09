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
    <div className="flex items-center gap-3">
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="mjGrad1" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00d4ff" />
            <stop offset="100%" stopColor="#7c3aed" />
          </linearGradient>
          <linearGradient id="mjGrad2" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00d4ff" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.2" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="1.5" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <polygon points="20,2 36,11 36,29 20,38 4,29 4,11" fill="url(#mjGrad2)" stroke="url(#mjGrad1)" strokeWidth="1.5" />
        <path d="M15 10 L15 20 L10 30 L30 30 L25 20 L25 10 Z" fill="none" stroke="url(#mjGrad1)" strokeWidth="1.2" strokeLinejoin="round" filter="url(#glow)" />
        <path d="M12 26 L28 26 L25 30 L15 30 Z" fill="url(#mjGrad1)" opacity="0.7" />
        <circle cx="17" cy="24" r="1.2" fill="#00d4ff" opacity="0.8" />
        <circle cx="21" cy="22" r="0.9" fill="#7c3aed" opacity="0.9" />
        <circle cx="23" cy="25" r="1" fill="#00d4ff" opacity="0.7" />
        <rect x="14" y="9" width="12" height="1.5" rx="0.75" fill="url(#mjGrad1)" opacity="0.8" />
      </svg>
      <div>
        <h1 className="font-display text-2xl font-bold tracking-widest text-white leading-none drop-shadow-[0_0_12px_rgba(0,200,255,0.6)]">
          MJ LABS
        </h1>
        <p className="text-[9px] text-primary/60 font-mono tracking-[0.25em] uppercase leading-none mt-0.5">
          Virtual Chemistry Platform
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
      <header className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-b from-black/90 to-transparent z-50 flex items-center px-6 pointer-events-none">
        <MJLabsLogo />
        <div className="ml-auto flex items-center gap-4 text-xs font-mono text-primary/70 pointer-events-auto">
          <button
            onClick={() => navigate("/retro")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-primary/25 bg-primary/10 text-primary/80 hover:bg-primary/20 hover:text-primary transition-all text-[10px] font-semibold tracking-wider uppercase"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
              <path d="M3 12h18M3 6l9-3 9 3M3 18l9 3 9-3" />
            </svg>
            Retrosynthesis
          </button>
          <span className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse shadow-[0_0_6px_rgba(74,222,128,0.8)]" />
            SYSTEM ONLINE
          </span>
          <span className="px-2 py-1 bg-primary/10 border border-primary/20 rounded text-primary/80">
            ENV: SANDBOX
          </span>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex w-full h-full pt-16 pb-6 px-6 gap-6 relative z-10">
        <ChemicalLibrary />

        <div className="flex-1 relative rounded-2xl overflow-hidden shadow-2xl border border-white/5 ring-1 ring-black/50">
          <LabScene isReacting={isReacting} />

          {/* Reaction overlay */}
          {isReacting && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 backdrop-blur-[3px] z-50 gap-4">
              <h2 className="text-4xl font-display text-primary animate-pulse tracking-[0.2em] drop-shadow-[0_0_20px_currentColor]">
                SYNTHESIZING...
              </h2>
              {reactingStep && reactingStep.total > 1 ? (
                <p className="text-sm text-primary/60 font-mono">
                  Step {reactingStep.current} of {reactingStep.total}
                </p>
              ) : (
                <p className="text-sm text-primary/60 font-mono animate-pulse">AI analysis in progress</p>
              )}
              <div className="flex gap-2 mt-2">
                {[0, 1, 2, 3, 4].map(i => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full bg-primary"
                    style={{ animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite` }}
                  />
                ))}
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
