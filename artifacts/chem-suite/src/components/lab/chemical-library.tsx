import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { useGetChemicals } from "@workspace/api-client-react";
import { GlassPanel } from "@/components/ui/glass-panel";
import { Search, Plus, Globe, Loader2, AlertCircle, X, PackagePlus, ChevronDown, ChevronRight, Trash2, AlertTriangle } from "lucide-react";
import { cn, getHazardColorClass } from "@/lib/utils";
import { useLab } from "@/hooks/use-lab-state";
import { motion, AnimatePresence } from "framer-motion";
import type { Chemical } from "@workspace/api-client-react";

type Unit = "mg" | "g" | "kg" | "µL" | "mL" | "L" | "µmol" | "mmol" | "mol";

const MASS_UNITS:   Unit[] = ["mg", "g", "kg"];
const VOLUME_UNITS: Unit[] = ["µL", "mL", "L"];
const MOLE_UNITS:   Unit[] = ["µmol", "mmol", "mol"];

function unitsForState(state: string): Unit[] {
  switch (state) {
    case "solid":   return ["mg", "g", "mmol", "mol"];
    case "liquid":  return ["mL", "µL", "L", "mmol", "mol"];
    case "gas":     return ["mol", "mmol", "mL"];
    default:        return ["mg", "g", "mL", "mmol", "mol"];
  }
}

function defaultUnit(state: string): Unit {
  switch (state) {
    case "solid":  return "mg";
    case "gas":    return "mmol";
    default:       return "mL";
  }
}

/** Convert a number from one unit to another. Returns null if conversion is impossible. */
function convertUnit(
  amount: number,
  from: Unit,
  to: Unit,
  mm?: number,        // g/mol
  density?: number    // g/mL
): number | null {
  if (from === to) return amount;

  // ── to grams ─────────────────────────────────────────────────────────────
  function toGrams(a: number, u: Unit): number | null {
    if (u === "mg")   return a / 1000;
    if (u === "g")    return a;
    if (u === "kg")   return a * 1000;
    if (u === "mol"   && mm) return a * mm;
    if (u === "mmol"  && mm) return (a / 1000) * mm;
    if (u === "µmol"  && mm) return (a / 1e6) * mm;
    if (u === "mL"    && density) return a * density;
    if (u === "L"     && density) return a * 1000 * density;
    if (u === "µL"    && density) return (a / 1000) * density;
    return null;
  }

  // ── from grams ────────────────────────────────────────────────────────────
  function fromGrams(g: number, u: Unit): number | null {
    if (u === "mg")   return g * 1000;
    if (u === "g")    return g;
    if (u === "kg")   return g / 1000;
    if (u === "mol"   && mm) return g / mm;
    if (u === "mmol"  && mm) return (g / mm) * 1000;
    if (u === "µmol"  && mm) return (g / mm) * 1e6;
    if (u === "mL"    && density) return g / density;
    if (u === "L"     && density) return g / density / 1000;
    if (u === "µL"    && density) return (g / density) * 1000;
    return null;
  }

  const g = toGrams(amount, from);
  if (g !== null) {
    const result = fromGrams(g, to);
    if (result !== null) return result;
  }

  return null; // cannot convert
}

/** Display decimal places per unit */
function decimalPlaces(u: Unit): number {
  if (u === "mg" || u === "µL" || u === "mmol" || u === "µmol") return 3;
  if (u === "g"  || u === "mL") return 2;
  return 4; // mol, L, kg — preserve precision
}

/** Convert amount to mol for storage (best-effort; returns original if impossible) */
function normalizeToMol(amount: number, unit: Unit, chem: Chemical): { amount: number; unit: Unit } {
  const mm      = (chem as any).molarMass as number | undefined;
  const density = (chem as any).density   as number | undefined;
  const mol = convertUnit(amount, unit, "mol", mm, density);
  if (mol !== null) return { amount: mol, unit: "mol" };
  // Fall back: try to at least convert to grams for storage
  const g = convertUnit(amount, unit, "g", mm, density);
  if (g !== null) return { amount: g, unit: "g" };
  return { amount, unit };
}

const PRESETS = [0.1, 1, 10, 100];

const API_BASE = `${import.meta.env.BASE_URL}api`;

// ── Search index ──────────────────────────────────────────────────────────────

/** Strip punctuation and spaces for fuzzy matching */
function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

interface IndexEntry {
  chem: Chemical;
  /** All lowercased tokens that can match this chemical */
  tokens: string[];
  /** Normalized (punct-stripped) tokens for fuzzy matching */
  normalized: string[];
}

function buildIndex(chemicals: Chemical[]): IndexEntry[] {
  return chemicals.map(chem => {
    const raw: string[] = [
      chem.name,
      chem.formula,
      (chem as any).iupacName,
      ...((chem as any).synonyms as string[] | undefined ?? []),
    ].filter(Boolean).map(s => s.toLowerCase());

    return {
      chem,
      tokens: raw,
      normalized: raw.map(normalize),
    };
  });
}

type SearchMode = "prefix" | "substring";

interface SearchResult {
  chem: Chemical;
  /** Which token caused the match, for display */
  matchedOn: string;
  /** Score: higher = better rank */
  score: number;
}

function searchIndex(index: IndexEntry[], rawQuery: string, mode: SearchMode): SearchResult[] {
  const q = rawQuery.toLowerCase().trim();
  if (!q) return [];
  const qNorm = normalize(q);

  const results: SearchResult[] = [];

  for (const entry of index) {
    let bestScore = -1;
    let bestToken = "";

    for (let i = 0; i < entry.tokens.length; i++) {
      const token = entry.tokens[i];
      const normToken = entry.normalized[i];

      let score = -1;

      // Exact match — top priority
      if (token === q || normToken === qNorm) {
        score = 100;
      }
      // Starts with query
      else if (token.startsWith(q) || normToken.startsWith(qNorm)) {
        score = 70 + (qNorm.length / Math.max(normToken.length, 1)) * 25;
      }
      // Substring / includes
      else if (mode === "substring" && (token.includes(q) || normToken.includes(qNorm))) {
        score = 30 + (qNorm.length / Math.max(normToken.length, 1)) * 20;
      }
      // Prefix mode: allow prefix on normalized only
      else if (mode === "prefix" && normToken.startsWith(qNorm)) {
        score = 60;
      }

      if (score > bestScore) {
        bestScore = score;
        bestToken = token;
      }
    }

    if (bestScore >= 0) {
      results.push({ chem: entry.chem, matchedOn: bestToken, score: bestScore });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}

// ── Component ──────────────────────────────────────────────────────────────────

export function ChemicalLibrary() {
  const { data: chemicals, isLoading } = useGetChemicals();
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const { addChemical } = useLab();

  const [selectedChem, setSelectedChem] = useState<string | null>(null);
  const [amount, setAmount] = useState(10);
  const [unit, setUnit] = useState<Unit>("g");

  // Autocomplete
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // Online lookup state
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [onlineResult, setOnlineResult] = useState<Chemical | null>(null);
  const [onlineCache, setOnlineCache] = useState<Record<string, Chemical>>({});

  // Custom / natural / biological materials
  const [customMaterials, setCustomMaterials] = useState<any[]>([]);
  const [customExpanded, setCustomExpanded] = useState(false);
  const [addCustomOpen, setAddCustomOpen] = useState(false);
  const [newMatName, setNewMatName] = useState("");
  const [newMatClass, setNewMatClass] = useState("undefined_extract");
  const [newMatSaving, setNewMatSaving] = useState(false);

  useEffect(() => {
    fetch("/api/custom-materials")
      .then(r => r.json())
      .then(d => Array.isArray(d) && setCustomMaterials(d))
      .catch(() => {});
  }, []);

  async function saveCustomMaterial() {
    if (!newMatName.trim()) return;
    setNewMatSaving(true);
    try {
      const res = await fetch("/api/custom-materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newMatName.trim(), material_class: newMatClass, review_required: true }),
      });
      const saved = await res.json();
      setCustomMaterials(prev => [...prev, saved]);
      setNewMatName("");
      setAddCustomOpen(false);
    } finally {
      setNewMatSaving(false);
    }
  }

  async function deleteCustomMaterial(id: string) {
    await fetch(`/api/custom-materials/${id}`, { method: "DELETE" });
    setCustomMaterials(prev => prev.filter(m => m.id !== id));
  }

  // Build search index
  const searchIndex_memo = useMemo(() => chemicals ? buildIndex(chemicals) : [], [chemicals]);

  const categories = useMemo(() => {
    if (!chemicals) return ["all"];
    const cats = Array.from(new Set(chemicals.map(c => c.category))).sort();
    return ["all", ...cats];
  }, [chemicals]);

  // Autocomplete suggestions (prefix, max 8, no category filter)
  const suggestions = useMemo(() => {
    if (!search.trim() || search.trim().length < 1) return [];
    return searchIndex(searchIndex_memo, search, "prefix").slice(0, 8);
  }, [searchIndex_memo, search]);

  // Main filtered list (substring, with category filter)
  const filteredChemicals = useMemo(() => {
    if (!chemicals) return [];
    if (!search.trim()) {
      return chemicals.filter(c => activeCategory === "all" || c.category === activeCategory);
    }
    const results = searchIndex(searchIndex_memo, search, "substring");
    return results
      .filter(r => activeCategory === "all" || r.chem.category === activeCategory)
      .map(r => r.chem);
  }, [chemicals, search, activeCategory, searchIndex_memo]);

  const OFFLINE_MODE = import.meta.env.VITE_OFFLINE_MODE === "true";
  const showLookupButton = !OFFLINE_MODE && search.trim().length >= 2 && filteredChemicals.length === 0 && !isLoading;

  const handleLookup = useCallback(async () => {
    const q = search.trim();
    if (!q) return;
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

  /** When switching unit: attempt smart conversion; fall back to 0 */
  function handleUnitChange(newUnit: Unit, chem: Chemical) {
    const mm      = (chem as any).molarMass as number | undefined;
    const density = (chem as any).density   as number | undefined;
    const converted = convertUnit(amount, unit, newUnit, mm, density);
    if (converted !== null && isFinite(converted) && converted > 0) {
      const dp = decimalPlaces(newUnit);
      setAmount(parseFloat(converted.toFixed(dp)));
    } else {
      setAmount(0);
    }
    setUnit(newUnit);
  }

  function handleAdd(e: React.MouseEvent, chem: Chemical) {
    e.stopPropagation();
    const normalized = normalizeToMol(amount, unit, chem);
    addChemical(chem, normalized.amount, normalized.unit as any);
    setOnlineResult(null);
  }

  function handleSuggestionSelect(chem: Chemical) {
    setSearch(chem.name);
    setShowSuggestions(false);
    setHighlightedIdx(-1);
    setOnlineResult(null);
    setLookupError(null);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!showSuggestions || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx(i => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx(i => Math.max(i - 1, -1));
    } else if (e.key === "Enter") {
      if (highlightedIdx >= 0 && suggestions[highlightedIdx]) {
        e.preventDefault();
        handleSuggestionSelect(suggestions[highlightedIdx].chem);
      }
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
    }
  }

  // Close suggestions when clicking outside
  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (
        inputRef.current && !inputRef.current.contains(e.target as Node) &&
        suggestionsRef.current && !suggestionsRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function ChemCard({ chem, badge }: { chem: Chemical; badge?: string }) {
    const isSelected = selectedChem === chem.id;
    const availableUnits = unitsForState(chem.state);
    const mm = (chem as any).molarMass as number | undefined;
    const iupac = (chem as any).iupacName as string | undefined;
    const syns = (chem as any).synonyms as string[] | undefined;

    return (
      <div className={cn(
        "group relative border border-border/40 rounded-xl bg-muted/20 overflow-hidden transition-all duration-300",
        isSelected ? "ring-1 ring-primary border-primary/30" : "hover:border-border/70 hover:bg-muted/40"
      )}>
        <div className="p-4 cursor-pointer"
          onClick={() => handleSelectChem(isSelected ? null : chem.id, isSelected ? undefined : chem)}>
          <div className="flex justify-between items-start mb-1">
            <div className="flex-1 min-w-0 pr-2">
              <div className="flex items-center gap-1.5 mb-0.5">
                <h3 className="font-medium text-foreground text-sm leading-tight">{chem.name}</h3>
                {badge && (
                  <span className="px-1 py-0.5 text-[10px] bg-sky-500/20 border border-sky-500/30 text-sky-300 rounded font-mono uppercase">{badge}</span>
                )}
              </div>
              <span className="font-mono text-xs text-primary/80">{chem.formula}</span>
              {iupac && iupac.toLowerCase() !== chem.name.toLowerCase() && (
                <p className="text-[11px] text-muted-foreground/40 mt-0.5 leading-tight truncate" title={iupac}>
                  {iupac}
                </p>
              )}
            </div>
            <div className="w-3 h-3 rounded-full shadow-[0_0_10px_currentColor] flex-shrink-0 mt-0.5"
              style={{ color: chem.color, backgroundColor: chem.color }} />
          </div>
          <div className="flex items-center gap-2 mt-3">
            <span className={cn("text-xs px-2 py-0.5 rounded-sm border uppercase tracking-wider", getHazardColorClass(chem.hazardLevel))}>
              {chem.hazardLevel}
            </span>
            {chem.category === "catalyst" ? (
              <span className="text-xs px-2 py-0.5 rounded-sm border uppercase tracking-wider text-amber-300/70 border-amber-500/30 bg-amber-500/8">
                catalyst
              </span>
            ) : (
              <span className="text-xs text-muted-foreground uppercase">{chem.state}</span>
            )}
            {mm && <span className="text-xs text-muted-foreground/50 font-mono ml-auto">{mm} g/mol</span>}
          </div>
          {/* Abbreviation chips */}
          {syns && syns.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {syns
                .filter(s => s.length <= 12 && s === s.toUpperCase() && /^[A-Z0-9-]+$/.test(s))
                .slice(0, 4)
                .map(s => (
                  <span key={s} className="px-1 py-0.5 text-[10px] bg-primary/5 border border-primary/15 text-primary/50 rounded font-mono">
                    {s}
                  </span>
                ))}
            </div>
          )}
        </div>

        <AnimatePresence>
          {isSelected && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="px-4 pb-4 overflow-hidden border-t border-border/30 bg-muted/20">
              <p className="text-xs text-muted-foreground mt-3 mb-3 leading-relaxed">{chem.description}</p>

              {/* ── Quantity row ─────────────────────────────────────────── */}
              <div className="flex items-center gap-1.5 mb-2">
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setAmount(isNaN(v) ? 0 : Math.max(0, Math.min(1000, v)));
                  }}
                  className="w-20 bg-input border border-border rounded-md px-2 py-1.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary/50 tabular-nums"
                  min="0.001" max="1000" step="0.001"
                />
                <select
                  value={unit}
                  onChange={(e) => handleUnitChange(e.target.value as Unit, chem)}
                  className="bg-input border border-border rounded-md px-1.5 py-1.5 text-xs text-foreground focus:outline-none focus:border-primary/50 cursor-pointer"
                >
                  {availableUnits.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
                <button
                  onClick={(e) => handleAdd(e, chem)}
                  className="ml-auto flex items-center gap-1 bg-primary/20 hover:bg-primary/30 text-primary px-3 py-1.5 rounded-md text-xs font-medium transition-colors border border-primary/30 whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" /> Add to Flask
                </button>
              </div>

              {/* ── Quick-preset buttons ──────────────────────────────────── */}
              <div className="flex gap-1 mb-2">
                {PRESETS.map(p => (
                  <button
                    key={p}
                    onClick={() => setAmount(p)}
                    className={cn(
                      "flex-1 text-[12px] rounded py-0.5 border transition-colors font-mono",
                      amount === p
                        ? "bg-primary/30 border-primary/50 text-primary"
                        : "bg-muted/30 border-border/50 text-muted-foreground hover:bg-muted/50"
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>

              {/* ── Conversion hint ───────────────────────────────────────── */}
              {(() => {
                const hints: string[] = [];
                const isMass   = MASS_UNITS.includes(unit);
                const isVol    = VOLUME_UNITS.includes(unit);
                const isMole   = MOLE_UNITS.includes(unit);

                if ((isMass || isMole) && mm) {
                  const molVal = convertUnit(amount, unit, "mol", mm, undefined);
                  if (molVal !== null && isFinite(molVal)) {
                    hints.push(`${molVal.toFixed(4)} mol`);
                    const mgVal = convertUnit(amount, unit, "mg", mm, undefined);
                    if (mgVal !== null && unit !== "mg" && unit !== "g")
                      hints.push(`${mgVal.toFixed(1)} mg`);
                  }
                }
                if (isVol && mm && (chem as any).density) {
                  const molVal = convertUnit(amount, unit, "mol", mm, (chem as any).density);
                  if (molVal !== null && isFinite(molVal))
                    hints.push(`${molVal.toFixed(4)} mol`);
                }
                if (!hints.length) return null;
                return (
                  <p className="text-xs text-muted-foreground/50 leading-tight">
                    ≈ {hints.join(" · ")}
                  </p>
                );
              })()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  const totalCount = chemicals?.length ?? 0;

  return (
    <GlassPanel className="w-80 h-full flex flex-col overflow-hidden border-l-0 rounded-l-none z-10 relative">
      <div className="p-6 border-b border-border/40 bg-muted/10">
        <h2 className="text-xl font-display text-primary flex items-center gap-2 mb-4">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          Reagent Library
        </h2>

        {/* Search with autocomplete */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground z-10 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Name, formula, or abbreviation…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setOnlineResult(null);
              setLookupError(null);
              setShowSuggestions(true);
              setHighlightedIdx(-1);
            }}
            onFocus={() => search && setShowSuggestions(true)}
            onKeyDown={handleKeyDown}
            className="w-full bg-input border border-border rounded-lg pl-9 pr-4 py-2 text-sm text-foreground focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all placeholder:text-muted-foreground/50"
          />
          {search && (
            <button
              onClick={() => { setSearch(""); setOnlineResult(null); setLookupError(null); setShowSuggestions(false); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground z-10"
            >
              <X className="w-3 h-3" />
            </button>
          )}

          {/* Autocomplete dropdown */}
          <AnimatePresence>
            {showSuggestions && suggestions.length > 0 && (
              <motion.div
                ref={suggestionsRef}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.1 }}
                className="absolute top-full left-0 right-0 z-50 mt-1 bg-popover border border-border rounded-lg shadow-2xl overflow-hidden"
              >
                {suggestions.map((r, i) => {
                  const syns = (r.chem as any).synonyms as string[] | undefined;
                  const shortAbbr = syns?.find(s => s.length <= 8 && /^[A-Z]/.test(s));
                  return (
                    <button
                      key={r.chem.id}
                      className={cn(
                        "w-full text-left px-3 py-2 flex items-center gap-2 transition-colors",
                        i === highlightedIdx
                          ? "bg-primary/15 text-foreground"
                          : "hover:bg-muted/40 text-muted-foreground"
                      )}
                      onMouseDown={(e) => { e.preventDefault(); handleSuggestionSelect(r.chem); }}
                      onMouseEnter={() => setHighlightedIdx(i)}
                    >
                      <div
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: r.chem.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-foreground truncate">{r.chem.name}</span>
                          {shortAbbr && (
                            <span className="text-[10px] font-mono text-primary/50 border border-primary/20 px-1 rounded">
                              {shortAbbr.toUpperCase()}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground/50 truncate font-mono">
                          {r.chem.formula} · {r.chem.state}
                        </p>
                      </div>
                      <span className="text-[10px] text-muted-foreground/30 capitalize flex-shrink-0">
                        {r.chem.category}
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Category chips */}
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-2 px-2 scrollbar-hide">
          {categories.map(cat => (
            <button key={cat} onClick={() => setActiveCategory(cat)}
              className={cn(
                "px-3 py-1 text-xs rounded-full whitespace-nowrap transition-all border",
                activeCategory === cat
                  ? "bg-primary/20 border-primary/50 text-primary"
                  : "bg-muted/20 border-border/50 text-muted-foreground hover:bg-muted/40"
              )}>
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        {!isLoading && (
          <p className="text-[12px] text-muted-foreground/40 mt-2">
            {filteredChemicals.length} of {totalCount} compound{totalCount !== 1 ? "s" : ""}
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
                <p className="text-[13px] text-muted-foreground/70 leading-relaxed">
                  Try abbreviations like "PVDF", "PES", "GO" — or search PubChem online for "{search}".
                </p>
                <button onClick={handleLookup} disabled={lookupLoading}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-sky-500/15 border border-sky-500/30 text-sky-300 rounded-lg text-xs font-medium hover:bg-sky-500/25 transition-colors disabled:opacity-50">
                  {lookupLoading
                    ? <><Loader2 className="w-3 h-3 animate-spin" /> Searching PubChem…</>
                    : <><Globe className="w-3 h-3" /> Lookup Online</>}
                </button>
                {lookupError && (
                  <div className="flex items-start gap-2 text-[13px] text-destructive bg-destructive/10 border border-destructive/20 rounded-lg p-2">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                    {lookupError}
                    <p className="text-[12px] text-muted-foreground/50 mt-1">
                      No matching chemical found. Try a different spelling or more complete name.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Online result card */}
            {onlineResult && (
              <div className="border border-sky-500/30 rounded-xl bg-sky-500/5 overflow-hidden">
                <div className="px-4 pt-3 pb-1 flex items-center gap-2">
                  <Globe className="w-3 h-3 text-sky-400" />
                  <span className="text-[12px] text-sky-400 font-mono uppercase tracking-wider">PubChem Result</span>
                </div>
                <ChemCard chem={onlineResult} badge="online" />
              </div>
            )}

            {filteredChemicals.length === 0 && !showLookupButton && !onlineResult && (
              <div className="flex items-center justify-center h-32 text-muted-foreground/40 text-sm italic">
                No compounds found
              </div>
            )}

            {/* ── Custom / Unresolved Materials section ── */}
            {!search && (
              <div className="border border-amber-500/25 rounded-xl bg-amber-500/5 overflow-hidden mt-2">
                {/* Header */}
                <button
                  onClick={() => setCustomExpanded(v => !v)}
                  className="w-full flex items-center gap-2 px-4 py-3 hover:bg-amber-500/8 transition-colors"
                >
                  {customExpanded
                    ? <ChevronDown className="w-3.5 h-3.5 text-amber-500" />
                    : <ChevronRight className="w-3.5 h-3.5 text-amber-500" />}
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex-1 text-left">
                    Custom / Unresolved Materials
                  </span>
                  <span className="text-[12px] font-mono text-amber-600/70 bg-amber-500/10 border border-amber-500/20 rounded px-1.5 py-0.5">
                    {customMaterials.length}
                  </span>
                </button>

                {customExpanded && (
                  <div className="px-4 pb-4 space-y-2">
                    <p className="text-[12px] text-muted-foreground/60 mb-2 leading-relaxed">
                      Natural substances, plant extracts, biomass, enzymes, or reagents that couldn't be resolved to a catalogue entry. Used as-is in SOP steps.
                    </p>

                    {/* Existing custom materials */}
                    {customMaterials.map(m => (
                      <div key={m.id} className="flex items-center gap-2 py-1.5 px-2 bg-amber-500/5 border border-amber-500/15 rounded-lg">
                        <PackagePlus className="w-3 h-3 text-amber-500/70 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium text-foreground truncate">{m.name}</div>
                          <div className="text-[11px] font-mono text-muted-foreground/50 uppercase tracking-wide">
                            {(m.materialClass ?? m.material_class ?? "unknown").replace(/_/g, " ")}
                            {(m.reviewRequired ?? m.review_required) ? " · review required" : ""}
                          </div>
                        </div>
                        <button
                          onClick={() => deleteCustomMaterial(m.id)}
                          className="text-muted-foreground/30 hover:text-destructive transition-colors p-0.5"
                          title="Remove"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}

                    {customMaterials.length === 0 && (
                      <div className="text-[12px] text-muted-foreground/40 italic text-center py-2">
                        No custom materials yet
                      </div>
                    )}

                    {/* Add custom material form */}
                    {addCustomOpen ? (
                      <div className="space-y-2 pt-2 border-t border-amber-500/15">
                        <input
                          type="text"
                          value={newMatName}
                          onChange={e => setNewMatName(e.target.value)}
                          onKeyDown={e => e.key === "Enter" && saveCustomMaterial()}
                          placeholder="Material name (e.g. Egg shell powder)"
                          className="w-full text-xs bg-background border border-border/60 rounded-md px-3 py-1.5 text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-amber-500/40"
                        />
                        <select
                          value={newMatClass}
                          onChange={e => setNewMatClass(e.target.value)}
                          className="w-full text-xs bg-background border border-border/60 rounded-md px-3 py-1.5 text-foreground focus:outline-none focus:ring-1 focus:ring-amber-500/40"
                        >
                          <option value="pure_chemical">Pure chemical</option>
                          <option value="natural_material">Natural material</option>
                          <option value="biological_material">Biological material</option>
                          <option value="mineral_feedstock">Mineral feedstock</option>
                          <option value="enzyme_or_biocatalyst">Enzyme / biocatalyst</option>
                          <option value="waste_derived">Waste-derived material</option>
                          <option value="mixture">Mixture</option>
                          <option value="undefined_extract">Undefined extract</option>
                        </select>
                        <div className="flex gap-2">
                          <button
                            onClick={saveCustomMaterial}
                            disabled={!newMatName.trim() || newMatSaving}
                            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400 rounded text-xs font-medium hover:bg-amber-500/25 transition-colors disabled:opacity-40"
                          >
                            {newMatSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                            Save
                          </button>
                          <button
                            onClick={() => { setAddCustomOpen(false); setNewMatName(""); }}
                            className="px-3 py-1.5 bg-muted/20 border border-border/50 rounded text-xs text-muted-foreground hover:bg-muted/40 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => setAddCustomOpen(true)}
                        className="w-full flex items-center justify-center gap-1.5 py-2 bg-amber-500/8 border border-amber-500/20 border-dashed text-amber-600 dark:text-amber-400 rounded-lg text-xs font-medium hover:bg-amber-500/15 transition-colors mt-1"
                      >
                        <Plus className="w-3 h-3" />
                        Add custom material
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </GlassPanel>
  );
}
