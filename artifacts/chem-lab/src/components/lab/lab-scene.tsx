import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useLab } from "@/hooks/use-lab-state";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

/** Blend two hex colours by simple RGB average. */
function blendColor(a: string, b: string): string {
  const parse = (h: string) => {
    const c = h.replace("#", "");
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
  };
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  return `#${Math.round((ar + br) / 2).toString(16).padStart(2, "0")}${Math.round((ag + bg) / 2).toString(16).padStart(2, "0")}${Math.round((ab + bb) / 2).toString(16).padStart(2, "0")}`;
}

// ── Flask geometry ────────────────────────────────────────────────────────────
// ViewBox: 0 0 120 200
// Neck: x [44,76], y [10,70]   Body: widens to x [5,115] by y=185
const FLASK_PATH = "M 44,10 L 44,70 L 5,172 Q 5,185 60,185 Q 115,185 115,172 L 76,70 L 76,10 Z";
const NECK_CX   = 60;
const NECK_LEFT = 44;
const NECK_RIGHT = 76;
const NECK_TOP_Y = 10;
const BODY_START_Y = 70;
const FLASK_BOTTOM_Y = 185;

// ── Pour stream animation ─────────────────────────────────────────────────────
function PourStream({ color }: { color: string }) {
  const SW = 6; // stream width
  return (
    <g>
      {/* Stream from above, into neck */}
      <motion.rect
        x={NECK_CX - SW / 2} y={-50} width={SW} height={NECK_TOP_Y + 50} rx={SW / 2}
        fill={color} opacity={0.9}
        initial={{ scaleY: 0 }} animate={{ scaleY: [0, 1, 1, 0.5, 0] }}
        transition={{ duration: 1.5, times: [0, 0.2, 0.65, 0.85, 1] }}
        style={{ transformOrigin: `${NECK_CX}px -50px` }}
      />
      {/* Stream through neck */}
      <motion.rect
        x={NECK_CX - SW / 2} y={NECK_TOP_Y} width={SW} height={BODY_START_Y - NECK_TOP_Y} rx={SW / 2}
        fill={color} opacity={0.85}
        initial={{ scaleY: 0 }} animate={{ scaleY: [0, 1, 1, 0.7, 0] }}
        transition={{ duration: 1.5, times: [0.04, 0.28, 0.65, 0.85, 1] }}
        style={{ transformOrigin: `${NECK_CX}px ${NECK_TOP_Y}px` }}
      />
      {/* Ripple at impact */}
      <motion.ellipse
        cx={NECK_CX} cy={BODY_START_Y + 6} rx={4} ry={2}
        fill="none" stroke={color} strokeWidth={1.5}
        animate={{ rx: [4, 22, 4], ry: [2, 5, 2], opacity: [0.8, 0, 0.8] }}
        transition={{ duration: 0.5, repeat: 4 }}
      />
      {/* Splash droplets */}
      {[...Array(6)].map((_, i) => {
        const a = (-70 + i * 28) * (Math.PI / 180);
        return (
          <motion.circle key={i} cx={NECK_CX} cy={BODY_START_Y + 4} r={1.5 + (i % 2)} fill={color}
            animate={{ cx: NECK_CX + Math.cos(a) * (10 + (i % 3) * 5), cy: BODY_START_Y + 4 + Math.sin(a) * (5 + (i % 2) * 4), opacity: [0.8, 0] }}
            transition={{ duration: 0.4 + i * 0.06, delay: 0.22 + i * 0.04 }}
          />
        );
      })}
    </g>
  );
}

// ── Animated fill bar (liquid or solid) using CSS scaleY from bottom ──────────
// This avoids Framer Motion / SVG attribute animation conflicts entirely.
// We draw a full-height rect in a <foreignObject> (CSS div) instead.
// Actually, simpler: just use a plain rect with state-driven height via React state.

interface FillBarProps {
  y: number;       // top of fill (in SVG units, 0-200)
  height: number;  // height of fill
  fill: string;
  opacity?: number;
  children?: React.ReactNode;
}
function FillBar({ y, height, fill, opacity = 1, children }: FillBarProps) {
  const [curH, setCurH] = useState(0);
  const [curY, setCurY] = useState(y + height);
  useEffect(() => {
    // animate curH from 0 → height and curY from bottom → y
    const start = performance.now();
    const dur = 1100;
    let raf: number;
    function tick(now: number) {
      const t = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - t, 3); // easeOutCubic
      setCurH(height * ease);
      setCurY(y + height * (1 - ease));
      if (t < 1) raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [y, height]);

  return (
    <rect x="0" y={curY} width="120" height={curH} fill={fill} opacity={opacity}>
      {children}
    </rect>
  );
}

// ── Flask SVG ─────────────────────────────────────────────────────────────────
interface FlaskSVGProps {
  solidCount: number;
  liquidCount: number;
  gasCount: number;
  isReacting: boolean;
  solidColor: string;
  liquidColor: string;
  gasColor: string;
  glowColor: string;
  pouringColor: string | null;
}

function FlaskSVG({
  solidCount, liquidCount, gasCount,
  isReacting, solidColor, liquidColor, gasColor, glowColor, pouringColor,
}: FlaskSVGProps) {
  const hasSolid  = solidCount > 0;
  const hasLiquid = liquidCount > 0;
  const hasGas    = gasCount > 0;

  const bodyH = FLASK_BOTTOM_Y - BODY_START_Y; // 115

  // Heights as fractions of bodyH
  const solidFrac  = Math.min(0.38, solidCount  * 0.10 + (hasSolid  ? 0.10 : 0));
  const liquidFrac = Math.min(0.78, liquidCount * 0.18 + (hasLiquid ? 0.16 : 0));

  const solidH  = solidFrac  * bodyH;
  const liquidH = liquidFrac * bodyH;

  const solidTopY  = FLASK_BOTTOM_Y - solidH;
  const liquidTopY = FLASK_BOTTOM_Y - liquidH;

  // Gas fills from just below body start down to top of liquid/solid
  const contentTopY = hasLiquid ? liquidTopY : hasSolid ? solidTopY : FLASK_BOTTOM_Y;
  const gasTopY = BODY_START_Y + 2;
  const gasH    = Math.max(0, contentTopY - gasTopY);

  return (
    <svg viewBox="0 -55 120 260" width="180" height="310" overflow="visible"
      style={{ filter: `drop-shadow(0 0 22px ${glowColor}99)` }}
    >
      <defs>
        <clipPath id="fc">
          <path d={FLASK_PATH} />
        </clipPath>

        {/* Powder dot pattern — tiny dots to look like granules */}
        <pattern id="powder" x="0" y="0" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill={solidColor} />
          <circle cx="1.5" cy="1.5" r="0.9" fill="rgba(0,0,0,0.22)" />
          <circle cx="4.5" cy="4"   r="0.7" fill="rgba(255,255,255,0.12)" />
          <circle cx="3"   cy="1"   r="0.5" fill="rgba(0,0,0,0.15)" />
          <circle cx="1"   cy="4.5" r="0.6" fill="rgba(255,255,255,0.10)" />
          <circle cx="5"   cy="2.5" r="0.8" fill="rgba(0,0,0,0.18)" />
        </pattern>

        {/* Liquid shimmer gradient — left-right shading for depth */}
        <linearGradient id="liqShade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%"   stopColor="rgba(0,0,0,0.25)" />
          <stop offset="40%"  stopColor="rgba(0,0,0,0)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.20)" />
        </linearGradient>

        {/* Gas radial glow */}
        <radialGradient id="gasGrad" cx="50%" cy="55%" r="50%">
          <stop offset="0%"   stopColor={gasColor} stopOpacity="0.55" />
          <stop offset="100%" stopColor={gasColor} stopOpacity="0.05" />
        </radialGradient>

        {/* Glass gloss (left-edge highlight) */}
        <linearGradient id="gloss" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%"   stopColor="rgba(255,255,255,0.18)" />
          <stop offset="30%"  stopColor="rgba(255,255,255,0.05)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.06)" />
        </linearGradient>

        <linearGradient id="stopperGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="#999" />
          <stop offset="100%" stopColor="#2a2a2a" />
        </linearGradient>
      </defs>

      {/* ── Stopper (when gas present) ── */}
      {hasGas && (
        <g>
          <rect x={NECK_LEFT + 3} y={NECK_TOP_Y - 14} width={NECK_RIGHT - NECK_LEFT - 6} height={16}
            rx="2" fill="url(#stopperGrad)" stroke="rgba(170,170,170,0.35)" strokeWidth="0.7" />
          <rect x={NECK_LEFT - 5} y={NECK_TOP_Y - 3} width={NECK_RIGHT - NECK_LEFT + 10} height={5}
            rx="2" fill="#666" stroke="rgba(220,220,220,0.2)" strokeWidth="0.7" />
          <rect x={NECK_LEFT - 5} y={NECK_TOP_Y - 14} width={NECK_RIGHT - NECK_LEFT + 10} height={16}
            rx="2" fill={gasColor} opacity={0.15} />
        </g>
      )}

      {/* ── Dark glass body (semi-transparent) ── */}
      <path d={FLASK_PATH} fill="rgba(6,14,30,0.60)" />

      {/* ── Contents (clipped inside flask) ── */}
      <g clipPath="url(#fc)">

        {/* Gas headspace */}
        {hasGas && gasH > 0 && (
          <rect x="0" y={gasTopY} width="120" height={gasH} fill="url(#gasGrad)" />
        )}

        {/* Liquid — fully opaque with side-shading for depth */}
        {hasLiquid && (
          <FillBar y={liquidTopY} height={liquidH} fill={liquidColor}>
          </FillBar>
        )}
        {/* Liquid side shading (depth effect) */}
        {hasLiquid && (
          <rect x="0" y={liquidTopY} width="120" height={liquidH} fill="url(#liqShade)" />
        )}
        {/* Liquid surface shimmer */}
        {hasLiquid && (
          <rect x="5" y={liquidTopY} width="110" height="1.5" fill="rgba(255,255,255,0.45)" rx="0.5" />
        )}

        {/* Solid powder — uses dot pattern, then lighter top edge */}
        {hasSolid && (
          <FillBar y={solidTopY} height={solidH} fill={`url(#powder)`}>
          </FillBar>
        )}
        {/* Powder surface highlight */}
        {hasSolid && (
          <rect x="5" y={solidTopY} width="110" height="1.5" fill="rgba(255,255,255,0.30)" rx="0.5" />
        )}

        {/* Reaction bubbles */}
        {isReacting && hasLiquid && [...Array(10)].map((_, i) => (
          <motion.circle key={i}
            cx={15 + (i * 9) % 90} cy={FLASK_BOTTOM_Y - 5} r={1.5 + (i % 3)}
            fill="rgba(255,255,255,0.55)"
            animate={{ cy: [FLASK_BOTTOM_Y - 5, liquidTopY - 8], opacity: [0.7, 0] }}
            transition={{ duration: 0.7 + (i % 4) * 0.25, repeat: Infinity, delay: (i * 0.18) % 1.4 }}
          />
        ))}

        {/* Gas floating particles */}
        {hasGas && [...Array(7)].map((_, i) => {
          const cx = 22 + (i * 14) % 76;
          const cy = gasTopY + 8 + (i * 11) % Math.max(8, gasH - 18);
          return (
            <motion.circle key={i} cx={cx} cy={cy} r={2 + (i % 3)} fill={gasColor}
              animate={{ cy: [cy, cy - 9, cy], opacity: [0.28, 0.65, 0.28] }}
              transition={{ duration: 2 + (i % 3) * 0.5, repeat: Infinity, delay: i * 0.3 }}
            />
          );
        })}

        {/* Glass gloss overlay */}
        <path d={FLASK_PATH} fill="url(#gloss)" />
      </g>

      {/* ── Glass outline (top layer for crisp edges) ── */}
      <path d={FLASK_PATH} fill="none" stroke="rgba(140,220,255,0.30)" strokeWidth="1.5" strokeLinejoin="round" />

      {/* ── Pour animation ── */}
      <AnimatePresence>
        {pouringColor && (
          <motion.g key={"pour-" + pouringColor} initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <PourStream color={pouringColor} />
          </motion.g>
        )}
      </AnimatePresence>
    </svg>
  );
}

// ── Light-theme scientific SVG background ─────────────────────────────────────
function LightSceneBg() {
  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none"
      viewBox="0 0 1000 600"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Base blue gradient — deeper at corners, mid-blue centre */}
        <linearGradient id="lsBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%"   stopColor="#0a3a5c" />
          <stop offset="40%"  stopColor="#155f96" />
          <stop offset="65%"  stopColor="#1a72b0" />
          <stop offset="100%" stopColor="#09304f" />
        </linearGradient>

        {/* Gentle glow centred behind the flask (lower-centre) */}
        <radialGradient id="lsCentreGlow" cx="500" cy="400" r="270" gradientUnits="userSpaceOnUse">
          <stop offset="0%"   stopColor="#5cc8f0" stopOpacity="0.38" />
          <stop offset="55%"  stopColor="#5cc8f0" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#5cc8f0" stopOpacity="0"    />
        </radialGradient>

        {/* Edge vignette — darkens corners without touching centre */}
        <radialGradient id="lsEdgeDark" cx="500" cy="300" r="580" gradientUnits="userSpaceOnUse">
          <stop offset="30%"  stopColor="#061c30" stopOpacity="0"    />
          <stop offset="100%" stopColor="#061c30" stopOpacity="0.62" />
        </radialGradient>

        {/* Hex pattern tile */}
        <pattern id="lsHex" x="0" y="0" width="60" height="69.28" patternUnits="userSpaceOnUse">
          <polygon
            points="30,1 59,17.5 59,50.78 30,67.28 1,50.78 1,17.5"
            fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="0.9"
          />
        </pattern>

        {/* Mask: hex visible at edges, invisible at centre (protects flask area) */}
        <radialGradient id="lsHexFade" cx="500" cy="300" r="450" gradientUnits="userSpaceOnUse">
          <stop offset="0%"   stopColor="black" stopOpacity="1"   />
          <stop offset="30%"  stopColor="black" stopOpacity="0.8" />
          <stop offset="65%"  stopColor="white" stopOpacity="0.6" />
          <stop offset="100%" stopColor="white" stopOpacity="1"   />
        </radialGradient>
        <mask id="lsHexMask">
          <rect x="0" y="0" width="1000" height="600" fill="url(#lsHexFade)" />
        </mask>
      </defs>

      {/* 1 — base gradient */}
      <rect x="0" y="0" width="1000" height="600" fill="url(#lsBgGrad)" />

      {/* 2 — hexagonal chemistry grid (fades away from edges) */}
      <rect x="0" y="0" width="1000" height="600" fill="url(#lsHex)" mask="url(#lsHexMask)" />

      {/* 3 — soft central glow for flask focal area */}
      <ellipse cx="500" cy="400" rx="270" ry="200" fill="url(#lsCentreGlow)" />

      {/* 4 — corner/edge vignette */}
      <rect x="0" y="0" width="1000" height="600" fill="url(#lsEdgeDark)" />

      {/* 5 — molecular node decorations, confined to corner/edge zones */}
      <g fill="#90d4f5" stroke="#90d4f5" opacity="0.28" strokeLinecap="round">
        {/* Top-left cluster */}
        <circle cx="70"  cy="78"  r="3.5" />
        <circle cx="112" cy="44"  r="2.5" />
        <circle cx="150" cy="92"  r="3"   />
        <circle cx="48"  cy="120" r="2"   />
        <line x1="70"  y1="78"  x2="112" y2="44"  strokeWidth="1" />
        <line x1="70"  y1="78"  x2="150" y2="92"  strokeWidth="1" />
        <line x1="70"  y1="78"  x2="48"  y2="120" strokeWidth="1" />
        <line x1="112" y1="44"  x2="150" y2="92"  strokeWidth="1" />
        <circle cx="112" cy="44" r="7" fill="none" stroke="#90d4f5" strokeWidth="0.6" strokeOpacity="0.35" />

        {/* Top-right cluster */}
        <circle cx="855" cy="66"  r="3.5" />
        <circle cx="908" cy="112" r="2.5" />
        <circle cx="826" cy="108" r="2.5" />
        <circle cx="944" cy="50"  r="2"   />
        <line x1="855" y1="66"  x2="908" y2="112" strokeWidth="1" />
        <line x1="855" y1="66"  x2="826" y2="108" strokeWidth="1" />
        <line x1="855" y1="66"  x2="944" y2="50"  strokeWidth="1" />
        <circle cx="855" cy="66" r="7" fill="none" stroke="#90d4f5" strokeWidth="0.6" strokeOpacity="0.35" />

        {/* Bottom-left cluster */}
        <circle cx="88"  cy="492" r="3"   />
        <circle cx="50"  cy="442" r="2.5" />
        <circle cx="135" cy="456" r="2"   />
        <line x1="88"  y1="492" x2="50"  y2="442" strokeWidth="1" />
        <line x1="88"  y1="492" x2="135" y2="456" strokeWidth="1" />
        <line x1="50"  y1="442" x2="135" y2="456" strokeWidth="1" />

        {/* Bottom-right cluster */}
        <circle cx="908" cy="480" r="3.5" />
        <circle cx="948" cy="428" r="2.5" />
        <circle cx="868" cy="440" r="2"   />
        <circle cx="955" cy="512" r="2"   />
        <line x1="908" y1="480" x2="948" y2="428" strokeWidth="1" />
        <line x1="908" y1="480" x2="868" y2="440" strokeWidth="1" />
        <line x1="908" y1="480" x2="955" y2="512" strokeWidth="1" />

        {/* Mid-left */}
        <circle cx="32"  cy="282" r="3" />
        <circle cx="76"  cy="250" r="2" />
        <circle cx="76"  cy="314" r="2" />
        <line x1="32"  y1="282" x2="76"  y2="250" strokeWidth="1" />
        <line x1="32"  y1="282" x2="76"  y2="314" strokeWidth="1" />
        <line x1="76"  y1="250" x2="76"  y2="314" strokeWidth="1" />

        {/* Mid-right */}
        <circle cx="968" cy="282" r="3" />
        <circle cx="924" cy="250" r="2" />
        <circle cx="924" cy="314" r="2" />
        <line x1="968" y1="282" x2="924" y2="250" strokeWidth="1" />
        <line x1="968" y1="282" x2="924" y2="314" strokeWidth="1" />
        <line x1="924" y1="250" x2="924" y2="314" strokeWidth="1" />

        {/* Top-centre accent */}
        <circle cx="500" cy="20"  r="2.5" />
        <circle cx="474" cy="42"  r="2"   />
        <circle cx="526" cy="42"  r="2"   />
        <line x1="500" y1="20"  x2="474" y2="42"  strokeWidth="0.8" />
        <line x1="500" y1="20"  x2="526" y2="42"  strokeWidth="0.8" />
        <line x1="474" y1="42"  x2="526" y2="42"  strokeWidth="0.8" />
      </g>
    </svg>
  );
}

// ── Main LabScene ─────────────────────────────────────────────────────────────
export function LabScene({ isReacting }: { isReacting: boolean }) {
  const { isDark } = useTheme();
  const { selectedChemicals } = useLab();

  const solids  = selectedChemicals.filter(c => c.chemicalData.state === "solid");
  const liquids = selectedChemicals.filter(c => c.chemicalData.state === "liquid");
  const gases   = selectedChemicals.filter(c => c.chemicalData.state === "gas");
  const hasAnything = selectedChemicals.length > 0;

  const blendColors = (chems: typeof selectedChemicals) => {
    if (chems.length === 0) return "#888888";
    if (chems.length === 1) return chems[0].chemicalData.color ?? "#888888";
    return chems.reduce((acc, c, i) => i === 0 ? (c.chemicalData.color ?? "#888") : blendColor(acc, c.chemicalData.color ?? "#888"), "");
  };

  const liquidColor = liquids.length > 0 ? blendColors(liquids) : "#00d4ff";
  const solidColor  = solids.length > 0  ? blendColors(solids)  : "#ccaa88";
  const gasColor    = gases.length > 0   ? blendColors(gases)   : "#88ddff";
  const glowColor   = hasAnything ? (liquids.length > 0 ? liquidColor : solidColor) : "#00c8ff";

  // ── Pour trigger ──────────────────────────────────────────────────────────
  const prevIds = useRef<Set<string>>(new Set());
  const [pouringColor, setPouringColor] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const newChems = selectedChemicals.filter(c => !prevIds.current.has(c.chemicalId));
    prevIds.current = new Set(selectedChemicals.map(c => c.chemicalId));
    if (newChems.length > 0) {
      const color = newChems[newChems.length - 1].chemicalData.color ?? "#00d4ff";
      setPouringColor(color);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setPouringColor(null), 1700);
    }
  }, [selectedChemicals]);

  return (
    <div className={cn(
      "absolute inset-0 z-0 overflow-hidden lab-scene-outer flex items-center justify-center",
      isDark ? "bg-[#060a12]" : "bg-[#0d4a78]"
    )}>
      {/* ── Dark mode: atmospheric photo lab ── */}
      {isDark && (
        <>
          <div className="absolute inset-0 bg-cover bg-center opacity-55"
            style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/lab-bg.png)` }} />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/70 pointer-events-none" />
          <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-black/60 to-transparent pointer-events-none" />
          <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-black/60 to-transparent pointer-events-none" />
          <div className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage: "linear-gradient(rgba(0,255,255,0.05) 1px,transparent 1px),linear-gradient(90deg,rgba(0,255,255,0.05) 1px,transparent 1px)",
              backgroundSize: "60px 60px",
              maskImage: "radial-gradient(ellipse 70% 70% at 50% 50%,black,transparent)",
            }} />
        </>
      )}

      {/* ── Light mode: scientific hex-molecular SVG background ── */}
      {!isDark && <LightSceneBg />}

      <div className="relative w-full h-full flex items-end justify-center">
        {/* Bench gradient — blends workspace into the bottom panel edge */}
        <div className={cn(
          "absolute bottom-0 w-full h-48 bg-gradient-to-t to-transparent z-20 pointer-events-none",
          isDark ? "from-[#060a12] via-[#0a1020]/70" : "from-[#0d4a78] via-[#0d4a78]/60"
        )} />

        {/* Flask vessel */}
        <div className="relative z-30" style={{ marginBottom: "24%", transform: "translateX(15%)" }}>
          {isReacting && (
            <motion.div className="absolute inset-0 blur-3xl pointer-events-none rounded-full"
              style={{ backgroundColor: glowColor, margin: "-40px" }}
              animate={{ opacity: [0.2, 0.5, 0.2], scale: [0.95, 1.05, 0.95] }}
              transition={{ duration: 1.5, repeat: Infinity }} />
          )}

          <FlaskSVG
            solidCount={solids.length}
            liquidCount={liquids.length}
            gasCount={gases.length}
            isReacting={isReacting}
            solidColor={solidColor}
            liquidColor={liquidColor}
            gasColor={gasColor}
            glowColor={glowColor}
            pouringColor={pouringColor}
          />

          {/* Holographic readout */}
          <AnimatePresence>
            {hasAnything && (
              <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
                className="absolute top-8 left-full ml-4 pointer-events-none min-w-[140px]">
                <div className="bg-black/60 backdrop-blur-md border border-cyan-500/20 rounded-lg p-3 text-xs font-mono space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    <span className="text-cyan-400 font-bold tracking-wider">ACTIVE</span>
                  </div>
                  {liquids.length > 0 && <p className="text-slate-400">LIQ: {liquids.length} chem.</p>}
                  {solids.length > 0  && <p className="text-amber-400">SOLID: {solids.length} chem.</p>}
                  {gases.length > 0   && <p className="text-green-400">GAS: {gases.length} · sealed</p>}
                  <p className="text-slate-400">TOTAL: {selectedChemicals.length}</p>
                  {isReacting && <p className="text-yellow-400 animate-pulse">REACTING...</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </div>
    </div>
  );
}
