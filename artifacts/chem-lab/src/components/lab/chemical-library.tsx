import { useState, useMemo } from "react";
import { useGetChemicals } from "@workspace/api-client-react";
import { GlassPanel } from "@/components/ui/glass-panel";
import { Search, Plus } from "lucide-react";
import { cn, getHazardColorClass } from "@/lib/utils";
import { useLab } from "@/hooks/use-lab-state";
import { motion, AnimatePresence } from "framer-motion";
import type { Chemical } from "@workspace/api-client-react";

/** All valid unit choices */
type Unit = "g" | "kg" | "mL" | "L" | "mol";

/** Units available per physical state */
function unitsForState(state: string): Unit[] {
  switch (state) {
    case "solid": return ["g", "kg", "mol"];
    case "liquid": return ["mL", "L", "mol"];
    case "gas": return ["mol"];
    default: return ["g", "mL", "mol"];
  }
}

/** Default unit for a state */
function defaultUnit(state: string): Unit {
  switch (state) {
    case "solid": return "g";
    case "gas": return "mol";
    default: return "mL";
  }
}

/**
 * Convert the entered amount to mol when possible, otherwise return
 * the original amount + unit unchanged.
 */
function normalizeToMol(
  amount: number,
  unit: Unit,
  chem: Chemical
): { amount: number; unit: Unit } {
  const mm = (chem as any).molarMass as number | undefined;
  if (unit === "g" && mm) return { amount: amount / mm, unit: "mol" };
  if (unit === "kg" && mm) return { amount: (amount * 1000) / mm, unit: "mol" };
  if (unit === "mol") return { amount, unit: "mol" };
  // Volume-based: only convert if density + molarMass are available
  const density = (chem as any).density as number | undefined; // g/mL
  if (unit === "mL" && density && mm) {
    return { amount: (amount * density) / mm, unit: "mol" };
  }
  if (unit === "L" && density && mm) {
    return { amount: (amount * 1000 * density) / mm, unit: "mol" };
  }
  // Cannot convert → keep as-is
  return { amount, unit };
}

export function ChemicalLibrary() {
  const { data: chemicals, isLoading } = useGetChemicals();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const { addChemical } = useLab();

  const [selectedChem, setSelectedChem] = useState<string | null>(null);
  const [amount, setAmount] = useState(10);
  const [unit, setUnit] = useState<Unit>("g");

  // "All" first, then the rest sorted alphabetically
  const categories = useMemo(() => {
    if (!chemicals) return ["all"];
    const cats = Array.from(new Set(chemicals.map(c => c.category))).sort();
    return ["all", ...cats];
  }, [chemicals]);

  // Combined name+formula search, combined with category filter
  const filteredChemicals = useMemo(() => {
    if (!chemicals) return [];
    const q = search.toLowerCase();
    return chemicals.filter(c => {
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.formula.toLowerCase().includes(q);
      const matchesCategory =
        activeCategory === "all" || c.category === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [chemicals, search, activeCategory]);

  /** When a card is expanded, reset amount/unit defaults to match the chemical's state */
  function handleSelectChem(chemId: string | null, chem?: Chemical) {
    setSelectedChem(chemId);
    if (chem) {
      setUnit(defaultUnit(chem.state));
      setAmount(10);
    }
  }

  function handleAdd(e: React.MouseEvent, chem: Chemical) {
    e.stopPropagation();
    const normalized = normalizeToMol(amount, unit, chem);
    // Add as mol if conversion was possible, otherwise use the chosen unit
    addChemical(chem, normalized.amount, normalized.unit as any);
  }

  return (
    <GlassPanel className="w-80 h-full flex flex-col overflow-hidden border-l-0 rounded-l-none z-10 relative">
      <div className="p-6 border-b border-white/5 bg-black/20">
        <h2 className="text-xl font-display text-primary flex items-center gap-2 mb-4">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          Reagent Library
        </h2>

        {/* Search — filters by name AND formula */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by name or formula…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-black/40 border border-white/10 rounded-lg pl-9 pr-4 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all placeholder:text-muted-foreground/50"
          />
        </div>

        {/* Category chips: "All" first, then alphabetical */}
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-2 px-2 scrollbar-hide">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={cn(
                "px-3 py-1 text-xs rounded-full whitespace-nowrap transition-all border",
                activeCategory === cat
                  ? "bg-primary/20 border-primary/50 text-primary"
                  : "bg-transparent border-white/10 text-muted-foreground hover:bg-white/5"
              )}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        {/* Result count */}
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
        ) : filteredChemicals.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground/40 text-sm italic">
            No compounds found
          </div>
        ) : (
          filteredChemicals.map(chem => {
            const availableUnits = unitsForState(chem.state);

            return (
              <div
                key={chem.id}
                className={cn(
                  "group relative border border-white/5 rounded-xl bg-black/20 overflow-hidden transition-all duration-300",
                  selectedChem === chem.id
                    ? "ring-1 ring-primary border-primary/30"
                    : "hover:border-white/20 hover:bg-black/40"
                )}
              >
                <div
                  className="p-4 cursor-pointer"
                  onClick={() =>
                    handleSelectChem(
                      selectedChem === chem.id ? null : chem.id,
                      selectedChem === chem.id ? undefined : chem
                    )
                  }
                >
                  <div className="flex justify-between items-start mb-1">
                    <div className="flex-1 min-w-0 pr-2">
                      <h3 className="font-medium text-foreground text-sm leading-tight">{chem.name}</h3>
                      <span className="font-mono text-xs text-primary/80">{chem.formula}</span>
                    </div>
                    <div
                      className="w-3 h-3 rounded-full shadow-[0_0_10px_currentColor] flex-shrink-0 mt-0.5"
                      style={{ color: chem.color, backgroundColor: chem.color }}
                    />
                  </div>

                  <div className="flex items-center gap-2 mt-3">
                    <span className={cn(
                      "text-[10px] px-2 py-0.5 rounded-sm border uppercase tracking-wider",
                      getHazardColorClass(chem.hazardLevel)
                    )}>
                      {chem.hazardLevel}
                    </span>
                    <span className="text-[10px] text-muted-foreground uppercase">{chem.state}</span>
                    {(chem as any).molarMass && (
                      <span className="text-[10px] text-muted-foreground/50 font-mono ml-auto">
                        {(chem as any).molarMass} g/mol
                      </span>
                    )}
                  </div>
                </div>

                <AnimatePresence>
                  {selectedChem === chem.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="px-4 pb-4 overflow-hidden border-t border-white/5 bg-black/40"
                    >
                      <p className="text-xs text-muted-foreground mt-3 mb-4 leading-relaxed">
                        {chem.description}
                      </p>

                      <div className="flex items-center gap-2">
                        {/* Amount input */}
                        <input
                          type="number"
                          value={amount}
                          onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                          className="w-16 bg-black/50 border border-white/10 rounded-md px-2 py-1 text-sm focus:outline-none focus:border-primary/50"
                          min="0"
                          step="any"
                        />

                        {/* Unit dropdown */}
                        <select
                          value={unit}
                          onChange={(e) => setUnit(e.target.value as Unit)}
                          className="bg-black/50 border border-white/10 rounded-md px-1.5 py-1 text-xs text-muted-foreground focus:outline-none focus:border-primary/50 cursor-pointer"
                        >
                          {availableUnits.map(u => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>

                        <button
                          onClick={(e) => handleAdd(e, chem)}
                          className="ml-auto flex items-center gap-1 bg-primary/20 hover:bg-primary/30 text-primary px-3 py-1.5 rounded-md text-xs font-medium transition-colors border border-primary/30"
                        >
                          <Plus className="w-3 h-3" />
                          Add to Flask
                        </button>
                      </div>

                      {/* Hint when mol conversion is possible */}
                      {(unit === "g" || unit === "kg") && (chem as any).molarMass && (
                        <p className="text-[10px] text-muted-foreground/50 mt-1.5">
                          ≈ {(
                            unit === "g"
                              ? amount / (chem as any).molarMass
                              : (amount * 1000) / (chem as any).molarMass
                          ).toFixed(4)} mol · will be stored as mol
                        </p>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        )}
      </div>
    </GlassPanel>
  );
}
