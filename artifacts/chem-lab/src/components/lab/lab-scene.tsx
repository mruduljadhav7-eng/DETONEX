import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useLab } from "@/hooks/use-lab-state";

/** Blend two hex colours by simple RGB average. */
function blendColor(a: string, b: string): string {
  const parse = (h: string) => {
    const c = h.replace("#", "");
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
  };
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const r = Math.round((ar + br) / 2).toString(16).padStart(2, "0");
  const g = Math.round((ag + bg) / 2).toString(16).padStart(2, "0");
  const bl = Math.round((ab + bb) / 2).toString(16).padStart(2, "0");
  return `#${r}${g}${bl}`;
}

// ── SVG Flask geometry constants ─────────────────────────────────────────────
// ViewBox: 0 0 120 200
// Erlenmeyer flask: neck x=[44,76] y=[10,70], body widens to x=[5,115] y=[70,185]
const FLASK_PATH = "M 44,10 L 44,70 L 5,172 Q 5,185 60,185 Q 115,185 115,172 L 76,70 L 76,10 Z";
const NECK_CX = 60;      // center x of neck
const NECK_LEFT = 44;
const NECK_RIGHT = 76;
const NECK_TOP_Y = 10;
const BODY_START_Y = 70;
const FLASK_BOTTOM_Y = 185;

function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

function flaskInnerX(y: number): { left: number; right: number } {
  const t = Math.max(0, Math.min(1, (y - BODY_START_Y) / (FLASK_BOTTOM_Y - BODY_START_Y)));
  return { left: lerp(NECK_LEFT, 5, t), right: lerp(NECK_RIGHT, 115, t) };
}

// ── Pour animation component ──────────────────────────────────────────────────
function PourStream({ color }: { color: string }) {
  // Stream: a narrow ribbon from above the neck (y=-40) down through neck (y=10→70) into body
  // Droplets splash inside the flask body
  const streamX = NECK_CX;
  const streamW = 7;

  return (
    <g>
      {/* Stream ribbon above flask (outside clipPath) — enters from above */}
      <motion.rect
        x={streamX - streamW / 2}
        y={-50}
        width={streamW}
        height={NECK_TOP_Y + 50}
        rx={streamW / 2}
        fill={color}
        opacity={0.85}
        initial={{ scaleY: 0, originY: 0 }}
        animate={{ scaleY: [0, 1, 1, 0.6, 0] }}
        transition={{ duration: 1.5, times: [0, 0.25, 0.65, 0.85, 1], ease: "easeInOut" }}
        style={{ transformOrigin: `${streamX}px -50px` }}
      />

      {/* Stream inside the neck */}
      <motion.rect
        x={streamX - streamW / 2}
        y={NECK_TOP_Y}
        width={streamW}
        height={BODY_START_Y - NECK_TOP_Y}
        fill={color}
        opacity={0.8}
        initial={{ scaleY: 0 }}
        animate={{ scaleY: [0, 1, 1, 0.8, 0] }}
        transition={{ duration: 1.5, times: [0.05, 0.3, 0.65, 0.85, 1], ease: "easeInOut" }}
        style={{ transformOrigin: `${streamX}px ${NECK_TOP_Y}px` }}
      />

      {/* Impact ripple at base of neck */}
      <motion.ellipse
        cx={NECK_CX}
        cy={BODY_START_Y + 6}
        rx={14}
        ry={3}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        initial={{ rx: 4, opacity: 0.8 }}
        animate={{ rx: [4, 22, 4], ry: [2, 5, 2], opacity: [0.8, 0, 0.8] }}
        transition={{ duration: 0.55, repeat: 4, ease: "easeOut" }}
      />

      {/* Droplets spraying out during impact */}
      {[...Array(6)].map((_, i) => {
        const angle = -70 + i * 28;
        const rad = (angle * Math.PI) / 180;
        const dx = Math.cos(rad) * (10 + (i % 3) * 5);
        const dy = Math.sin(rad) * (6 + (i % 2) * 4);
        return (
          <motion.circle
            key={i}
            cx={NECK_CX}
            cy={BODY_START_Y + 4}
            r={1.5 + (i % 2)}
            fill={color}
            opacity={0.7}
            initial={{ cx: NECK_CX, cy: BODY_START_Y + 4, opacity: 0.7 }}
            animate={{
              cx: NECK_CX + dx,
              cy: BODY_START_Y + 4 + dy,
              opacity: [0.7, 0],
            }}
            transition={{ duration: 0.45 + i * 0.06, delay: 0.25 + i * 0.04, ease: "easeOut" }}
          />
        );
      })}
    </g>
  );
}

// ── Flask SVG ─────────────────────────────────────────────────────────────────
interface FlaskSVGProps {
  solids: { color: string }[];
  liquids: { color: string }[];
  gases: { color: string }[];
  isReacting: boolean;
  glowColor: string;
  solidColor: string;
  liquidColor: string;
  gasColor: string;
  pouringColor: string | null;
}

function FlaskSVG({
  solids, liquids, gases, isReacting,
  glowColor, solidColor, liquidColor, gasColor, pouringColor,
}: FlaskSVGProps) {
  const hasGas = gases.length > 0;
  const hasLiquid = liquids.length > 0;
  const hasSolid = solids.length > 0;

  const solidFill = Math.min(0.35, solids.length * 0.1 + (hasSolid ? 0.08 : 0));
  const liquidFill = Math.min(0.75, liquids.length * 0.18 + (hasLiquid ? 0.15 : 0));
  const bodyH = FLASK_BOTTOM_Y - BODY_START_Y;
  const solidTopY = FLASK_BOTTOM_Y - solidFill * bodyH;
  const liquidTopY = FLASK_BOTTOM_Y - liquidFill * bodyH;
  const contentTopY = hasLiquid ? liquidTopY : hasSolid ? solidTopY : FLASK_BOTTOM_Y;
  const gasTopY = BODY_START_Y + 4;

  const clipId = "flaskBodyClip";
  const fullClipId = "flaskFullClip";

  return (
    <svg
      viewBox="0 -55 120 260"
      width="170"
      height="295"
      overflow="visible"
      style={{ filter: `drop-shadow(0 0 18px ${glowColor}88)` }}
    >
      <defs>
        {/* Clips to flask body only */}
        <clipPath id={clipId}>
          <path d={FLASK_PATH} />
        </clipPath>
        {/* Clips to entire viewbox including above-neck area */}
        <clipPath id={fullClipId}>
          <rect x="0" y="-60" width="120" height="270" />
        </clipPath>

        <filter id="powderNoise" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="4" stitchTiles="stitch" result="noise" />
          <feColorMatrix type="saturate" values="0" in="noise" result="gray" />
          <feBlend in="SourceGraphic" in2="gray" mode="multiply" />
        </filter>

        <linearGradient id="liquidGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={liquidColor} stopOpacity="0.6" />
          <stop offset="50%" stopColor={liquidColor} stopOpacity="0.92" />
          <stop offset="100%" stopColor={liquidColor} stopOpacity="0.6" />
        </linearGradient>

        <radialGradient id="gasGrad" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor={gasColor} stopOpacity="0.5" />
          <stop offset="100%" stopColor={gasColor} stopOpacity="0.06" />
        </radialGradient>

        <linearGradient id="glassGloss" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.14)" />
          <stop offset="35%" stopColor="rgba(255,255,255,0.04)" />
          <stop offset="65%" stopColor="rgba(255,255,255,0.01)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.07)" />
        </linearGradient>

        <linearGradient id="stopperGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#888" />
          <stop offset="100%" stopColor="#2a2a2a" />
        </linearGradient>
      </defs>

      {/* ── Stopper — rendered BEFORE flask body, sitting above neck ── */}
      {hasGas && (
        <g>
          {/* Stopper plug (fits inside neck top) */}
          <rect
            x={NECK_LEFT + 3} y={NECK_TOP_Y - 14}
            width={NECK_RIGHT - NECK_LEFT - 6} height={16}
            rx="2" fill="url(#stopperGrad)"
            stroke="rgba(160,160,160,0.3)" strokeWidth="0.7"
          />
          {/* Flange rim — sits flat on neck opening */}
          <rect
            x={NECK_LEFT - 5} y={NECK_TOP_Y - 3}
            width={NECK_RIGHT - NECK_LEFT + 10} height={5}
            rx="1.5" fill="#555"
            stroke="rgba(200,200,200,0.25)" strokeWidth="0.7"
          />
          {/* Glow on stopper when gas is sealed */}
          <rect
            x={NECK_LEFT - 5} y={NECK_TOP_Y - 14}
            width={NECK_RIGHT - NECK_LEFT + 10} height={16}
            rx="2" fill={gasColor} opacity={0.18}
          />
        </g>
      )}

      {/* ── Flask glass body fill ── */}
      <path d={FLASK_PATH} fill="rgba(8,18,38,0.55)" stroke="none" />

      {/* ── Contents clipped to flask interior ── */}
      <g clipPath={`url(#${clipId})`}>

        {/* Gas headspace */}
        {hasGas && (
          <rect x="0" y={gasTopY} width="120" height={contentTopY - gasTopY} fill="url(#gasGrad)" />
        )}

        {/* Liquid layer */}
        {hasLiquid && (
          <motion.rect
            x="0" y={liquidTopY} width="120" height={FLASK_BOTTOM_Y - liquidTopY}
            fill="url(#liquidGrad)"
            initial={{ y: FLASK_BOTTOM_Y, height: 0 }}
            animate={{ y: liquidTopY, height: FLASK_BOTTOM_Y - liquidTopY }}
            transition={{ duration: 1.1, ease: "easeInOut" }}
          />
        )}
        {hasLiquid && (
          <motion.line
            x1={flaskInnerX(liquidTopY).left} y1={liquidTopY}
            x2={flaskInnerX(liquidTopY).right} y2={liquidTopY}
            stroke="rgba(255,255,255,0.4)" strokeWidth="1.2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
          />
        )}

        {/* Solid powder layer */}
        {hasSolid && (
          <motion.rect
            x="0" y={solidTopY} width="120" height={FLASK_BOTTOM_Y - solidTopY}
            fill={solidColor} opacity={0.88}
            filter="url(#powderNoise)"
            initial={{ y: FLASK_BOTTOM_Y, height: 0 }}
            animate={{ y: solidTopY, height: FLASK_BOTTOM_Y - solidTopY }}
            transition={{ duration: 0.85, ease: "easeOut" }}
          />
        )}
        {hasSolid && (
          <motion.line
            x1={flaskInnerX(solidTopY).left} y1={solidTopY}
            x2={flaskInnerX(solidTopY).right} y2={solidTopY}
            stroke="rgba(255,255,255,0.28)" strokeWidth="1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
          />
        )}

        {/* Reaction bubbles */}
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

        {/* Gas floating particles */}
        {hasGas && (
          <>
            {[...Array(7)].map((_, i) => {
              const cx = 20 + (i * 14) % 80;
              const rangeH = Math.max(10, contentTopY - gasTopY - 20);
              const cy = gasTopY + 10 + (i * 11) % rangeH;
              return (
                <motion.circle
                  key={i} cx={cx} cy={cy} r={2 + (i % 3)}
                  fill={gasColor} opacity={0.4}
                  animate={{ cy: [cy, cy - 8, cy], opacity: [0.25, 0.6, 0.25] }}
                  transition={{ duration: 2 + (i % 3) * 0.5, repeat: Infinity, delay: i * 0.28, ease: "easeInOut" }}
                />
              );
            })}
          </>
        )}

        {/* Glass gloss overlay */}
        <path d={FLASK_PATH} fill="url(#glassGloss)" />
      </g>

      {/* ── Flask glass stroke outline (top layer) ── */}
      <path
        d={FLASK_PATH}
        fill="none"
        stroke="rgba(130,210,255,0.28)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />

      {/* ── Pour animation (sits above flask, outside clip) ── */}
      <AnimatePresence>
        {pouringColor && (
          <motion.g
            key={pouringColor + Date.now()}
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <PourStream color={pouringColor} />
          </motion.g>
        )}
      </AnimatePresence>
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

  const liquidColor = liquids.length > 0
    ? blendColors(liquids)
    : solids.length > 0 ? blendColors(solids) : "#00d4ff";
  const solidColor = blendColors(solids);
  const gasColor = gases.length > 0 ? blendColors(gases) : "rgba(100,200,255,0.15)";
  const glowColor = hasAnything
    ? (liquids.length > 0 ? liquidColor : solidColor)
    : "rgba(0,200,255,0.25)";

  // ── Pour animation trigger ────────────────────────────────────────────────
  const prevChemIds = useRef<Set<string>>(new Set());
  const [pouringColor, setPouringColor] = useState<string | null>(null);
  const pourTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const currentIds = new Set(selectedChemicals.map(c => c.chemicalId));
    // Find any new chemicals that weren't in the previous render
    const newChems = selectedChemicals.filter(c => !prevChemIds.current.has(c.chemicalId));
    prevChemIds.current = currentIds;

    if (newChems.length > 0) {
      const newest = newChems[newChems.length - 1];
      const color = newest.chemicalData.color ?? "#00d4ff";
      setPouringColor(color);

      if (pourTimerRef.current) clearTimeout(pourTimerRef.current);
      pourTimerRef.current = setTimeout(() => {
        setPouringColor(null);
        pourTimerRef.current = null;
      }, 1600);
    }
  }, [selectedChemicals]);

  return (
    <div className="absolute inset-0 z-0 overflow-hidden bg-[#060a12] flex items-center justify-center">
      {/* Lab background */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-55"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/lab-bg.png)` }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/70 pointer-events-none" />
      <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-black/60 to-transparent pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-black/60 to-transparent pointer-events-none" />

      {/* Subtle tech grid */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(0,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,255,0.05) 1px, transparent 1px)",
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
          <div
            className="w-full h-full bg-contain bg-bottom bg-no-repeat"
            style={{
              backgroundImage: `url(${import.meta.env.BASE_URL}images/scientist.png)`,
              filter: "brightness(0.9) contrast(1.1) drop-shadow(0 -10px 30px rgba(0,200,255,0.15))",
            }}
          />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-24 h-4 bg-cyan-400/10 rounded-full blur-xl" />
        </motion.div>

        {/* Lab bench surface — subtle gradient only, no hard line */}
        <div className="absolute bottom-0 w-full h-48 bg-gradient-to-t from-[#060a12] via-[#0a1020]/70 to-transparent z-20 pointer-events-none" />

        {/* Flask vessel */}
        <div className="relative z-30" style={{ marginBottom: "24%", transform: "translateX(15%)" }}>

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
            pouringColor={pouringColor}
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
                  {gases.length > 0 && <p className="text-green-400">GAS: {gases.length} · sealed</p>}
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
          style={{ right: "18%", bottom: "24%", transform: "translateY(-5px)" }}
        >
          <div className="w-8 h-20 bg-gradient-to-b from-slate-600 to-slate-800 rounded-t-sm border border-slate-500/30 shadow-inner" />
          <div className="w-12 h-2 bg-slate-700 rounded-sm -ml-2 border border-slate-500/30" />
        </motion.div>
      </div>
    </div>
  );
}
