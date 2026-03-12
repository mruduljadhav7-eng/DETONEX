import { useState } from "react";
import { LabProvider, useLab } from "@/hooks/use-lab-state";
import { ChemicalLibrary } from "@/components/lab/chemical-library";
import { WorkspaceControls } from "@/components/lab/workspace-controls";
import { LabScene } from "@/components/lab/lab-scene";
import { ResultModal } from "@/components/lab/result-modal";
import { HistoryDrawer } from "@/components/lab/history-drawer";
import { useTestReaction } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import type { ReactionResult } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

function LabContent() {
  const { selectedChemicals, temperature, pressure, hypothesis } = useLab();
  const testReaction = useTestReaction();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [isReacting, setIsReacting] = useState(false);
  const [result, setResult] = useState<ReactionResult | null>(null);
  const [showResult, setShowResult] = useState(false);

  const handleReact = () => {
    if (selectedChemicals.length === 0 || !hypothesis) {
      toast({ title: "Incomplete Setup", description: "Add chemicals and form a hypothesis first.", variant: "destructive" });
      return;
    }

    setIsReacting(true);
    
    // Simulate synthesis delay for dramatic effect
    setTimeout(() => {
      testReaction.mutate({
        data: {
          hypothesis,
          temperature,
          pressure,
          chemicals: selectedChemicals.map(c => ({
            chemicalId: c.chemicalId,
            amount: c.amount,
            unit: c.unit
          }))
        }
      }, {
        onSuccess: (data) => {
          setIsReacting(false);
          setResult(data);
          setShowResult(true);
          queryClient.invalidateQueries({ queryKey: ['/api/reactions/history'] });
        },
        onError: (err: any) => {
          setIsReacting(false);
          toast({ 
            title: "Synthesis Error", 
            description: err.message || "A catastrophic failure occurred in the simulation engine.",
            variant: "destructive"
          });
        }
      });
    }, 2000); // 2 second dramatic delay
  };

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden relative">
      {/* Top Navigation / Brand */}
      <header className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-b from-black/80 to-transparent z-50 flex items-center px-6 pointer-events-none">
        <h1 className="font-display text-2xl font-bold tracking-widest text-white flex items-center gap-3 drop-shadow-[0_0_10px_rgba(0,255,255,0.5)]">
          <div className="w-8 h-8 rounded bg-primary/20 border border-primary flex items-center justify-center">
            <span className="text-primary text-sm">ZEN</span>
          </div>
          ZENITH LABS
        </h1>
        <div className="ml-auto flex items-center gap-4 text-xs font-mono text-primary/70">
          <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"/> SYSTEM ONLINE</span>
          <span className="px-2 py-1 bg-primary/10 border border-primary/20 rounded">ENV: SANDBOX</span>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex w-full h-full pt-16 pb-6 px-6 gap-6 relative z-10">
        <ChemicalLibrary />
        
        <div className="flex-1 relative rounded-2xl overflow-hidden shadow-2xl border border-white/5 ring-1 ring-black/50 group">
          <LabScene isReacting={isReacting || testReaction.isPending} />
          
          {/* Reaction overlay text */}
          {(isReacting || testReaction.isPending) && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[2px] z-50">
              <h2 className="text-4xl font-display text-primary animate-pulse tracking-[0.2em] drop-shadow-[0_0_15px_currentColor]">
                SYNTHESIZING...
              </h2>
            </div>
          )}
        </div>
        
        <WorkspaceControls onReact={handleReact} />
      </div>

      <HistoryDrawer />
      
      <ResultModal 
        result={result} 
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
