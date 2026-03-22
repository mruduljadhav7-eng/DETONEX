import { useState, useMemo, useCallback } from "react";
import { useGetChemicals } from "@workspace/api-client-react";
import { GlassPanel } from "@/components/ui/glass-panel";
import { Search, Plus, Globe, Loader2, AlertCircle, X } from "lucide-react";
import { cn, getHazardColorClass } from "@/lib/utils";
import { useLab } from "@/hooks/use-lab-state";
import { motion, AnimatePresence } from "framer-motion";
import type { Chemical } from "@workspace/api-client-react";

type Unit = "g" | "kg" | "mL" | "L" | "mol";

function unitsForState(state: string): Unit[] {
  switch (state) {
    case "solid": return ["g", "kg", "mol"];
    case "liquid": return ["mL", "L", "mol"];
    case "gas": return ["mol"];
    default: return ["g", "mL", "mol"];
  }
}

function defaultUnit(state: string): Unit {
  switch (state) {
    case "solid": return "g";
    case "gas": return "mol";
    default: return "mL";
  }
}

function normalizeToMol(amount: number, unit: Unit, chem: Chemical): { amount: number; unit: Unit } {
  const mm = (chem as any).molarMass as number | undefined;
  if (unit === "g" && mm) return { amount: amount / mm, unit: "mol" };
  if (unit === "kg" && mm) return { amount: (amount * 1000) / mm, unit: "mol" };
  if (unit === "mol") return { amount, unit: "mol" };
  const density = (chem as any).density as number | undefined;
  if (unit === "mL" && density && mm) return { amount: (amount * density) / mm, unit: "mol" };
  if (unit === "L"  && density && mm) return { amount: (amount * 1000 * density) / mm, unit: "mol" };
  return { amount, unit };
}

/** API base URL via Vite env */
const API_BASE = `${import.meta.env.BASE_URL}api`;

export function ChemicalLibrary() {
  const { data: chemicals, isLoading } = useGetChemicals();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const { addChemical } = useLab();

  const [selectedChem, setSelectedChem] = useState<string | null>(null);
  const [amount, setAmount] = useState(10);
  const [unit, setUnit] = useState<Unit>("g");

  // Online lookup state
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [onlineResult, setOnlineResult] = useState<Chemical | null>(null);
  const [onlineCache, setOnlineCache] = useState<Record<string, Chemical>>({});

  const categories = useMemo(() => {
    if (!chemicals) return ["all"];
    const cats = Array.from(new Set(chemicals.map(c => c.category))).sort();
    return ["all", ...cats];
  }, [chemicals]);

  const filteredChemicals = useMemo(() => {
    if (!chemicals) return [];
    const q = search.toLowerCase();
    return chemicals.filter(c => {
      const matchesSearch = !q || c.name.toLowerCase().includes(q) || c.formula.toLowerCase().includes(q);
      const matchesCategory = activeCategory === "all" || c.category === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [chemicals, search, activeCategory]);

  const showLookupButton = search.trim().length >= 2 && filteredChemicals.length === 0 && !isLoading;

  const handleLookup = useCallback(async () => {
    const q = search.trim();
    if (!q) return;
    // Check cache first
    if (onlineCache[q.toLowerCase()]) {
      setOnlineResult(onlineCache[q.toLowerCase()]);
      setLookupError(null);
      return;
    }
    setLookupLoading(true);
    setLookupError(null);
    setOnlineResult(null);
    try {
      const resp = await fetch(`${API_BASE}/chemicals/lookup?q=${encodeURIComponent(q)}`);
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Lookup failed");
      const chem = data.compound as Chemical;
      setOnlineResult(chem);
      setOnlineCache(prev => ({ ...prev, [q.toLowerCase()]: chem }));
    } catch (err: any) {
      setLookupError(err.message ?? "Online lookup failed");
    } finally {
      setLookupLoading(false);
    }
  }, [search, onlineCache]);

  function handleSelectChem(chemId: string | null, chem?: Chemical) {
    setSelectedChem(chemId);
    if (chem) { setUnit(defaultUnit(chem.state)); setAmount(10); }
  }

  function handleAdd(e: React.MouseEvent, chem: Chemical) {
    e.stopPropagation();
    const normalized = normalizeToMol(amount, unit, chem);
    addChemical(chem, normalized.amount, normalized.unit as any);
    setOnlineResult(null);
  }

  function ChemCard({ chem, badge }: { chem: Chemical; badge?: string }) {
    const isSelected = selectedChem === chem.id;
    const availableUnits = unitsForState(chem.state);
    const mm = (chem as any).molarMass as number | undefined;

    return (
      <div className={cn(
        "group relative border border-white/5 rounded-xl bg-black/20 overflow-hidden transition-all duration-300",
        isSelected ? "ring-1 ring-primary border-primary/30" : "hover:border-white/20 hover:bg-black/40"
      )}>
        <div className="p-4 cursor-pointer"
          onClick={() => handleSelectChem(isSelected ? null : chem.id, isSelected ? undefined : chem)}>
          <div className="flex justify-between items-start mb-1">
            <div className="flex-1 min-w-0 pr-2">
              <div className="flex items-center gap-1.5 mb-0.5">
                <h3 className="font-medium text-foreground text-sm leading-tight">{chem.name}</h3>
                {badge && (
                  <span className="px-1 py-0.5 text-[8px] bg-sky-500/20 border border-sky-500/30 text-sky-300 rounded font-mono uppercase">{badge}</span>
                )}
              </div>
              <span className="font-mono text-xs text-primary/80">{chem.formula}</span>
            </div>
            <div className="w-3 h-3 rounded-full shadow-[0_0_10px_currentColor] flex-shrink-0 mt-0.5"
              style={{ color: chem.color, backgroundColor: chem.color }} />
          </div>
          <div className="flex items-center gap-2 mt-3">
            <span className={cn("text-[10px] px-2 py-0.5 rounded-sm border uppercase tracking-wider", getHazardColorClass(chem.hazardLevel))}>
              {chem.hazardLevel}
            </span>
            <span className="text-[10px] text-muted-foreground uppercase">{chem.state}</span>
            {mm && <span className="text-[10px] text-muted-foreground/50 font-mono ml-auto">{mm} g/mol</span>}
          </div>
        </div>

        <AnimatePresence>
          {isSelected && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="px-4 pb-4 overflow-hidden border-t border-white/5 bg-black/40">
              <p className="text-xs text-muted-foreground mt-3 mb-4 leading-relaxed">{chem.description}</p>
              <div className="flex items-center gap-2">
                <input type="number" value={amount}
                  onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                  className="w-16 bg-black/50 border border-white/10 rounded-md px-2 py-1 text-sm focus:outline-none focus:border-primary/50"
                  min="0" step="any" />
                <select value={unit} onChange={(e) => setUnit(e.target.value as Unit)}
                  className="bg-black/50 border border-white/10 rounded-md px-1.5 py-1 text-xs text-muted-foreground focus:outline-none focus:border-primary/50 cursor-pointer">
                  {availableUnits.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
                <button onClick={(e) => handleAdd(e, chem)}
                  className="ml-auto flex items-center gap-1 bg-primary/20 hover:bg-primary/30 text-primary px-3 py-1.5 rounded-md text-xs font-medium transition-colors border border-primary/30">
                  <Plus className="w-3 h-3" /> Add to Flask
                </button>
              </div>
              {(unit === "g" || unit === "kg") && mm && (
                <p className="text-[10px] text-muted-foreground/50 mt-1.5">
                  ≈ {(unit === "g" ? amount / mm : amount * 1000 / mm).toFixed(4)} mol · stored as mol
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <GlassPanel className="w-80 h-full flex flex-col overflow-hidden border-l-0 rounded-l-none z-10 relative">
      <div className="p-6 border-b border-white/5 bg-black/20">
        <h2 className="text-xl font-display text-primary flex items-center gap-2 mb-4">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          Reagent Library
        </h2>

        {/* Search */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input type="text" placeholder="Search by name or formula…" value={search}
            onChange={(e) => { setSearch(e.target.value); setOnlineResult(null); setLookupError(null); }}
            className="w-full bg-black/40 border border-white/10 rounded-lg pl-9 pr-4 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all placeholder:text-muted-foreground/50" />
          {search && (
            <button onClick={() => { setSearch(""); setOnlineResult(null); setLookupError(null); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Category chips */}
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-2 px-2 scrollbar-hide">
          {categories.map(cat => (
            <button key={cat} onClick={() => setActiveCategory(cat)}
              className={cn(
                "px-3 py-1 text-xs rounded-full whitespace-nowrap transition-all border",
                activeCategory === cat
                  ? "bg-primary/20 border-primary/50 text-primary"
                  : "bg-transparent border-white/10 text-muted-foreground hover:bg-white/5"
              )}>
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        {!isLoading && (
          <p className="text-[10px] text-muted-foreground/40 mt-2">
            {filteredChemicals.length} compound{filteredChemicals.length !== 1 ? "s" : ""}
            {activeCategory !== "all" ? ` in "${activeCategory}"` : ""}
            {search ? ` matching "${search}"` : ""}
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {isLoading ? (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {filteredChemicals.map(chem => <ChemCard key={chem.id} chem={chem} />)}

            {/* Online lookup section */}
            {showLookupButton && (
              <div className="border border-sky-500/20 rounded-xl bg-sky-500/5 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-sky-400" />
                  <p className="text-xs font-medium text-sky-300">Not found locally</p>
                </div>
                <p className="text-[11px] text-muted-foreground/70 leading-relaxed">
                  Search PubChem online for "{search}" — will be added as a temporary reagent for this session.
                </p>
                <button onClick={handleLookup} disabled={lookupLoading}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-sky-500/15 border border-sky-500/30 text-sky-300 rounded-lg text-xs font-medium hover:bg-sky-500/25 transition-colors disabled:opacity-50">
                  {lookupLoading
                    ? <><Loader2 className="w-3 h-3 animate-spin" /> Searching PubChem…</>
                    : <><Globe className="w-3 h-3" /> Lookup Online</>}
                </button>
                {lookupError && (
                  <div className="flex items-start gap-2 text-[11px] text-destructive bg-destructive/10 border border-destructive/20 rounded-lg p-2">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" /> {lookupError}
                  </div>
                )}
              </div>
            )}

            {/* Online result card */}
            {onlineResult && (
              <div className="border border-sky-500/30 rounded-xl bg-sky-500/5 overflow-hidden">
                <div className="px-4 pt-3 pb-1 flex items-center gap-2">
                  <Globe className="w-3 h-3 text-sky-400" />
                  <span className="text-[10px] text-sky-400 font-mono uppercase tracking-wider">PubChem Result</span>
                </div>
                <ChemCard chem={onlineResult} badge="online" />
              </div>
            )}

            {filteredChemicals.length === 0 && !showLookupButton && !onlineResult && (
              <div className="flex items-center justify-center h-32 text-muted-foreground/40 text-sm italic">
                No compounds found
              </div>
            )}
          </>
        )}
      </div>
    </GlassPanel>
  );
}
