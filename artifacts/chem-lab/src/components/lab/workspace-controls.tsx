import { useLab } from "@/hooks/use-lab-state";
import { GlassPanel } from "@/components/ui/glass-panel";
import { Thermometer, Gauge, Beaker, Trash2, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

export function WorkspaceControls({ onReact }: { onReact: () => void }) {
  const { 
    temperature, setTemperature, 
    pressure, setPressure, 
    selectedChemicals, removeChemical,
    hypothesis, setHypothesis,
    clearWorkspace
  } = useLab();

  const isReady = selectedChemicals.length > 0 && hypothesis.trim().length > 0;

  return (
    <GlassPanel className="w-96 h-full flex flex-col border-r-0 rounded-r-none z-10 relative">
      <div className="p-6 border-b border-white/5 bg-black/20">
        <h2 className="text-xl font-display flex items-center gap-2">
          <Beaker className="text-accent" />
          Reaction Vessel
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-8">
        
        {/* Environment Controls */}
        <div className="space-y-6">
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Thermometer className="w-4 h-4 text-orange-500" /> Temperature
              </label>
              <span className="font-mono text-sm text-orange-400">{temperature}°C</span>
            </div>
            <input 
              type="range" 
              min="-20" 
              max="1500" 
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
              className="w-full accent-orange-500"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Gauge className="w-4 h-4 text-blue-400" /> Pressure
              </label>
              <span className="font-mono text-sm text-blue-300">{pressure} atm</span>
            </div>
            <input 
              type="range" 
              min="0.1" 
              max="100" 
              step="0.1"
              value={pressure}
              onChange={(e) => setPressure(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
          </div>
        </div>

        {/* Contents */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Vessel Contents</h3>
            {selectedChemicals.length > 0 && (
              <button 
                onClick={clearWorkspace}
                className="text-xs text-destructive hover:text-destructive/80 transition-colors flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" /> Clear
              </button>
            )}
          </div>
          
          <div className="space-y-2 min-h-[100px]">
            {selectedChemicals.length === 0 ? (
              <div className="h-[100px] flex items-center justify-center border border-dashed border-white/10 rounded-xl bg-black/10">
                <p className="text-xs text-muted-foreground/50 italic">Vessel is empty</p>
              </div>
            ) : (
              selectedChemicals.map((chem, idx) => (
                <div key={`${chem.chemicalId}-${idx}`} className="flex items-center justify-between p-3 rounded-lg bg-black/30 border border-white/5 group">
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-2 h-2 rounded-full" 
                      style={{ backgroundColor: chem.chemicalData.color, boxShadow: `0 0 8px ${chem.chemicalData.color}` }}
                    />
                    <div>
                      <p className="text-sm font-medium">{chem.chemicalData.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{chem.amount} {chem.unit}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => removeChemical(chem.chemicalId)}
                    className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Hypothesis */}
        <div>
          <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Experimental Hypothesis</h3>
          <textarea
            value={hypothesis}
            onChange={(e) => setHypothesis(e.target.value)}
            placeholder="What do you expect will happen? e.g., 'The acid and base will neutralize to form a salt and water, releasing heat.'"
            className="w-full h-32 bg-black/40 border border-white/10 rounded-xl p-3 text-sm text-foreground focus:outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/50 transition-all resize-none placeholder:text-muted-foreground/40"
          />
        </div>

      </div>

      <div className="p-6 border-t border-white/5 bg-black/40">
        <button
          disabled={!isReady}
          onClick={onReact}
          className={cn(
            "w-full py-4 rounded-xl font-display font-bold tracking-wider text-sm flex items-center justify-center gap-2 transition-all duration-300",
            isReady 
              ? "bg-primary text-primary-foreground shadow-[0_0_20px_rgba(0,255,255,0.4)] hover:shadow-[0_0_30px_rgba(0,255,255,0.6)] hover:bg-primary/90 hover:-translate-y-0.5"
              : "bg-white/5 text-muted-foreground cursor-not-allowed border border-white/5"
          )}
        >
          <Zap className={cn("w-5 h-5", isReady && "animate-pulse")} />
          INITIATE REACTION
        </button>
      </div>
    </GlassPanel>
  );
}
