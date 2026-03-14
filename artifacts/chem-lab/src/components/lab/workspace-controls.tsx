import { useState } from "react";
import { useLab } from "@/hooks/use-lab-state";
import { GlassPanel } from "@/components/ui/glass-panel";
import { Thermometer, Gauge, Beaker, Trash2, Zap, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { ALL_EQUIPMENT, EQUIPMENT_CATEGORIES } from "@/lib/equipment";
import { ALL_CHARACTERIZATION, CHAR_CATEGORIES } from "@/lib/characterization";

type Tab = "vessel" | "equipment" | "characterization";

export function WorkspaceControls({ onReact }: { onReact: () => void }) {
  const {
    temperature, setTemperature,
    pressure, setPressure,
    selectedChemicals, removeChemical,
    selectedEquipment, toggleEquipment,
    selectedCharacterizations, toggleCharacterization,
    clearWorkspace
  } = useLab();

  const [activeTab, setActiveTab] = useState<Tab>("vessel");
  const [eqFilter, setEqFilter] = useState<string>("all");
  const [charFilter, setCharFilter] = useState<string>("all");

  const isReady = selectedChemicals.length > 0;

  const filteredEquipment = eqFilter === "all"
    ? ALL_EQUIPMENT
    : ALL_EQUIPMENT.filter(e => e.category === eqFilter);

  const filteredChar = charFilter === "all"
    ? ALL_CHARACTERIZATION
    : ALL_CHARACTERIZATION.filter(t => t.category === charFilter);

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "vessel", label: "Vessel" },
    { id: "equipment", label: "Equipment", count: selectedEquipment.length || undefined },
    { id: "characterization", label: "Characterization", count: selectedCharacterizations.length || undefined },
  ];

  return (
    <GlassPanel className="w-96 h-full flex flex-col border-r-0 rounded-r-none z-10 relative">
      {/* Header + Tabs */}
      <div className="border-b border-white/5 bg-black/20">
        <div className="px-5 pt-4 pb-0 flex items-center gap-2">
          <FlaskConical className="text-accent w-4 h-4" />
          <h2 className="text-base font-display tracking-wider">Reaction Setup</h2>
        </div>
        <div className="flex mt-2">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex-1 py-2 text-[10px] font-medium tracking-wider uppercase transition-all border-b-2 flex items-center justify-center gap-1",
                activeTab === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="px-1.5 py-0.5 bg-primary/20 text-primary rounded-full text-[9px] leading-none">
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">

        {/* ── VESSEL TAB ── */}
        {activeTab === "vessel" && (
          <div className="p-4 space-y-5">
            {/* Temperature */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Thermometer className="w-3.5 h-3.5 text-orange-500" /> Temperature
                </label>
                <span className="font-mono text-xs text-orange-400">{temperature}°C</span>
              </div>
              <input type="range" min="-20" max="1500" value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
                className="w-full accent-orange-500" />
              <div className="flex justify-between text-[9px] text-muted-foreground/40 mt-0.5">
                <span>−20°C</span><span>1500°C</span>
              </div>
            </div>

            {/* Pressure */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-blue-400" /> Pressure
                </label>
                <span className="font-mono text-xs text-blue-300">{pressure} atm</span>
              </div>
              <input type="range" min="0.1" max="100" step="0.1" value={pressure}
                onChange={(e) => setPressure(Number(e.target.value))}
                className="w-full accent-blue-500" />
              <div className="flex justify-between text-[9px] text-muted-foreground/40 mt-0.5">
                <span>0.1 atm</span><span>100 atm</span>
              </div>
            </div>

            {/* Reagents */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Beaker className="w-3 h-3" /> Reagents in Vessel
                </h3>
                {selectedChemicals.length > 0 && (
                  <button onClick={clearWorkspace}
                    className="text-[10px] text-destructive hover:text-destructive/80 flex items-center gap-1">
                    <Trash2 className="w-3 h-3" /> Clear All
                  </button>
                )}
              </div>
              <div className="space-y-1.5 min-h-[80px]">
                {selectedChemicals.length === 0 ? (
                  <div className="h-[80px] flex items-center justify-center border border-dashed border-white/10 rounded-xl">
                    <p className="text-xs text-muted-foreground/40 italic">Select chemicals from the library</p>
                  </div>
                ) : (
                  selectedChemicals.map((chem, idx) => (
                    <div key={`${chem.chemicalId}-${idx}`}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-black/30 border border-white/5 group">
                      <div className="flex items-center gap-2.5">
                        <div className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: chem.chemicalData.color, boxShadow: `0 0 6px ${chem.chemicalData.color}` }} />
                        <div>
                          <p className="text-xs font-medium leading-tight">{chem.chemicalData.name}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">{chem.chemicalData.formula} · {chem.amount} {chem.unit}</p>
                        </div>
                      </div>
                      <button onClick={() => removeChemical(chem.chemicalId)}
                        className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity p-1">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Active summaries */}
            {selectedEquipment.length > 0 && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">Active Equipment</p>
                <div className="flex flex-wrap gap-1">
                  {selectedEquipment.map(eq => (
                    <span key={eq.id} onClick={() => toggleEquipment(eq)}
                      className="px-1.5 py-0.5 text-[10px] bg-accent/10 border border-accent/20 text-accent rounded cursor-pointer hover:bg-destructive/10 hover:text-destructive hover:border-destructive/20 transition-colors">
                      {eq.icon} {eq.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {selectedCharacterizations.length > 0 && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">Active Characterization</p>
                <div className="flex flex-wrap gap-1">
                  {selectedCharacterizations.map(t => (
                    <span key={t.id} onClick={() => toggleCharacterization(t)}
                      className="px-1.5 py-0.5 text-[10px] bg-violet-500/10 border border-violet-500/20 text-violet-300 rounded cursor-pointer hover:bg-destructive/10 hover:text-destructive hover:border-destructive/20 transition-colors">
                      {t.icon} {t.abbr}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── EQUIPMENT TAB ── */}
        {activeTab === "equipment" && (
          <div className="p-4 space-y-3">
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              Select equipment. The AI factors this into predicting reaction products and conditions.
            </p>
            <div className="flex flex-wrap gap-1">
              {EQUIPMENT_CATEGORIES.map(cat => (
                <button key={cat.id} onClick={() => setEqFilter(cat.id)}
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-medium border transition-all",
                    eqFilter === cat.id
                      ? "bg-primary/20 border-primary/50 text-primary"
                      : "bg-black/20 border-white/10 text-muted-foreground hover:border-white/20"
                  )}>
                  {cat.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {filteredEquipment.map(eq => {
                const active = selectedEquipment.some(e => e.id === eq.id);
                return (
                  <button key={eq.id} onClick={() => toggleEquipment(eq)}
                    className={cn(
                      "p-2.5 rounded-xl border text-left transition-all duration-200",
                      active
                        ? "bg-primary/15 border-primary/40 shadow-[0_0_10px_rgba(0,200,255,0.12)]"
                        : "bg-black/20 border-white/5 hover:border-white/15"
                    )}>
                    <div className="text-lg mb-1">{eq.icon}</div>
                    <p className={cn("text-[10px] font-semibold leading-tight", active ? "text-primary" : "text-foreground")}>{eq.name}</p>
                    <p className="text-[9px] text-muted-foreground/60 mt-0.5 leading-tight">{eq.description}</p>
                    {active && <div className="mt-1 text-[8px] text-primary font-mono">● ACTIVE</div>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── CHARACTERIZATION TAB ── */}
        {activeTab === "characterization" && (
          <div className="p-4 space-y-3">
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              Select characterization techniques. The AI will predict expected results for each technique based on the reaction products.
            </p>
            <div className="flex flex-wrap gap-1">
              {CHAR_CATEGORIES.map(cat => (
                <button key={cat.id} onClick={() => setCharFilter(cat.id)}
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-medium border transition-all",
                    charFilter === cat.id
                      ? "bg-violet-500/20 border-violet-500/50 text-violet-300"
                      : "bg-black/20 border-white/10 text-muted-foreground hover:border-white/20"
                  )}>
                  {cat.label}
                </button>
              ))}
            </div>
            <div className="space-y-1.5">
              {filteredChar.map(tech => {
                const active = selectedCharacterizations.some(t => t.id === tech.id);
                return (
                  <button key={tech.id} onClick={() => toggleCharacterization(tech)}
                    className={cn(
                      "w-full p-3 rounded-xl border text-left transition-all duration-200 flex items-start gap-3",
                      active
                        ? "bg-violet-500/10 border-violet-500/35 shadow-[0_0_10px_rgba(139,92,246,0.1)]"
                        : "bg-black/20 border-white/5 hover:border-white/15"
                    )}>
                    <span className="text-base flex-shrink-0 mt-0.5">{tech.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className={cn("text-[11px] font-bold", active ? "text-violet-300" : "text-foreground")}>{tech.abbr}</p>
                        {active && <span className="text-[8px] text-violet-400 font-mono">● SELECTED</span>}
                      </div>
                      <p className="text-[10px] text-muted-foreground/80 leading-tight truncate">{tech.name}</p>
                      <p className="text-[9px] text-muted-foreground/50 leading-tight mt-0.5">{tech.whatItMeasures}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Initiate Reaction */}
      <div className="p-4 border-t border-white/5 bg-black/40">
        <button
          disabled={!isReady}
          onClick={onReact}
          className={cn(
            "w-full py-3.5 rounded-xl font-display font-bold tracking-wider text-sm flex items-center justify-center gap-2 transition-all duration-300",
            isReady
              ? "bg-primary text-primary-foreground shadow-[0_0_20px_rgba(0,255,255,0.4)] hover:shadow-[0_0_35px_rgba(0,255,255,0.6)] hover:bg-primary/90 hover:-translate-y-0.5"
              : "bg-white/5 text-muted-foreground cursor-not-allowed border border-white/5"
          )}
        >
          <Zap className={cn("w-4 h-4", isReady && "animate-pulse")} />
          INITIATE REACTION
        </button>
        {!isReady && (
          <p className="text-center text-[10px] text-muted-foreground/40 mt-1.5">Add at least one chemical</p>
        )}
      </div>
    </GlassPanel>
  );
}
