import { useState } from "react";
import { useLab, type Atmosphere, type Stirring } from "@/hooks/use-lab-state";
import { useTheme } from "@/hooks/use-theme";
import { GlassPanel } from "@/components/ui/glass-panel";
import {
  Thermometer, Beaker, Trash2, Zap, FlaskConical,
  Plus, Copy, ChevronRight, Clock, ListOrdered, Wind,
  Settings2, AlertTriangle, BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ALL_EQUIPMENT, EQUIPMENT_CATEGORIES, EQUIPMENT_PARAMETERS, HIGH_PRESSURE_EQUIPMENT_IDS } from "@/lib/equipment";
import { ALL_CHARACTERIZATION, CHAR_CATEGORIES } from "@/lib/characterization";
import { PrecedentPanel } from "@/components/lab/precedent-panel";

type Tab = "vessel" | "equipment" | "characterization" | "timeline" | "precedents";

function fmtDuration(minutes: number) {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

const ATMOSPHERES: { value: Atmosphere; label: string; hint: string }[] = [
  { value: "air",      label: "Air",      hint: "78% N₂, 21% O₂ — standard open-flask conditions" },
  { value: "nitrogen", label: "Nitrogen", hint: "Inert blanket; prevents moisture and O₂ exposure" },
  { value: "oxygen",   label: "Oxygen",   hint: "Oxidising atmosphere; promotes combustion and oxidation" },
  { value: "argon",    label: "Argon",    hint: "Denser inert gas; preferred for air-sensitive organometallics" },
  { value: "vacuum",   label: "Vacuum",   hint: "Gas-free headspace; used with rotary evaporator or vacuum chamber" },
];

const STIRRING_OPTS: { value: Stirring; label: string; hint: string }[] = [
  { value: "none",   label: "None",   hint: "Static / no mixing" },
  { value: "low",    label: "Low",    hint: "≈ 100–300 rpm — gentle mixing" },
  { value: "medium", label: "Medium", hint: "≈ 400–700 rpm — standard stirring" },
  { value: "high",   label: "High",   hint: "≈ 800–1 200 rpm — vigorous mixing" },
];

interface SliderRowProps {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  description?: string;
  color?: string;
  onChange: (v: number) => void;
}

function SliderRow({ label, unit, value, min, max, step = 1, description, color = "accent", onChange }: SliderRowProps) {
  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <label className="text-[10px] font-medium text-muted-foreground">
          {label}
          {description && <span className="ml-1 text-muted-foreground/50">— {description}</span>}
        </label>
        <div className="flex items-center gap-1">
          <input
            type="number"
            min={min} max={max} step={step} value={value}
            onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value))))}
            className="w-20 bg-input border border-border rounded px-1.5 py-0.5 text-xs font-mono text-right focus:outline-none focus:border-primary/50 text-foreground"
          />
          <span className="text-[10px] text-muted-foreground/60">{unit}</span>
        </div>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={cn("w-full", color === "orange" ? "accent-orange-500" : color === "blue" ? "accent-blue-500" : "accent-primary")}
      />
    </div>
  );
}

export function WorkspaceControls({ onReact }: { onReact: () => void }) {
  const {
    temperature, setTemperature,
    pressure, setPressure,
    atmosphere, setAtmosphere,
    stirring, setStirring,
    selectedChemicals, removeChemical, setChemicalAmount,
    selectedEquipment, toggleEquipment,
    selectedCharacterizations, toggleCharacterization,
    equipmentParams, setEquipmentParam,
    clearWorkspace,
    steps, activeStepIndex, setActiveStepIndex,
    addStep, duplicateStep, deleteStep,
    setStepDuration, setStepLabel,
  } = useLab();
  const { theme } = useTheme();
  const isDark = theme !== "light";

  const [activeTab, setActiveTab] = useState<Tab>("vessel");
  const [eqFilter, setEqFilter] = useState<string>("all");
  const [charFilter, setCharFilter] = useState<string>("all");
  const [showAtmHint, setShowAtmHint] = useState(false);

  const hasChemicals = steps.some(s => s.chemicals.length > 0);
  const defaultedReagents = steps.flatMap((s, stepIdx) =>
    s.chemicals
      .filter(c => c.defaulted)
      .map(c => ({ stepLabel: s.label, stepIdx, name: c.chemicalData.name, amount: c.amount, unit: c.unit }))
  );
  const hasDefaulted = defaultedReagents.length > 0;
  const isReady = hasChemicals && !hasDefaulted;
  const hasHighPressure = selectedEquipment.some(e => HIGH_PRESSURE_EQUIPMENT_IDS.has(e.id));

  const filteredEquipment = eqFilter === "all" ? ALL_EQUIPMENT : ALL_EQUIPMENT.filter(e => e.category === eqFilter);
  const filteredChar = charFilter === "all" ? ALL_CHARACTERIZATION : ALL_CHARACTERIZATION.filter(t => t.category === charFilter);

  const tabs: { id: Tab; label: string; icon?: React.ReactNode; count?: number }[] = [
    { id: "vessel", label: "Vessel" },
    { id: "equipment", label: "Equipment", count: selectedEquipment.length || undefined },
    { id: "characterization", label: "Char.", count: selectedCharacterizations.length || undefined },
    { id: "timeline", label: "Timeline", count: steps.length > 1 ? steps.length : undefined },
    { id: "precedents", label: "Precedents", icon: <BookOpen className="w-2.5 h-2.5" /> },
  ];

  // Collect chemical names from ALL steps for the precedent query
  const allChemicalNames = Array.from(
    new Set(steps.flatMap(s => s.chemicals.map(c => c.chemicalData.name)))
  );

  return (
    <GlassPanel className="w-96 h-full flex flex-col border-r-0 rounded-r-none z-10 relative">
      {/* Header + Tabs */}
      <div className="border-b border-border/40 bg-muted/20">
        <div className="px-5 pt-4 pb-0 flex items-center gap-2">
          <FlaskConical className="text-accent w-4 h-4" />
          <h2 className="text-base font-display tracking-wider">Reaction Setup</h2>
          {steps.length > 1 && (
            <span className="ml-auto text-[10px] text-muted-foreground/60 font-mono">
              {steps[activeStepIndex]?.label ?? ""}
            </span>
          )}
        </div>
        <div className="flex mt-2">
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex-1 py-2 text-[10px] font-medium tracking-wider uppercase transition-all border-b-2 flex items-center justify-center gap-1",
                activeTab === tab.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
              )}>
              {tab.icon}
              {tab.label}
              {tab.count !== undefined && (
                <span className="px-1.5 py-0.5 bg-primary/20 text-primary rounded-full text-[9px] leading-none">{tab.count}</span>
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
            <SliderRow
              label="Temperature" unit="°C" color="orange"
              value={temperature} min={-273} max={2500}
              onChange={setTemperature}
            />

            {/* Atmosphere dropdown */}
            <div>
              <div className="flex items-center gap-1.5 mb-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Wind className="w-3.5 h-3.5 text-sky-400" /> Atmosphere
                </label>
                <button onClick={() => setShowAtmHint(v => !v)}
                  className="ml-auto text-[9px] text-muted-foreground/50 hover:text-primary transition-colors">
                  {showAtmHint ? "hide hint" : "what is this?"}
                </button>
              </div>
              {showAtmHint && (
                <p className="text-[10px] text-muted-foreground/60 mb-2 leading-relaxed bg-sky-500/5 border border-sky-500/15 rounded-lg p-2">
                  {ATMOSPHERES.find(a => a.value === atmosphere)?.hint}
                </p>
              )}
              <select
                value={atmosphere}
                onChange={(e) => setAtmosphere(e.target.value as Atmosphere)}
                className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-sky-500/50 cursor-pointer appearance-none"
              >
                {ATMOSPHERES.map(a => (
                  <option key={a.value} value={a.value}>{a.label}</option>
                ))}
              </select>
              <p className="text-[10px] text-muted-foreground/40 mt-1 leading-relaxed">
                {ATMOSPHERES.find(a => a.value === atmosphere)?.hint}
              </p>
            </div>

            {/* Stirring dropdown */}
            <div>
              <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1.5">
                <span className="text-sm">🌀</span> Stirring
              </label>
              <div className="grid grid-cols-4 gap-1">
                {STIRRING_OPTS.map(opt => (
                  <button key={opt.value}
                    onClick={() => setStirring(opt.value)}
                    title={opt.hint}
                    className={cn(
                      "py-1.5 rounded-lg text-[10px] font-medium border transition-all",
                      stirring === opt.value
                        ? "bg-primary/15 border-primary/40 text-primary"
                        : "bg-muted/30 border-border/50 text-muted-foreground hover:border-border/80"
                    )}>
                    {opt.label}
                  </button>
                ))}
              </div>
              {stirring !== "none" && (
                <p className="text-[10px] text-muted-foreground/40 mt-1">
                  {STIRRING_OPTS.find(s => s.value === stirring)?.hint}
                </p>
              )}
            </div>

            {/* Advanced Conditions — only shown with high-pressure equipment */}
            {hasHighPressure && (
              <div className="border border-orange-500/25 rounded-xl bg-orange-500/5 p-3 space-y-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
                  <p className="text-[10px] font-bold text-orange-400 uppercase tracking-wider">Advanced Conditions</p>
                  <span className="text-[9px] text-orange-400/50">high-pressure equipment detected</span>
                </div>
                <SliderRow
                  label="System Pressure" unit="atm" color="blue"
                  value={pressure} min={0.001} max={250} step={0.1}
                  description="vessel internal pressure"
                  onChange={setPressure}
                />
              </div>
            )}

            {/* Reagents list */}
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
                  <div className="h-[80px] flex items-center justify-center border border-dashed border-border/50 rounded-xl">
                    <p className="text-xs text-muted-foreground/40 italic">Select chemicals from the library</p>
                  </div>
                ) : (
                  selectedChemicals.map((chem, idx) => (
                    <div key={`${chem.chemicalId}-${idx}`}
                      className={cn(
                        "flex items-center justify-between p-2.5 rounded-lg border group",
                        chem.defaulted
                          ? "bg-amber-500/10 border-amber-500/40"
                          : "bg-muted/25 border-border/40"
                      )}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: chem.chemicalData.color, boxShadow: `0 0 6px ${chem.chemicalData.color}` }} />
                        <div className="min-w-0">
                          <p className="text-xs font-medium leading-tight flex items-center gap-1.5">
                            <span className="truncate">{chem.chemicalData.name}</span>
                            {chem.defaulted && (
                              <span
                                title="Auto-defaulted amount — please verify before reacting. Edit the amount to clear this warning."
                                className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-amber-500 dark:text-amber-300 bg-amber-500/15 border border-amber-500/40 rounded-full px-1.5 py-0.5 cursor-help"
                              >
                                <AlertTriangle className="w-2.5 h-2.5" />
                                verify
                              </span>
                            )}
                          </p>
                          <div className="flex items-center gap-1 mt-0.5">
                            <span className="text-[10px] text-muted-foreground font-mono">{chem.chemicalData.formula} ·</span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={chem.amount}
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                if (Number.isFinite(v)) setChemicalAmount(chem.chemicalId, v);
                              }}
                              title={chem.defaulted ? "Auto-defaulted — edit to confirm the real amount" : "Edit amount"}
                              className={cn(
                                "w-16 bg-input border rounded px-1 py-0 text-[10px] font-mono text-right focus:outline-none",
                                chem.defaulted
                                  ? "border-amber-500/50 text-amber-600 dark:text-amber-300 focus:border-amber-500"
                                  : "border-border text-foreground focus:border-primary/50"
                              )}
                            />
                            <span className="text-[10px] text-muted-foreground font-mono">{chem.unit}</span>
                          </div>
                        </div>
                      </div>
                      <button onClick={() => removeChemical(chem.chemicalId)}
                        className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity p-1 flex-shrink-0">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Quick summary chips */}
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
                      className={cn("px-1.5 py-0.5 text-[10px] bg-violet-500/10 border border-violet-500/20 rounded cursor-pointer hover:bg-destructive/10 hover:text-destructive hover:border-destructive/20 transition-colors", isDark ? "text-violet-300" : "text-violet-700")}>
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
              Select equipment — the AI factors this into product prediction. Equipment with a ⚙ icon has adjustable parameters.
            </p>
            <div className="flex flex-wrap gap-1">
              {EQUIPMENT_CATEGORIES.map(cat => (
                <button key={cat.id} onClick={() => setEqFilter(cat.id)}
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-medium border transition-all",
                    eqFilter === cat.id
                      ? "bg-primary/20 border-primary/50 text-primary"
                      : "bg-muted/30 border-border/50 text-muted-foreground hover:border-border/80"
                  )}>
                  {cat.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {filteredEquipment.map(eq => {
                const active = selectedEquipment.some(e => e.id === eq.id);
                const hasParams = !!EQUIPMENT_PARAMETERS[eq.id];
                const isHighP = HIGH_PRESSURE_EQUIPMENT_IDS.has(eq.id);
                return (
                  <button key={eq.id} onClick={() => toggleEquipment(eq)}
                    className={cn(
                      "p-2.5 rounded-xl border text-left transition-all duration-200",
                      active
                        ? "bg-primary/15 border-primary/40 shadow-[0_0_10px_rgba(0,200,255,0.12)]"
                        : "bg-muted/20 border-border/40 hover:border-border/70"
                    )}>
                    <div className="flex items-start justify-between mb-1">
                      <span className="text-lg">{eq.icon}</span>
                      <div className="flex gap-1">
                        {hasParams && <span className="text-[8px] text-muted-foreground/50" title="Has adjustable parameters">⚙</span>}
                        {isHighP && <span className="text-[8px] text-orange-400/70" title="High-pressure equipment">⬆P</span>}
                      </div>
                    </div>
                    <p className={cn("text-[10px] font-semibold leading-tight", active ? "text-primary" : "text-foreground")}>{eq.name}</p>
                    <p className="text-[9px] text-muted-foreground/60 mt-0.5 leading-tight">{eq.description}</p>
                    {active && <div className="mt-1 text-[8px] text-primary font-mono">● ACTIVE</div>}
                  </button>
                );
              })}
            </div>

            {/* Equipment parameter panels */}
            {selectedEquipment
              .filter(eq => EQUIPMENT_PARAMETERS[eq.id])
              .map(eq => {
                const params = EQUIPMENT_PARAMETERS[eq.id];
                const eqParams = equipmentParams[eq.id] ?? {};
                return (
                  <div key={eq.id} className="bg-muted/25 border border-border/50 rounded-xl p-3 space-y-3">
                    <div className="flex items-center gap-2">
                      <Settings2 className="w-3 h-3 text-primary" />
                      <p className="text-[10px] font-bold text-primary uppercase tracking-wider">
                        {eq.icon} {eq.name} Parameters
                      </p>
                    </div>
                    {params.map(param => (
                      <SliderRow
                        key={param.key}
                        label={param.label}
                        unit={param.unit}
                        value={eqParams[param.key] ?? param.defaultValue}
                        min={param.min}
                        max={param.max}
                        step={param.step}
                        description={param.description}
                        onChange={(v) => setEquipmentParam(eq.id, param.key, v)}
                      />
                    ))}
                  </div>
                );
              })}
          </div>
        )}

        {/* ── CHARACTERIZATION TAB ── */}
        {activeTab === "characterization" && (
          <div className="p-4 space-y-3">
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              Select techniques — the AI predicts expected spectra, peak positions, and numerical values.
            </p>
            <div className="flex flex-wrap gap-1">
              {CHAR_CATEGORIES.map(cat => (
                <button key={cat.id} onClick={() => setCharFilter(cat.id)}
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-medium border transition-all",
                    charFilter === cat.id
                      ? cn("bg-violet-500/20 border-violet-500/50", isDark ? "text-violet-300" : "text-violet-700")
                      : "bg-muted/30 border-border/50 text-muted-foreground hover:border-border/80"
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
                        ? "bg-violet-500/10 border-violet-500/35"
                        : "bg-muted/20 border-border/40 hover:border-border/70"
                    )}>
                    <span className="text-base flex-shrink-0 mt-0.5">{tech.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className={cn("text-[11px] font-bold", active ? (isDark ? "text-violet-300" : "text-violet-700") : "text-foreground")}>{tech.abbr}</p>
                        {active && <span className={cn("text-[8px] font-mono", isDark ? "text-violet-400" : "text-violet-600")}>● SELECTED</span>}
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
              <p className="text-[10px] text-muted-foreground flex items-center gap-1.5">
                <ListOrdered className="w-3 h-3" /> Steps run sequentially with their own conditions.
              </p>
              <button onClick={addStep}
                className="flex items-center gap-1 text-[10px] px-2 py-1 bg-primary/15 border border-primary/30 text-primary rounded-lg hover:bg-primary/25 transition-colors">
                <Plus className="w-3 h-3" /> Add Step
              </button>
            </div>

            <div className="space-y-2">
              {steps.map((step, index) => {
                const isActive = index === activeStepIndex;
                const defaultedCount = step.chemicals.filter(c => c.defaulted).length;
                return (
                  <div key={step.id}
                    className={cn("rounded-xl border transition-all duration-200",
                      isActive ? "bg-primary/10 border-primary/40" : "bg-muted/20 border-border/50 hover:border-border/80"
                    )}>
                    <button className="w-full p-3 flex items-center gap-2 text-left"
                      onClick={() => setActiveStepIndex(index)}>
                      <div className={cn("w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center flex-shrink-0",
                        isActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                        {index + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-xs font-semibold truncate flex items-center gap-1.5", isActive ? "text-primary" : "")}>
                          <span className="truncate">{step.label}</span>
                          {defaultedCount > 0 && (
                            <span
                              title={`${defaultedCount} reagent${defaultedCount === 1 ? "" : "s"} have auto-defaulted amounts — verify before reacting.`}
                              className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-500 dark:text-amber-300 bg-amber-500/15 border border-amber-500/40 rounded-full px-1.5 py-0.5 cursor-help"
                            >
                              <AlertTriangle className="w-2.5 h-2.5" />
                              {defaultedCount}
                            </span>
                          )}
                        </p>
                        <p className="text-[10px] text-muted-foreground/60 flex items-center gap-1 mt-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          {fmtDuration(step.duration)} · {step.chemicals.length} reagents · {step.temperature}°C
                        </p>
                      </div>
                      {isActive && <ChevronRight className="w-3 h-3 text-primary flex-shrink-0" />}
                    </button>

                    {isActive && (
                      <div className="px-3 pb-3 space-y-2.5 border-t border-border/30 pt-2.5">
                        <div className="flex items-center gap-2">
                          <label className="text-[10px] text-muted-foreground w-14">Name</label>
                          <input type="text" value={step.label}
                            onChange={(e) => setStepLabel(index, e.target.value)}
                            className="flex-1 bg-input border border-border rounded px-2 py-1 text-xs text-foreground focus:outline-none focus:border-primary/50" />
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-[10px] text-muted-foreground w-14">Duration</label>
                          <input type="number" min={1} max={14400} value={step.duration}
                            onChange={(e) => setStepDuration(index, Math.max(1, Number(e.target.value)))}
                            className="w-20 bg-input border border-border rounded px-2 py-1 text-xs font-mono text-foreground focus:outline-none focus:border-primary/50" />
                          <span className="text-[10px] text-muted-foreground">min</span>
                        </div>
                        <div className="text-[10px] text-muted-foreground/60 space-y-0.5">
                          <p>Atmosphere: {step.atmosphere} · Stirring: {step.stirring}</p>
                          {step.chemicals.length > 0 && <p>Reagents: {step.chemicals.map(c => c.chemicalData.name).join(", ")}</p>}
                          <p>Conditions: {step.temperature}°C {step.pressure !== 1 ? `· ${step.pressure} atm` : ""}</p>
                        </div>
                        <div className="flex gap-1.5 pt-1">
                          <button onClick={() => duplicateStep(index)}
                            className="flex items-center gap-1 text-[10px] px-2 py-1 bg-muted/30 border border-border/50 text-muted-foreground rounded hover:border-border/80 transition-colors">
                            <Copy className="w-2.5 h-2.5" /> Duplicate
                          </button>
                          <button onClick={() => { setActiveTab("vessel"); setActiveStepIndex(index); }}
                            className="flex items-center gap-1 text-[10px] px-2 py-1 bg-primary/10 border border-primary/20 text-primary rounded hover:bg-primary/20 transition-colors">
                            Edit Step →
                          </button>
                          {steps.length > 1 && (
                            <button onClick={() => deleteStep(index)}
                              className="ml-auto flex items-center gap-1 text-[10px] px-2 py-1 bg-destructive/10 border border-destructive/20 text-destructive rounded hover:bg-destructive/20 transition-colors">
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
              <div className="p-2.5 bg-primary/5 border border-primary/15 rounded-lg">
                <p className="text-[10px] text-primary/70">
                  {steps.length} steps · Total: {fmtDuration(steps.reduce((s, step) => s + step.duration, 0))}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ── PRECEDENTS TAB ── */}
        {activeTab === "precedents" && (
          <div className="p-4">
            <p className="text-[10px] text-muted-foreground mb-3 leading-relaxed">
              Condition suggestions pulled from the reaction precedent database, ranked by
              Morgan fingerprint similarity. All confidence levels are data-backed.
            </p>
            <PrecedentPanel chemicalNames={allChemicalNames} />
          </div>
        )}

      </div>

      {/* Initiate Reaction */}
      <div className="p-4 border-t border-border/40 bg-muted/20">
        {hasDefaulted && (
          <div
            data-testid="defaulted-block-warning"
            className="mb-2 p-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 flex items-start gap-2"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300 flex-shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                Verify {defaultedReagents.length} reagent{defaultedReagents.length === 1 ? "" : " amounts"} before reacting
              </p>
              <ul className="mt-1 space-y-0.5">
                {defaultedReagents.slice(0, 4).map((r, i) => (
                  <li key={i} className="text-[10px] text-amber-700/90 dark:text-amber-200/80 leading-tight font-mono truncate">
                    • {steps.length > 1 ? `${r.stepLabel}: ` : ""}{r.name} ({r.amount} {r.unit})
                  </li>
                ))}
                {defaultedReagents.length > 4 && (
                  <li className="text-[10px] text-amber-700/70 dark:text-amber-200/60 leading-tight italic">
                    …and {defaultedReagents.length - 4} more
                  </li>
                )}
              </ul>
              <p className="text-[10px] text-amber-700/80 dark:text-amber-200/70 mt-1 leading-tight">
                Edit each amount to confirm — the reaction is locked until then.
              </p>
            </div>
          </div>
        )}
        <button
          disabled={!isReady}
          onClick={onReact}
          title={
            !hasChemicals
              ? "Add at least one chemical to a step"
              : hasDefaulted
                ? "Confirm auto-defaulted reagent amounts before reacting"
                : undefined
          }
          className={cn(
            "w-full py-3.5 rounded-xl font-display font-bold tracking-wider text-sm flex items-center justify-center gap-2 transition-all duration-300",
            isReady
              ? "bg-primary text-primary-foreground shadow-[0_0_20px_rgba(0,255,255,0.4)] hover:shadow-[0_0_35px_rgba(0,255,255,0.6)] hover:bg-primary/90 hover:-translate-y-0.5"
              : "bg-muted/30 text-muted-foreground cursor-not-allowed border border-border/40"
          )}>
          <Zap className={cn("w-4 h-4", isReady && "animate-pulse")} />
          {steps.length > 1 ? `RUN ${steps.filter(s => s.chemicals.length > 0).length} STEPS` : "INITIATE REACTION"}
        </button>
        {!hasChemicals && (
          <p className="text-center text-[10px] text-muted-foreground/40 mt-1.5">Add at least one chemical to a step</p>
        )}
      </div>
    </GlassPanel>
  );
}
