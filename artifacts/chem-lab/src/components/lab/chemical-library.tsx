import { useState, useMemo } from "react";
import { useGetChemicals } from "@workspace/api-client-react";
import { GlassPanel } from "@/components/ui/glass-panel";
import { Search, Info, Plus, Filter, AlertTriangle } from "lucide-react";
import { cn, getHazardColorClass, formatHazard } from "@/lib/utils";
import { useLab } from "@/hooks/use-lab-state";
import { motion, AnimatePresence } from "framer-motion";

export function ChemicalLibrary() {
  const { data: chemicals, isLoading } = useGetChemicals();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const { addChemical } = useLab();
  
  const [selectedChem, setSelectedChem] = useState<string | null>(null);
  const [amount, setAmount] = useState(10);

  const categories = useMemo(() => {
    if (!chemicals) return ["all"];
    const cats = new Set(chemicals.map(c => c.category));
    return ["all", ...Array.from(cats)].sort();
  }, [chemicals]);

  const filteredChemicals = useMemo(() => {
    if (!chemicals) return [];
    return chemicals.filter(c => {
      const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase()) || 
                            c.formula.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = activeCategory === "all" || c.category === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [chemicals, search, activeCategory]);

  return (
    <GlassPanel className="w-80 h-full flex flex-col overflow-hidden border-l-0 rounded-l-none z-10 relative">
      <div className="p-6 border-b border-white/5 bg-black/20">
        <h2 className="text-xl font-display text-primary flex items-center gap-2 mb-4">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          Reagent Library
        </h2>
        
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search database..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-black/40 border border-white/10 rounded-lg pl-9 pr-4 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all placeholder:text-muted-foreground/50"
          />
        </div>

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
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {isLoading ? (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          filteredChemicals.map(chem => (
            <div 
              key={chem.id}
              className={cn(
                "group relative border border-white/5 rounded-xl bg-black/20 overflow-hidden transition-all duration-300",
                selectedChem === chem.id ? "ring-1 ring-primary border-primary/30" : "hover:border-white/20 hover:bg-black/40"
              )}
            >
              <div 
                className="p-4 cursor-pointer"
                onClick={() => setSelectedChem(selectedChem === chem.id ? null : chem.id)}
              >
                <div className="flex justify-between items-start mb-1">
                  <div>
                    <h3 className="font-medium text-foreground">{chem.name}</h3>
                    <span className="font-mono text-xs text-primary/80">{chem.formula}</span>
                  </div>
                  <div 
                    className="w-3 h-3 rounded-full shadow-[0_0_10px_currentColor]" 
                    style={{ color: chem.color, backgroundColor: chem.color }} 
                  />
                </div>
                
                <div className="flex items-center gap-2 mt-3">
                  <span className={cn("text-[10px] px-2 py-0.5 rounded-sm border uppercase tracking-wider", getHazardColorClass(chem.hazardLevel))}>
                    {chem.hazardLevel}
                  </span>
                  <span className="text-[10px] text-muted-foreground uppercase">{chem.state}</span>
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
                      <input 
                        type="number" 
                        value={amount}
                        onChange={(e) => setAmount(Number(e.target.value))}
                        className="w-16 bg-black/50 border border-white/10 rounded-md px-2 py-1 text-sm focus:outline-none focus:border-primary/50"
                        min="1"
                      />
                      <span className="text-xs text-muted-foreground w-6">{chem.state === 'solid' ? 'g' : 'mL'}</span>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          addChemical(chem, amount, chem.state === 'solid' ? 'g' : 'mL');
                        }}
                        className="ml-auto flex items-center gap-1 bg-primary/20 hover:bg-primary/30 text-primary px-3 py-1.5 rounded-md text-xs font-medium transition-colors border border-primary/30"
                      >
                        <Plus className="w-3 h-3" />
                        Add to Flask
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))
        )}
      </div>
    </GlassPanel>
  );
}
