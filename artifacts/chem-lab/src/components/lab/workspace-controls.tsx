import { useState } from "react";
import { useLab } from "@/hooks/use-lab-state";
import { GlassPanel } from "@/components/ui/glass-panel";
import {
  Thermometer, Gauge, Beaker, Trash2, Zap, FlaskConical,
  Plus, Copy, ChevronRight, Clock, ListOrdered,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ALL_EQUIPMENT, EQUIPMENT_CATEGORIES } from "@/lib/equipment";
import { ALL_CHARACTERIZATION, CHAR_CATEGORIES } from "@/lib/characterization";

type Tab = "vessel" | "equipment" | "characterization" | "timeline";

/** Format minutes → "Xh Ym" or "Xm" */
function fmtDuration(minutes: number) {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function WorkspaceControls({ onReact }: { onReact: () => void }) {
  const {
    temperature, setTemperature,
    pressure, setPressure,
    selectedChemicals, removeChemical,
    selectedEquipment, toggleEquipment,
    selectedCharacterizations, toggleCharacterization,
    clearWorkspace,
    steps, activeStepIndex, setActiveStepIndex,
    addStep, duplicateStep, deleteStep,
    setStepDuration, setStepLabel,
  } = useLab();

  const [activeTab, setActiveTab] = useState<Tab>("vessel");
  const [eqFilter, setEqFilter] = useState<string>("all");
  const [charFilter, setCharFilter] = useState<string>("all");

  const isReady = steps.some(s => s.chemicals.length > 0);

  const filteredEquipment = eqFilter === "all"
    ? ALL_EQUIPMENT
    : ALL_EQUIPMENT.filter(e => e.category === eqFilter);

  const filteredChar = charFilter === "all"
    ? ALL_CHARACTERIZATION
    : ALL_CHARACTERIZATION.filter(t => t.category === charFilter);

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "vessel", label: "Vessel" },
    { id: "equipment", label: "Equipment", count: selectedEquipment.length || undefined },
    { id: "characterization", label: "Char.", count: selectedCharacterizations.length || undefined },
    { id: "timeline", label: "Timeline", count: steps.length > 1 ? steps.length : undefined },
  ];

  return (
    <GlassPanel className="w-96 h-full flex flex-col border-r-0 rounded-r-none z-10 relative">
      {/* Header + Tabs */}
      <div className="border-b border-white/5 bg-black/20">
        <div className="px-5 pt-4 pb-0 flex items-center gap-2">
          <FlaskConical className="text-accent w-4 h-4" />
          <h2 className="text-base font-display tracking-wider">Reaction Setup</h2>
          {steps.length > 1 && (
            <span className="ml-auto text-[10px] text-muted-foreground/60 font-mono">
              Editing: {steps[activeStepIndex]?.label ?? ""}
            </span>
          )}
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
            {/* Temperature — range: −273 to 2500 °C */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Thermometer className="w-3.5 h-3.5 text-orange-500" /> Temperature
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="-273"
                    max="2500"
                    value={temperature}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTemperature(Math.max(-273, Math.min(2500, v)));
                    }}
                    className="w-20 bg-black/40 border border-white/10 rounded px-1.5 py-0.5 text-xs font-mono text-orange-400 text-right focus:outline-none focus:border-orange-500/50"
                  />
                  <span className="text-[10px] text-orange-400/70">°C</span>
                </div>
              </div>
              <input
                type="range"
                min="-273"
                max="2500"
                value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
                className="w-full accent-orange-500"
              />
              <div className="flex justify-between text-[9px] text-muted-foreground/40 mt-0.5">
                <span>−273°C</span><span>2500°C</span>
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
                          <p className="text-[10px] text-muted-foreground font-mono">
                            {chem.chemicalData.formula} · {chem.amount} {chem.unit}
                          </p>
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
              Select characterization techniques. The AI will predict expected results for each technique.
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

        {/* ── TIMELINE TAB ── */}
        {activeTab === "timeline" && (
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] text-muted-foreground leading-relaxed flex items-center gap-1.5">
                <ListOrdered className="w-3 h-3" />
                Multi-step reaction timeline. Each step runs sequentially.
              </p>
              <button
                onClick={addStep}
                className="flex items-center gap-1 text-[10px] px-2 py-1 bg-primary/15 border border-primary/30 text-primary rounded-lg hover:bg-primary/25 transition-colors"
              >
                <Plus className="w-3 h-3" /> Add Step
              </button>
            </div>

            <div className="space-y-2">
              {steps.map((step, index) => {
                const isActive = index === activeStepIndex;
                return (
                  <div
                    key={step.id}
                    className={cn(
                      "rounded-xl border transition-all duration-200",
                      isActive
                        ? "bg-primary/10 border-primary/40 shadow-[0_0_12px_rgba(0,200,255,0.08)]"
                        : "bg-black/20 border-white/8 hover:border-white/20"
                    )}
                  >
                    {/* Step header */}
                    <button
                      className="w-full p-3 flex items-center gap-2 text-left"
                      onClick={() => setActiveStepIndex(index)}
                    >
                      <div className={cn(
                        "w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center flex-shrink-0",
                        isActive ? "bg-primary text-primary-foreground" : "bg-white/10 text-muted-foreground"
                      )}>
                        {index + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-xs font-semibold truncate", isActive ? "text-primary" : "text-foreground")}>
                          {step.label}
                        </p>
                        <p className="text-[10px] text-muted-foreground/60 flex items-center gap-1 mt-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          {fmtDuration(step.duration)}
                          {" · "}
                          {step.chemicals.length} reagent{step.chemicals.length !== 1 ? "s" : ""}
                          {step.equipment.length > 0 && ` · ${step.equipment.length} equip.`}
                        </p>
                      </div>
                      {isActive && <ChevronRight className="w-3 h-3 text-primary flex-shrink-0" />}
                    </button>

                    {/* Expanded editor when active */}
                    {isActive && (
                      <div className="px-3 pb-3 space-y-2.5 border-t border-white/5 pt-2.5">
                        {/* Label editor */}
                        <div className="flex items-center gap-2">
                          <label className="text-[10px] text-muted-foreground w-14 flex-shrink-0">Name</label>
                          <input
                            type="text"
                            value={step.label}
                            onChange={(e) => setStepLabel(index, e.target.value)}
                            className="flex-1 bg-black/40 border border-white/10 rounded px-2 py-1 text-xs focus:outline-none focus:border-primary/50"
                          />
                        </div>
                        {/* Duration editor */}
                        <div className="flex items-center gap-2">
                          <label className="text-[10px] text-muted-foreground w-14 flex-shrink-0">Duration</label>
                          <input
                            type="number"
                            min="1"
                            max="14400"
                            value={step.duration}
                            onChange={(e) => setStepDuration(index, Math.max(1, Number(e.target.value)))}
                            className="w-20 bg-black/40 border border-white/10 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-primary/50"
                          />
                          <span className="text-[10px] text-muted-foreground">min</span>
                        </div>
                        {/* Summary */}
                        <div className="text-[10px] text-muted-foreground/60 space-y-0.5">
                          {step.chemicals.length > 0 && (
                            <p>Reagents: {step.chemicals.map(c => c.chemicalData.name).join(", ")}</p>
                          )}
                          {step.equipment.length > 0 && (
                            <p>Equipment: {step.equipment.map(e => e.name).join(", ")}</p>
                          )}
                          <p>Conditions: {step.temperature}°C, {step.pressure} atm</p>
                        </div>
                        {/* Action buttons */}
                        <div className="flex gap-1.5 pt-1">
                          <button
                            onClick={() => duplicateStep(index)}
                            className="flex items-center gap-1 text-[10px] px-2 py-1 bg-black/30 border border-white/10 text-muted-foreground rounded hover:border-white/20 transition-colors"
                          >
                            <Copy className="w-2.5 h-2.5" /> Duplicate
                          </button>
                          <button
                            onClick={() => { setActiveTab("vessel"); setActiveStepIndex(index); }}
                            className="flex items-center gap-1 text-[10px] px-2 py-1 bg-primary/10 border border-primary/20 text-primary rounded hover:bg-primary/20 transition-colors"
                          >
                            Edit Step →
                          </button>
                          {steps.length > 1 && (
                            <button
                              onClick={() => deleteStep(index)}
                              className="ml-auto flex items-center gap-1 text-[10px] px-2 py-1 bg-destructive/10 border border-destructive/20 text-destructive rounded hover:bg-destructive/20 transition-colors"
                            >
                              <Trash2 className="w-2.5 h-2.5" /> Delete
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {steps.length > 1 && (
              <div className="mt-2 p-2.5 bg-primary/5 border border-primary/15 rounded-lg">
                <p className="text-[10px] text-primary/70 leading-relaxed">
                  Running {steps.length} steps · Total duration:{" "}
                  {fmtDuration(steps.reduce((s, step) => s + step.duration, 0))}
                </p>
              </div>
            )}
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
          {steps.length > 1 ? `RUN ${steps.length} STEPS` : "INITIATE REACTION"}
        </button>
        {!isReady && (
          <p className="text-center text-[10px] text-muted-foreground/40 mt-1.5">
            Add at least one chemical to a step
          </p>
        )}
      </div>
    </GlassPanel>
  );
}
