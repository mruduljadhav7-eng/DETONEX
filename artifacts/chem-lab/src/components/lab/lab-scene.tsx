import { motion, AnimatePresence } from "framer-motion";
import { useLab } from "@/hooks/use-lab-state";

export function LabScene({ isReacting }: { isReacting: boolean }) {
  const { selectedChemicals } = useLab();

  const getMixedColor = () => {
    if (selectedChemicals.length === 0) return "transparent";
    if (selectedChemicals.length === 1) return selectedChemicals[0].chemicalData.color;
    return selectedChemicals[selectedChemicals.length - 1].chemicalData.color;
  };

  const liquidColor = getMixedColor();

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
          backgroundImage: "linear-gradient(rgba(0,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,255,0.05) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
          maskImage: "radial-gradient(ellipse 70% 70% at 50% 50%, black, transparent)"
        }}
      />

      {/* Main Scene */}
      <div className="relative w-full h-full flex items-end justify-center">

        {/* SCIENTIST CHARACTER - 6ft tall proportional to lab bench */}
        {/* A standard lab bench is ~90cm / 3ft, so a 6ft person stands about 2x bench height */}
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1.2, delay: 0.3, ease: "easeOut" }}
          className="absolute z-10 pointer-events-none"
          style={{
            /* Position: standing to left of the central beaker, feet at floor level */
            left: "22%",
            bottom: "0%",
            /* Height: ~72% of the viewport height to simulate 6ft proportionally */
            height: "72%",
            width: "auto",
            aspectRatio: "1 / 2.8",
          }}
        >
          {/* Scientist silhouette / image */}
          <div
            className="w-full h-full bg-contain bg-bottom bg-no-repeat"
            style={{
              backgroundImage: `url(${import.meta.env.BASE_URL}images/scientist.png)`,
              filter: "brightness(0.9) contrast(1.1) drop-shadow(0 -10px 30px rgba(0,200,255,0.15))",
            }}
          />

          {/* Subtle ambient glow at feet */}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-24 h-4 bg-cyan-400/10 rounded-full blur-xl" />
        </motion.div>

        {/* Lab Bench surface */}
        <div className="absolute bottom-0 w-full h-40 bg-gradient-to-t from-[#060a12] via-[#0a1020]/80 to-transparent z-20 pointer-events-none" />

        {/* Bench top line with neon glow */}
        <div 
          className="absolute w-[80%] h-px z-20 pointer-events-none"
          style={{
            bottom: "27%",
            background: "linear-gradient(to right, transparent, rgba(0,220,255,0.3) 20%, rgba(0,220,255,0.5) 50%, rgba(0,220,255,0.3) 80%, transparent)",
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
              filter: `drop-shadow(0 0 25px ${liquidColor !== "transparent" ? liquidColor + "88" : "rgba(0,200,255,0.25)"})`,
            }}
          >
            {/* Liquid fill inside beaker */}
            <div className="absolute bottom-[8%] left-1/2 -translate-x-1/2 w-[55%] overflow-hidden rounded-b-[28px]"
              style={{ height: "42%" }}>
              <AnimatePresence>
                {selectedChemicals.length > 0 && (
                  <motion.div
                    key="liquid"
                    initial={{ height: "0%", opacity: 0 }}
                    animate={{
                      height: `${Math.min(95, selectedChemicals.length * 18 + 25)}%`,
                      opacity: 0.85,
                    }}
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
                      style={{ background: `linear-gradient(to right, transparent, white, transparent)` }}
                    />

                    {/* Bubble animation during reaction */}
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
                            animate={{
                              y: [0, -(80 + i * 10)],
                              opacity: [0.7, 0],
                            }}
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
            </div>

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
            {selectedChemicals.length > 0 && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                className="absolute top-2 left-full ml-4 pointer-events-none min-w-[120px]"
              >
                <div className="bg-black/60 backdrop-blur-md border border-cyan-500/20 rounded-lg p-3 text-xs font-mono space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    <span className="text-cyan-400 font-bold tracking-wider">ACTIVE</span>
                  </div>
                  <p className="text-slate-400">VOL: {selectedChemicals.reduce((s,c) => s + c.amount, 0).toFixed(0)}ml</p>
                  <p className="text-slate-400">CHEM: {selectedChemicals.length}</p>
                  {isReacting && <p className="text-yellow-400 animate-pulse">REACTING...</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Lab equipment decorations - stirrer, stand */}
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
