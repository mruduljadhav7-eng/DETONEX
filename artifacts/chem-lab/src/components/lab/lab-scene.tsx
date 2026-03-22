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

// ── SVG Flask Component ───────────────────────────────────────────────────────
// Viewbox: 0 0 120 200
// Erlenmeyer flask geometry:
//   Neck: x 44–76, y 0–70  (width 32)
//   Body: trapezoid from y=70 to y=185 widening from 32 → 110  (x=5–115)
//   Bottom: ellipse at y=185 (slightly rounded)

const FLASK_PATH = "M 44,10 L 44,70 L 5,172 Q 5,185 60,185 Q 115,185 115,172 L 76,70 L 76,10 Z";
const FLASK_CLIP_ID = "flaskClip";
const STOPPER_TOP = 2;    // y top of stopper
const STOPPER_BOTTOM = 12; // y bottom of stopper (fits exactly at neck top)
const NECK_LEFT = 44;
const NECK_RIGHT = 76;
const NECK_TOP_Y = 12;    // where flask body starts (just below stopper base)
const BODY_START_Y = 70;  // where body widens
const FLASK_BOTTOM_Y = 185;
// At any y between BODY_START_Y and FLASK_BOTTOM_Y, the inner x range:
// left = lerp(44,5, t)   right = lerp(76,115, t)  where t=(y-70)/115
function flaskInnerX(y: number): { left: number; right: number } {
  const t = Math.max(0, Math.min(1, (y - BODY_START_Y) / (FLASK_BOTTOM_Y - BODY_START_Y)));
  return { left: 44 - 39 * t, right: 76 + 39 * t };
}

interface FlaskSVGProps {
  solids: { color: string }[];
  liquids: { color: string }[];
  gases: { color: string }[];
  isReacting: boolean;
  glowColor: string;
  solidColor: string;
  liquidColor: string;
  gasColor: string;
}

function FlaskSVG({ solids, liquids, gases, isReacting, glowColor, solidColor, liquidColor, gasColor }: FlaskSVGProps) {
  const hasGas = gases.length > 0;
  const hasLiquid = liquids.length > 0;
  const hasSolid = solids.length > 0;

  // Solid fill: 0–40% of body height from bottom
  const solidFillFraction = Math.min(0.35, solids.length * 0.1 + (hasSolid ? 0.08 : 0));
  // Liquid fill: solid top up to max 75% of body
  const liquidFillFraction = Math.min(0.75, liquids.length * 0.18 + (hasLiquid ? 0.15 : 0));

  // y coordinates within flask body (top = BODY_START_Y, bottom = FLASK_BOTTOM_Y)
  const bodyH = FLASK_BOTTOM_Y - BODY_START_Y; // 115
  const solidTopY = FLASK_BOTTOM_Y - solidFillFraction * bodyH;
  const liquidTopY = FLASK_BOTTOM_Y - liquidFillFraction * bodyH;

  // Gas headspace: from liquidTopY (or solidTopY if no liquid) up to just below neck
  const contentTopY = hasLiquid ? liquidTopY : (hasSolid ? solidTopY : FLASK_BOTTOM_Y);
  const gasTopY = BODY_START_Y + 5; // gas fills from body top

  return (
    <svg viewBox="0 0 120 200" width="170" height="283" style={{ filter: `drop-shadow(0 0 18px ${glowColor}88)` }}>
      <defs>
        {/* Clip to flask interior */}
        <clipPath id={FLASK_CLIP_ID}>
          <path d={FLASK_PATH} />
        </clipPath>

        {/* Solid powder noise filter */}
        <filter id="powderNoise" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="4" stitchTiles="stitch" result="noise" />
          <feColorMatrix type="saturate" values="0" in="noise" result="grayNoise" />
          <feBlend in="SourceGraphic" in2="grayNoise" mode="multiply" />
        </filter>

        {/* Liquid gradient */}
        <linearGradient id="liquidGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={liquidColor} stopOpacity="0.6" />
          <stop offset="50%" stopColor={liquidColor} stopOpacity="0.9" />
          <stop offset="100%" stopColor={liquidColor} stopOpacity="0.6" />
        </linearGradient>

        {/* Gas gradient (radial, soft) */}
        <radialGradient id="gasGrad" cx="50%" cy="60%" r="50%">
          <stop offset="0%" stopColor={gasColor} stopOpacity="0.5" />
          <stop offset="100%" stopColor={gasColor} stopOpacity="0.08" />
        </radialGradient>

        {/* Glass gloss */}
        <linearGradient id="glassGloss" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.15)" />
          <stop offset="35%" stopColor="rgba(255,255,255,0.04)" />
          <stop offset="65%" stopColor="rgba(255,255,255,0.01)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.08)" />
        </linearGradient>
      </defs>

      {/* ── Flask body outline (glass) ── */}
      <path d={FLASK_PATH}
        fill="rgba(8,20,40,0.55)"
        stroke="rgba(100,200,255,0.30)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* ── Contents (clipped to flask) ── */}
      <g clipPath={`url(#${FLASK_CLIP_ID})`}>

        {/* Gas layer — fills headspace above liquids/solids */}
        {hasGas && (
          <rect
            x="0" y={gasTopY}
            width="120" height={contentTopY - gasTopY}
            fill="url(#gasGrad)"
          />
        )}

        {/* Liquid layer */}
        {hasLiquid && (
          <>
            <rect
              x="0" y={liquidTopY}
              width="120" height={FLASK_BOTTOM_Y - liquidTopY}
              fill="url(#liquidGrad)"
            />
            {/* Liquid surface shimmer */}
            <line
              x1={flaskInnerX(liquidTopY).left} y1={liquidTopY}
              x2={flaskInnerX(liquidTopY).right} y2={liquidTopY}
              stroke="rgba(255,255,255,0.45)" strokeWidth="1.5"
            />
          </>
        )}

        {/* Solid powder layer */}
        {hasSolid && (
          <>
            <rect
              x="0" y={solidTopY}
              width="120" height={FLASK_BOTTOM_Y - solidTopY}
              fill={solidColor}
              opacity={0.88}
              filter="url(#powderNoise)"
            />
            {/* Powder surface highlight */}
            <line
              x1={flaskInnerX(solidTopY).left} y1={solidTopY}
              x2={flaskInnerX(solidTopY).right} y2={solidTopY}
              stroke="rgba(255,255,255,0.30)" strokeWidth="1.2"
            />
          </>
        )}

        {/* Bubbles during reaction */}
        {isReacting && hasLiquid && (
          <>
            {[...Array(10)].map((_, i) => (
              <motion.circle
                key={i}
                cx={15 + (i * 9) % 90}
                cy={FLASK_BOTTOM_Y - 5}
                r={1.5 + (i % 3)}
                fill="rgba(255,255,255,0.5)"
                animate={{ cy: [FLASK_BOTTOM_Y - 5, liquidTopY - 8], opacity: [0.7, 0] }}
                transition={{
                  duration: 0.7 + (i % 4) * 0.25,
                  repeat: Infinity,
                  delay: (i * 0.18) % 1.4,
                  ease: "easeOut",
                }}
              />
            ))}
          </>
        )}

        {/* Gas particles floating in headspace */}
        {hasGas && (
          <>
            {[...Array(7)].map((_, i) => {
              const cx = 20 + (i * 14) % 80;
              const cy = gasTopY + 10 + (i * 11) % (contentTopY - gasTopY - 20 || 10);
              return (
                <motion.circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={2 + (i % 3)}
                  fill={gasColor}
                  opacity={0.45}
                  animate={{ cy: [cy, cy - 8, cy], opacity: [0.3, 0.65, 0.3] }}
                  transition={{ duration: 2 + (i % 3) * 0.5, repeat: Infinity, delay: i * 0.28, ease: "easeInOut" }}
                />
              );
            })}
          </>
        )}

        {/* Glass gloss overlay inside flask */}
        <path d={FLASK_PATH} fill="url(#glassGloss)" />
      </g>

      {/* ── Flask glass outline on top ── */}
      <path d={FLASK_PATH}
        fill="none"
        stroke="rgba(150,220,255,0.25)"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {/* ── Stopper (only when gas present) — fits exactly on neck top ── */}
      {hasGas && (
        <g>
          {/* Stopper base flange — sits exactly at neck opening */}
          <rect x={NECK_LEFT - 4} y={STOPPER_BOTTOM - 3} width={NECK_RIGHT - NECK_LEFT + 8} height={4}
            rx="1"
            fill="rgba(80,80,80,0.95)"
            stroke="rgba(120,120,120,0.5)"
            strokeWidth="0.8"
          />
          {/* Stopper body */}
          <rect x={NECK_LEFT + 2} y={STOPPER_TOP} width={NECK_RIGHT - NECK_LEFT - 4} height={STOPPER_BOTTOM - STOPPER_TOP}
            rx="2"
            fill="linear-gradient(to bottom, #666 0%, #333 100%)"
            stroke="rgba(150,150,150,0.4)"
            strokeWidth="0.8"
          />
          <rect x={NECK_LEFT + 2} y={STOPPER_TOP} width={NECK_RIGHT - NECK_LEFT - 4} height={STOPPER_BOTTOM - STOPPER_TOP}
            rx="2"
            fill="url(#stopperGrad)"
          />
          <defs>
            <linearGradient id="stopperGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#777" />
              <stop offset="100%" stopColor="#2a2a2a" />
            </linearGradient>
          </defs>
        </g>
      )}

      {/* Neck glass lines for realism */}
      <line x1={NECK_LEFT} y1={NECK_TOP_Y} x2={NECK_LEFT} y2={BODY_START_Y}
        stroke="rgba(100,200,255,0.12)" strokeWidth="1" />
      <line x1={NECK_RIGHT} y1={NECK_TOP_Y} x2={NECK_RIGHT} y2={BODY_START_Y}
        stroke="rgba(100,200,255,0.12)" strokeWidth="1" />
    </svg>
  );
}

// ── Main LabScene ─────────────────────────────────────────────────────────────

export function LabScene({ isReacting }: { isReacting: boolean }) {
  const { selectedChemicals } = useLab();

  const solids = selectedChemicals.filter(c => c.chemicalData.state === "solid");
  const liquids = selectedChemicals.filter(c => c.chemicalData.state === "liquid");
  const gases = selectedChemicals.filter(c => c.chemicalData.state === "gas");
  const hasAnything = selectedChemicals.length > 0;

  const blendColors = (chems: typeof selectedChemicals) => {
    if (chems.length === 0) return "transparent";
    if (chems.length === 1) return chems[0].chemicalData.color;
    return chems.reduce((acc, c, i) => (i === 0 ? c.chemicalData.color : blendColor(acc, c.chemicalData.color)), "");
  };

  const liquidColor = liquids.length > 0 ? blendColors(liquids) : (solids.length > 0 ? blendColors(solids) : "#00d4ff");
  const solidColor = blendColors(solids);
  const gasColor = gases.length > 0 ? blendColors(gases) : "rgba(100,200,255,0.15)";
  const glowColor = hasAnything ? (liquids.length > 0 ? liquidColor : solidColor) : "rgba(0,200,255,0.25)";

  return (
    <div className="absolute inset-0 z-0 overflow-hidden bg-[#060a12] flex items-center justify-center">
      {/* Lab Background */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-55"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/lab-bg.png)` }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/70 pointer-events-none" />
      <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-black/60 to-transparent pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-black/60 to-transparent pointer-events-none" />

      {/* Subtle grid */}
      <div className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage: "linear-gradient(rgba(0,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,255,0.05) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
          maskImage: "radial-gradient(ellipse 70% 70% at 50% 50%, black, transparent)",
        }}
      />

      <div className="relative w-full h-full flex items-end justify-center">

        {/* Scientist character */}
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1.2, delay: 0.3, ease: "easeOut" }}
          className="absolute z-10 pointer-events-none"
          style={{ left: "22%", bottom: "0%", height: "72%", width: "auto", aspectRatio: "1 / 2.8" }}
        >
          <div className="w-full h-full bg-contain bg-bottom bg-no-repeat"
            style={{
              backgroundImage: `url(${import.meta.env.BASE_URL}images/scientist.png)`,
              filter: "brightness(0.9) contrast(1.1) drop-shadow(0 -10px 30px rgba(0,200,255,0.15))",
            }}
          />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-24 h-4 bg-cyan-400/10 rounded-full blur-xl" />
        </motion.div>

        {/* Lab Bench surface */}
        <div className="absolute bottom-0 w-full h-40 bg-gradient-to-t from-[#060a12] via-[#0a1020]/80 to-transparent z-20 pointer-events-none" />

        {/* Bench top glow line */}
        <div className="absolute w-[80%] h-px z-20 pointer-events-none"
          style={{
            bottom: "27%",
            background: "linear-gradient(to right, transparent, rgba(0,220,255,0.3) 20%, rgba(0,220,255,0.5) 50%, rgba(0,220,255,0.3) 80%, transparent)",
            boxShadow: "0 0 20px rgba(0,200,255,0.3), 0 0 60px rgba(0,200,255,0.1)",
          }}
        />

        {/* Main reaction vessel */}
        <div className="relative z-30" style={{ marginBottom: "26%", transform: "translateX(15%)" }}>

          {/* Reaction glow aura */}
          {isReacting && (
            <motion.div
              className="absolute inset-0 blur-3xl pointer-events-none rounded-full"
              style={{ backgroundColor: glowColor, margin: "-40px" }}
              animate={{ opacity: [0.2, 0.5, 0.2], scale: [0.95, 1.05, 0.95] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            />
          )}

          <FlaskSVG
            solids={solids.map(c => ({ color: c.chemicalData.color }))}
            liquids={liquids.map(c => ({ color: c.chemicalData.color }))}
            gases={gases.map(c => ({ color: c.chemicalData.color }))}
            isReacting={isReacting}
            glowColor={glowColor}
            solidColor={solidColor}
            liquidColor={liquidColor}
            gasColor={gasColor}
          />

          {/* Holographic data readout */}
          <AnimatePresence>
            {hasAnything && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                className="absolute top-8 left-full ml-4 pointer-events-none min-w-[140px]"
              >
                <div className="bg-black/60 backdrop-blur-md border border-cyan-500/20 rounded-lg p-3 text-xs font-mono space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    <span className="text-cyan-400 font-bold tracking-wider">ACTIVE</span>
                  </div>
                  {liquids.length > 0 && <p className="text-slate-400">LIQ: {liquids.length} chem.</p>}
                  {solids.length > 0 && <p className="text-slate-400">SOLID: {solids.length} chem.</p>}
                  {gases.length > 0 && <p className="text-green-400">GAS: {gases.length} · sealed ⬆</p>}
                  <p className="text-slate-400">TOTAL: {selectedChemicals.length}</p>
                  {isReacting && <p className="text-yellow-400 animate-pulse">REACTING...</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Lab equipment decoration (stirrer stand) */}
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
