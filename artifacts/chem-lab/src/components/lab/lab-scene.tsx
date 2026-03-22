import { motion, AnimatePresence } from "framer-motion";
import { useLab } from "@/hooks/use-lab-state";

/** Blend two hex colours by a simple RGB average. */
function blendColor(a: string, b: string): string {
  const parse = (h: string) => {
    const c = h.replace("#", "");
    return [
      parseInt(c.slice(0, 2), 16),
      parseInt(c.slice(2, 4), 16),
      parseInt(c.slice(4, 6), 16),
    ];
  };
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const r = Math.round((ar + br) / 2).toString(16).padStart(2, "0");
  const g = Math.round((ag + bg) / 2).toString(16).padStart(2, "0");
  const bl = Math.round((ab + bb) / 2).toString(16).padStart(2, "0");
  return `#${r}${g}${bl}`;
}

export function LabScene({ isReacting }: { isReacting: boolean }) {
  const { selectedChemicals } = useLab();

  // ── Separate chemicals by physical state ──────────────────────────────────
  const solids = selectedChemicals.filter(c => c.chemicalData.state === "solid");
  const liquids = selectedChemicals.filter(c => c.chemicalData.state === "liquid");
  const gases = selectedChemicals.filter(c => c.chemicalData.state === "gas");
  const hasGas = gases.length > 0;
  const hasAnything = selectedChemicals.length > 0;

  /** Blend an array of hex colour strings into one representative colour. */
  const blendColors = (chems: typeof selectedChemicals) => {
    if (chems.length === 0) return "transparent";
    if (chems.length === 1) return chems[0].chemicalData.color;
    return chems.reduce((acc, c, i) => (i === 0 ? c.chemicalData.color : blendColor(acc, c.chemicalData.color)), "");
  };

  const liquidColor = liquids.length > 0 ? blendColors(liquids) : (solids.length > 0 ? blendColors(solids) : "#00d4ff");
  const solidColor = blendColors(solids);
  const gasColor = gases.length > 0 ? blendColors(gases) : "rgba(100,200,255,0.15)";

  // Liquid fill level based on count (max ~80%)
  const liquidFillPct = Math.min(80, liquids.length * 18 + (liquids.length > 0 ? 15 : 0));
  // Solid layer sits at the bottom
  const solidFillPct = Math.min(35, solids.length * 10 + (solids.length > 0 ? 8 : 0));

  const glowColor = hasAnything ? liquidColor : "rgba(0,200,255,0.25)";

  return (
    <div className="absolute inset-0 z-0 overflow-hidden bg-[#060a12] flex items-center justify-center">
      {/* Realistic Lab Background */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-55"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/lab-bg.png)` }}
      />

      {/* Dark overlay for depth */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/70 pointer-events-none" />

      {/* Side dark gradients */}
      <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-black/60 to-transparent pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-black/60 to-transparent pointer-events-none" />

      {/* Subtle grid for futuristic tech feel */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(0,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,255,0.05) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
          maskImage: "radial-gradient(ellipse 70% 70% at 50% 50%, black, transparent)",
        }}
      />

      {/* Main Scene */}
      <div className="relative w-full h-full flex items-end justify-center">

        {/* SCIENTIST CHARACTER */}
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1.2, delay: 0.3, ease: "easeOut" }}
          className="absolute z-10 pointer-events-none"
          style={{ left: "22%", bottom: "0%", height: "72%", width: "auto", aspectRatio: "1 / 2.8" }}
        >
          <div
            className="w-full h-full bg-contain bg-bottom bg-no-repeat"
            style={{
              backgroundImage: `url(${import.meta.env.BASE_URL}images/scientist.png)`,
              filter: "brightness(0.9) contrast(1.1) drop-shadow(0 -10px 30px rgba(0,200,255,0.15))",
            }}
          />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-24 h-4 bg-cyan-400/10 rounded-full blur-xl" />
        </motion.div>

        {/* Lab Bench surface */}
        <div className="absolute bottom-0 w-full h-40 bg-gradient-to-t from-[#060a12] via-[#0a1020]/80 to-transparent z-20 pointer-events-none" />

        {/* Bench top line with neon glow */}
        <div
          className="absolute w-[80%] h-px z-20 pointer-events-none"
          style={{
            bottom: "27%",
            background:
              "linear-gradient(to right, transparent, rgba(0,220,255,0.3) 20%, rgba(0,220,255,0.5) 50%, rgba(0,220,255,0.3) 80%, transparent)",
            boxShadow: "0 0 20px rgba(0,200,255,0.3), 0 0 60px rgba(0,200,255,0.1)",
          }}
        />

        {/* THE REACTION VESSEL - Central beaker on bench */}
        <div
          className="relative z-30"
          style={{ marginBottom: "27%", transform: "translateX(15%)" }}
        >
          {/* Beaker with realistic proportions */}
          <div
            className="relative"
            style={{
              width: "160px",
              height: "210px",
              backgroundImage: `url(${import.meta.env.BASE_URL}images/beaker.png)`,
              backgroundSize: "contain",
              backgroundPosition: "bottom",
              backgroundRepeat: "no-repeat",
              filter: `drop-shadow(0 0 25px ${glowColor})`,
            }}
          >
            {/* ── Gas layer — fills upper portion of flask ── */}
            <AnimatePresence>
              {hasGas && (
                <motion.div
                  key="gas-layer"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute top-[5%] left-[10%] right-[10%] bottom-[30%] rounded-t-xl overflow-hidden pointer-events-none"
                  style={{
                    background: `radial-gradient(ellipse at 50% 30%, ${gasColor}99, ${gasColor}22 70%, transparent)`,
                  }}
                >
                  {/* Floating gas particles */}
                  {[...Array(8)].map((_, i) => (
                    <motion.div
                      key={i}
                      className="absolute rounded-full"
                      style={{
                        width: `${3 + (i % 4)}px`,
                        height: `${3 + (i % 4)}px`,
                        left: `${10 + (i * 11) % 80}%`,
                        bottom: `${20 + (i * 8) % 60}%`,
                        background: gasColor,
                        opacity: 0.5,
                      }}
                      animate={{
                        y: [-4, 4, -4],
                        opacity: [0.3, 0.7, 0.3],
                      }}
                      transition={{
                        duration: 2 + (i % 3),
                        repeat: Infinity,
                        delay: i * 0.3,
                        ease: "easeInOut",
                      }}
                    />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* ── Liquid layer ── */}
            <div
              className="absolute bottom-[8%] left-1/2 -translate-x-1/2 w-[55%] overflow-hidden rounded-b-[28px]"
              style={{ height: "42%" }}
            >
              <AnimatePresence>
                {liquids.length > 0 && (
                  <motion.div
                    key="liquid-layer"
                    initial={{ height: "0%", opacity: 0 }}
                    animate={{ height: `${liquidFillPct}%`, opacity: 0.85 }}
                    exit={{ height: "0%", opacity: 0 }}
                    transition={{ duration: 1.2, ease: "easeInOut" }}
                    className="absolute bottom-0 w-full"
                    style={{
                      backgroundColor: liquidColor,
                      boxShadow: `inset 0 4px 15px rgba(0,0,0,0.4), inset 0 0 20px ${liquidColor}55`,
                    }}
                  >
                    {/* Liquid surface shimmer */}
                    <div
                      className="absolute top-0 left-0 right-0 h-1 opacity-60"
                      style={{ background: "linear-gradient(to right, transparent, white, transparent)" }}
                    />

                    {/* Bubbles during reaction */}
                    {isReacting && (
                      <div className="absolute inset-0 overflow-hidden">
                        {[...Array(12)].map((_, i) => (
                          <motion.div
                            key={i}
                            className="absolute rounded-full bg-white/50"
                            style={{
                              left: `${10 + (i * 7) % 80}%`,
                              width: `${3 + (i % 5)}px`,
                              height: `${3 + (i % 5)}px`,
                              bottom: "0%",
                            }}
                            animate={{ y: [0, -(80 + i * 10)], opacity: [0.7, 0] }}
                            transition={{
                              duration: 0.8 + (i % 4) * 0.3,
                              repeat: Infinity,
                              delay: (i * 0.2) % 1.5,
                              ease: "easeOut",
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ── Solid powder layer (sits at bottom) ── */}
              <AnimatePresence>
                {solids.length > 0 && (
                  <motion.div
                    key="solid-layer"
                    initial={{ height: "0%", opacity: 0 }}
                    animate={{ height: `${solidFillPct}%`, opacity: 0.9 }}
                    exit={{ height: "0%", opacity: 0 }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="absolute bottom-0 w-full rounded-b-[22px] overflow-hidden"
                    style={{ background: solidColor }}
                  >
                    {/* Grainy texture overlay for powder appearance */}
                    <div
                      className="absolute inset-0 opacity-30"
                      style={{
                        backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
                        backgroundSize: "80px 80px",
                      }}
                    />
                    {/* Highlight at the surface of the powder */}
                    <div
                      className="absolute top-0 left-0 right-0 h-1 opacity-40"
                      style={{ background: "linear-gradient(to right, transparent, rgba(255,255,255,0.4), transparent)" }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* ── Stopper / cap when gas is present ── */}
            <AnimatePresence>
              {hasGas && (
                <motion.div
                  key="stopper"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-4 rounded-t-md border border-white/20 z-10"
                  style={{
                    background: "linear-gradient(to bottom, #555 0%, #333 100%)",
                    boxShadow: `0 0 10px ${gasColor}88`,
                  }}
                  title="Flask is stoppered — gas present"
                />
              )}
            </AnimatePresence>

            {/* Glow aura during reaction */}
            {isReacting && (
              <motion.div
                className="absolute inset-0 rounded-full blur-3xl pointer-events-none"
                style={{ backgroundColor: liquidColor, margin: "-30px" }}
                animate={{ opacity: [0.2, 0.5, 0.2], scale: [0.95, 1.05, 0.95] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
              />
            )}
          </div>

          {/* Holographic data readout */}
          <AnimatePresence>
            {hasAnything && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                className="absolute top-2 left-full ml-4 pointer-events-none min-w-[140px]"
              >
                <div className="bg-black/60 backdrop-blur-md border border-cyan-500/20 rounded-lg p-3 text-xs font-mono space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    <span className="text-cyan-400 font-bold tracking-wider">ACTIVE</span>
                  </div>
                  {liquids.length > 0 && (
                    <p className="text-slate-400">LIQ: {liquids.length} chem.</p>
                  )}
                  {solids.length > 0 && (
                    <p className="text-slate-400">SOLID: {solids.length} chem.</p>
                  )}
                  {hasGas && (
                    <p className="text-green-400">GAS: {gases.length} · sealed ⬆</p>
                  )}
                  <p className="text-slate-400">TOTAL: {selectedChemicals.length}</p>
                  {isReacting && <p className="text-yellow-400 animate-pulse">REACTING...</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Lab equipment decorations — stirrer, stand */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="absolute z-25 pointer-events-none"
          style={{ right: "18%", bottom: "27%", transform: "translateY(-5px)" }}
        >
          <div className="w-8 h-20 bg-gradient-to-b from-slate-600 to-slate-800 rounded-t-sm border border-slate-500/30 shadow-inner" />
          <div className="w-12 h-2 bg-slate-700 rounded-sm -ml-2 border border-slate-500/30" />
        </motion.div>
      </div>
    </div>
  );
}
