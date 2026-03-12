import { useState } from "react";
import { useLab } from "@/hooks/use-lab-state";
import { GlassPanel } from "@/components/ui/glass-panel";
import { Thermometer, Gauge, Beaker, Trash2, Zap, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { ALL_EQUIPMENT, EQUIPMENT_CATEGORIES } from "@/lib/equipment";

export function WorkspaceControls({ onReact }: { onReact: () => void }) {
  const {
    temperature, setTemperature,
    pressure, setPressure,
    selectedChemicals, removeChemical,
    selectedEquipment, toggleEquipment,
    clearWorkspace
  } = useLab();

  const [eqFilter, setEqFilter] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<"vessel" | "equipment">("vessel");

  const isReady = selectedChemicals.length > 0;

  const filteredEquipment = eqFilter === "all"
    ? ALL_EQUIPMENT
    : ALL_EQUIPMENT.filter(e => e.category === eqFilter);

  return (
    <GlassPanel className="w-96 h-full flex flex-col border-r-0 rounded-r-none z-10 relative">
      {/* Panel Header with Tabs */}
      <div className="border-b border-white/5 bg-black/20">
        <div className="p-5 pb-0 flex items-center gap-2">
          <FlaskConical className="text-accent w-5 h-5" />
          <h2 className="text-lg font-display">Reaction Setup</h2>
        </div>
        <div className="flex mt-3">
          <button
            onClick={() => setActiveTab("vessel")}
            className={cn(
              "flex-1 py-2.5 text-xs font-medium tracking-wider uppercase transition-all border-b-2",
              activeTab === "vessel"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            Vessel Contents
          </button>
          <button
            onClick={() => setActiveTab("equipment")}
            className={cn(
              "flex-1 py-2.5 text-xs font-medium tracking-wider uppercase transition-all border-b-2",
              activeTab === "equipment"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            Equipment {selectedEquipment.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 bg-primary/20 text-primary rounded-full text-[10px]">
                {selectedEquipment.length}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">

        {/* ── VESSEL TAB ── */}
        {activeTab === "vessel" && (
          <div className="p-5 space-y-6">

            {/* Temperature */}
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
              <div className="flex justify-between text-[10px] text-muted-foreground/50 mt-1">
                <span>−20°C</span><span>Room temp</span><span>1500°C</span>
              </div>
            </div>

            {/* Pressure */}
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
              <div className="flex justify-between text-[10px] text-muted-foreground/50 mt-1">
                <span>0.1 atm</span><span>1 atm</span><span>100 atm</span>
              </div>
            </div>

            {/* Chemicals in vessel */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  <Beaker className="w-3.5 h-3.5" /> Reagents Added
                </h3>
                {selectedChemicals.length > 0 && (
                  <button
                    onClick={clearWorkspace}
                    className="text-xs text-destructive hover:text-destructive/80 transition-colors flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Clear All
                  </button>
                )}
              </div>

              <div className="space-y-2 min-h-[80px]">
                {selectedChemicals.length === 0 ? (
                  <div className="h-[80px] flex items-center justify-center border border-dashed border-white/10 rounded-xl bg-black/10">
                    <p className="text-xs text-muted-foreground/40 italic">Select chemicals from the library</p>
                  </div>
                ) : (
                  selectedChemicals.map((chem, idx) => (
                    <div
                      key={`${chem.chemicalId}-${idx}`}
                      className="flex items-center justify-between p-3 rounded-lg bg-black/30 border border-white/5 group"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{
                            backgroundColor: chem.chemicalData.color,
                            boxShadow: `0 0 8px ${chem.chemicalData.color}`
                          }}
                        />
                        <div>
                          <p className="text-sm font-medium leading-tight">{chem.chemicalData.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">{chem.chemicalData.formula} · {chem.amount} {chem.unit}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => removeChemical(chem.chemicalId)}
                        className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Active equipment summary */}
            {selectedEquipment.length > 0 && (
              <div>
                <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Active Equipment</h3>
                <div className="flex flex-wrap gap-1.5">
                  {selectedEquipment.map(eq => (
                    <span
                      key={eq.id}
                      onClick={() => toggleEquipment(eq)}
                      className="px-2 py-1 text-xs bg-accent/10 border border-accent/25 text-accent rounded-lg cursor-pointer hover:bg-destructive/10 hover:border-destructive/25 hover:text-destructive transition-colors"
                      title={`Click to remove ${eq.name}`}
                    >
                      {eq.icon} {eq.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── EQUIPMENT TAB ── */}
        {activeTab === "equipment" && (
          <div className="p-5 space-y-4">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Select equipment to use in your experiment. The AI will factor this into predicting reaction products and conditions.
            </p>

            {/* Category filter */}
            <div className="flex flex-wrap gap-1.5">
              {EQUIPMENT_CATEGORIES.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setEqFilter(cat.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-xs font-medium border transition-all",
                    eqFilter === cat.id
                      ? "bg-primary/20 border-primary/50 text-primary"
                      : "bg-black/20 border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Equipment grid */}
            <div className="grid grid-cols-2 gap-2">
              {filteredEquipment.map(eq => {
                const active = selectedEquipment.some(e => e.id === eq.id);
                return (
                  <button
                    key={eq.id}
                    onClick={() => toggleEquipment(eq)}
                    className={cn(
                      "p-3 rounded-xl border text-left transition-all duration-200 group",
                      active
                        ? "bg-primary/15 border-primary/40 shadow-[0_0_12px_rgba(0,200,255,0.15)]"
                        : "bg-black/20 border-white/5 hover:border-white/15 hover:bg-black/30"
                    )}
                  >
                    <div className="text-xl mb-1.5">{eq.icon}</div>
                    <p className={cn("text-xs font-semibold leading-tight", active ? "text-primary" : "text-foreground")}>
                      {eq.name}
                    </p>
                    <p className="text-[10px] text-muted-foreground/60 mt-0.5 leading-tight">{eq.description}</p>
                    {active && (
                      <div className="mt-1.5 text-[9px] text-primary font-mono tracking-wider">● ACTIVE</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Initiate Reaction Button */}
      <div className="p-5 border-t border-white/5 bg-black/40">
        <button
          disabled={!isReady}
          onClick={onReact}
          className={cn(
            "w-full py-4 rounded-xl font-display font-bold tracking-wider text-sm flex items-center justify-center gap-2 transition-all duration-300",
            isReady
              ? "bg-primary text-primary-foreground shadow-[0_0_20px_rgba(0,255,255,0.4)] hover:shadow-[0_0_35px_rgba(0,255,255,0.6)] hover:bg-primary/90 hover:-translate-y-0.5"
              : "bg-white/5 text-muted-foreground cursor-not-allowed border border-white/5"
          )}
        >
          <Zap className={cn("w-5 h-5", isReady && "animate-pulse")} />
          INITIATE REACTION
        </button>
        {!isReady && (
          <p className="text-center text-xs text-muted-foreground/50 mt-2">Add at least one chemical to proceed</p>
        )}
      </div>
    </GlassPanel>
  );
}
