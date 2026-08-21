import {
  AreaChart, Area, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  ComposedChart, Scatter,
} from "recharts";
import { getGraphSpec } from "@/lib/charGraphs";
import { peakToString } from "@/lib/charGraphs";
import { NmrPanel } from "./nmr-panel";

interface CharGraphProps {
  abbr: string;
  keyPeaks: any[];
}

// ── SEM / TEM / AFM morphology SVG ───────────────────────────────────────────

function MorphologySvg({ keyPeaks }: { keyPeaks: any[] }) {
  const text = keyPeaks.map(peakToString).join(" ").toLowerCase();

  // Decide shape type from description
  const isRod = /rod|nano.*rod|1d|fibre|fiber|wire|tube|nanotube/.test(text);
  const isSphere = /sphere|particle|nanoparticle|spherical|dot/.test(text);
  const isFlake = /flake|sheet|2d|layer|platelet|plate/.test(text);
  const isFlower = /flower|urchin|star|dendrit/.test(text);
  const isCube = /cube|cubic|box/.test(text);
  const isPorous = /porous|meso|cage|channel|BET/.test(text);

  // Parse particle size estimate
  const sizeMatch = text.match(/(\d+\.?\d*)\s*(?:nm|nanometre|nanometer)/);
  const sizeNm = sizeMatch ? parseFloat(sizeMatch[1]) : 50;

  const seed = sizeNm + (isRod ? 1 : 0) + (isSphere ? 2 : 0);
  const rng = (n: number) => ((Math.sin(seed * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1;

  // SEM-like background
  const bg = "#0a0a0a";
  const gridColor = "rgba(60,60,60,0.6)";
  const particleColor = "rgba(200,220,255,0.85)";
  const edgeColor = "rgba(150,180,220,0.6)";
  const glowColor = "rgba(100,160,255,0.18)";

  // Scale factor — 50 nm → radius ~12px at 200 nm → radius ~30px
  const r = Math.max(5, Math.min(32, 8 + (sizeNm / 10)));

  const positions: { x: number; y: number; scale: number }[] = [];
  for (let i = 0; i < 18; i++) {
    positions.push({
      x: 15 + rng(i * 2) * 170,
      y: 20 + rng(i * 2 + 1) * 100,
      scale: 0.7 + rng(i * 3) * 0.6,
    });
  }

  function renderParticle(p: { x: number; y: number; scale: number }, i: number) {
    const pr = r * p.scale;
    if (isRod) {
      const angle = rng(i * 5) * Math.PI;
      const length = pr * 3;
      const dx = Math.cos(angle) * length;
      const dy = Math.sin(angle) * length;
      return (
        <g key={i}>
          <ellipse cx={p.x} cy={p.y} rx={length} ry={pr * 0.4}
            fill={glowColor} transform={`rotate(${angle * 180 / Math.PI},${p.x},${p.y})`} />
          <line x1={p.x - dx} y1={p.y - dy} x2={p.x + dx} y2={p.y + dy}
            stroke={particleColor} strokeWidth={pr * 0.8}
            strokeLinecap="round" />
          <line x1={p.x - dx} y1={p.y - dy} x2={p.x + dx} y2={p.y + dy}
            stroke={edgeColor} strokeWidth={pr * 0.15}
            strokeLinecap="round" />
        </g>
      );
    }
    if (isFlake) {
      const pts = Array.from({ length: 6 }, (_, k) => {
        const a = (k / 6) * 2 * Math.PI + rng(i * 7) * 0.5;
        const dr = pr * (0.8 + rng(i * k + 11) * 0.4);
        return `${p.x + Math.cos(a) * dr},${p.y + Math.sin(a) * dr * 0.4}`;
      }).join(" ");
      return (
        <g key={i}>
          <polygon points={pts} fill={glowColor} />
          <polygon points={pts} fill={particleColor} fillOpacity={0.25}
            stroke={edgeColor} strokeWidth={0.8} />
        </g>
      );
    }
    if (isFlower) {
      const petals = 6;
      return (
        <g key={i}>
          {Array.from({ length: petals }, (_, k) => {
            const a = (k / petals) * 2 * Math.PI;
            const cx2 = p.x + Math.cos(a) * pr * 0.9;
            const cy2 = p.y + Math.sin(a) * pr * 0.9;
            return <circle key={k} cx={cx2} cy={cy2} r={pr * 0.55}
              fill={particleColor} fillOpacity={0.4} stroke={edgeColor} strokeWidth={0.6} />;
          })}
          <circle cx={p.x} cy={p.y} r={pr * 0.5}
            fill={particleColor} fillOpacity={0.7} stroke={edgeColor} strokeWidth={0.8} />
        </g>
      );
    }
    if (isCube) {
      const s = pr * 1.2;
      const ox = s * 0.4; const oy = -s * 0.3;
      return (
        <g key={i}>
          <rect x={p.x - s / 2} y={p.y - s / 2} width={s} height={s}
            fill={particleColor} fillOpacity={0.25} stroke={edgeColor} strokeWidth={0.8} />
          <polygon points={`${p.x - s / 2},${p.y - s / 2} ${p.x - s / 2 + ox},${p.y - s / 2 + oy} ${p.x + s / 2 + ox},${p.y - s / 2 + oy} ${p.x + s / 2},${p.y - s / 2}`}
            fill={particleColor} fillOpacity={0.35} stroke={edgeColor} strokeWidth={0.8} />
          <polygon points={`${p.x + s / 2},${p.y - s / 2} ${p.x + s / 2 + ox},${p.y - s / 2 + oy} ${p.x + s / 2 + ox},${p.y + s / 2 + oy} ${p.x + s / 2},${p.y + s / 2}`}
            fill={particleColor} fillOpacity={0.15} stroke={edgeColor} strokeWidth={0.8} />
        </g>
      );
    }
    if (isPorous) {
      return (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={pr} fill={particleColor} fillOpacity={0.2} stroke={edgeColor} strokeWidth={0.8} />
          {Array.from({ length: 4 }, (_, k) => {
            const a = (k / 4) * 2 * Math.PI + rng(i + k) * 0.8;
            const hx = p.x + Math.cos(a) * pr * 0.45;
            const hy = p.y + Math.sin(a) * pr * 0.45;
            return <circle key={k} cx={hx} cy={hy} r={pr * 0.22} fill={bg} />;
          })}
        </g>
      );
    }
    // Default sphere
    return (
      <g key={i}>
        <circle cx={p.x} cy={p.y} r={pr + 2} fill={glowColor} />
        <circle cx={p.x} cy={p.y} r={pr}
          fill={particleColor} fillOpacity={0.25}
          stroke={edgeColor} strokeWidth={0.8} />
        <circle cx={p.x - pr * 0.25} cy={p.y - pr * 0.3} r={pr * 0.2}
          fill="rgba(255,255,255,0.35)" />
      </g>
    );
  }

  const morphLabel = isRod ? "Nanorods" : isFlake ? "Nanosheets" : isFlower ? "Flower-like" : isCube ? "Nanocubes" : isPorous ? "Porous structure" : "Nanoparticles";

  return (
    <div className="w-full">
      <p className="text-[11px] text-muted-foreground/60 mb-1 text-center">
        Expected SEM Morphology — {morphLabel} (~{sizeNm} nm)
      </p>
      <svg viewBox="0 0 200 140" width="100%" className="rounded-md border border-violet-500/10">
        <rect width="200" height="140" fill={bg} />
        {/* SEM-like noise grid */}
        <filter id="sem-noise">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="4" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
          <feBlend in="SourceGraphic" mode="overlay" result="blend" />
        </filter>
        <rect width="200" height="140" fill="rgba(15,20,30,0.8)" filter="url(#sem-noise)" />
        {/* Scale bar */}
        <line x1="10" y1="128" x2="50" y2="128" stroke="#8899aa" strokeWidth="1.5" />
        <line x1="10" y1="124" x2="10" y2="132" stroke="#8899aa" strokeWidth="1" />
        <line x1="50" y1="124" x2="50" y2="132" stroke="#8899aa" strokeWidth="1" />
        <text x="30" y="137" fill="#8899aa" fontSize="7" textAnchor="middle" fontFamily="monospace">
          {sizeNm < 20 ? "10 nm" : sizeNm < 100 ? "50 nm" : "200 nm"}
        </text>
        {/* Particles */}
        {positions.map((p, i) => renderParticle(p, i))}
        {/* Accelerating voltage watermark */}
        <text x="195" y="137" fill="#4b5563" fontSize="6" textAnchor="end" fontFamily="monospace">HV 5.0 kV</text>
      </svg>
    </div>
  );
}

// ── TGA Dual-Axis Chart (mass% + DTG) ────────────────────────────────────────

function TgaChart({ data, data2, color, color2 }: { data: any[]; data2: any[]; color: string; color2: string }) {
  const merged = data.map((pt, i) => ({
    x: pt.x,
    mass: parseFloat(pt.y.toFixed(2)),
    dtg: parseFloat((data2[i]?.y ?? 0).toFixed(4)),
  }));
  const dtgMax = Math.max(...merged.map(d => Math.abs(d.dtg))) * 1.2;

  return (
    <div className="w-full h-44">
      <p className="text-[11px] text-muted-foreground/60 mb-1 text-center">
        Mass (%) + DTG (%/°C) vs Temperature (°C)
      </p>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={merged} margin={{ top: 4, right: 36, left: 2, bottom: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="x" tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }}
            label={{ value: "Temperature (°C)", position: "insideBottom", offset: -6, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }} />
          <YAxis yAxisId="mass" domain={[0, 100]} tick={{ fontSize: 13, fontWeight: 700, fill: color }}
            width={32} tickFormatter={(v: number) => `${v}%`} />
          <YAxis yAxisId="dtg" orientation="right" domain={[0, dtgMax]}
            tick={{ fontSize: 13, fontWeight: 700, fill: color2 }} width={36}
            tickFormatter={(v: number) => `${v.toFixed(2)}`}
            label={{ value: "%/°C", angle: 90, position: "insideRight", offset: 4, fontSize: 13, fontWeight: 700, fill: color2 }} />
          <Tooltip
            contentStyle={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, padding: "5px 9px", fontSize: 12 }}
            labelFormatter={(l: number) => `${l}°C`}
            formatter={(v: any, name: string) => [
              name === "mass" ? `${v}%` : `${v} %/°C`,
              name === "mass" ? "Mass" : "DTG"
            ]}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} iconSize={8} />
          <Area yAxisId="mass" type="monotone" dataKey="mass" stroke={color} strokeWidth={1.8}
            fill={`${color}22`} dot={false} isAnimationActive={false} name="Mass" />
          <Line yAxisId="dtg" type="monotone" dataKey="dtg" stroke={color2} strokeWidth={1.4}
            dot={false} strokeDasharray="3 2" isAnimationActive={false} name="DTG" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── TOC Bar Chart with Labels ─────────────────────────────────────────────────

const TOC_LABELS: Record<number, string> = { 0: "TC", 1: "TIC", 2: "TOC" };

function TocChart({ data, color }: { data: any[]; color: string }) {
  const max = Math.max(...data.map(d => d.y)) * 1.2;
  return (
    <div className="w-full h-40">
      <p className="text-[11px] text-muted-foreground/60 mb-1 text-center">
        Carbon Fractions (ppm C) — TC / TIC / TOC
      </p>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, left: 4, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis dataKey="x" tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }}
            tickFormatter={(v: number) => TOC_LABELS[v] ?? ""} />
          <YAxis domain={[0, max]} tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }} width={36}
            tickFormatter={(v: number) => `${v.toFixed(1)}`}
            label={{ value: "ppm C", angle: -90, position: "insideLeft", offset: 12, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }} />
          <Tooltip
            contentStyle={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, padding: "5px 9px", fontSize: 12 }}
            labelFormatter={(l: number) => TOC_LABELS[l] ?? ""}
            formatter={(v: any) => [`${v} ppm C`, "Carbon"]}
          />
          <Bar dataKey="y" radius={[3, 3, 0, 0]}
            fill={color}
            label={{ position: "top", fontSize: 11, fill: "#9ca3af", formatter: (v: any) => `${v}` }}
          />
        </BarChart>
      </ResponsiveContainer>
      {data[2] && (
        <p className="text-[11px] text-muted-foreground/50 mt-0.5 text-center">
          TOC = TC − TIC = {data[2].y} ppm C
          {data[2].y < 2 ? " — ✓ Ultrapure standard" : data[2].y < 5 ? " — ✓ Acceptable" : " — ⚠ Elevated organic load"}
        </p>
      )}
    </div>
  );
}

// ── pH Dual Chart (Calibration + Time Series) ─────────────────────────────────

function PHChart({ calibData, timeData, color, color2 }: { calibData: any[]; timeData: any[]; color: string; color2: string }) {
  const slopeRaw = calibData.length >= 2
    ? (calibData[calibData.length - 1].y - calibData[0].y) / (calibData[calibData.length - 1].x - calibData[0].x)
    : -59.16;
  const slopePct = Math.abs(slopeRaw / 59.16 * 100).toFixed(1);
  const avgPH = timeData.length ? (timeData.reduce((s, d) => s + d.y, 0) / timeData.length).toFixed(3) : "—";

  return (
    <div className="w-full space-y-2">
      <p className="text-[11px] text-muted-foreground/60 text-center">
        pH Meter Calibration · Slope {slopePct}% of Nernstian (59.16 mV/pH)
      </p>
      <div className="grid grid-cols-2 gap-2">
        {/* Calibration scatter */}
        <div className="h-32">
          <p className="text-[10px] text-muted-foreground/50 text-center mb-0.5">Calibration (mV vs pH)</p>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={calibData} margin={{ top: 4, right: 4, left: -8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="x" tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }}
                ticks={[4, 7, 10]} tickFormatter={(v: number) => `pH ${v}`} />
              <YAxis tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }} width={28} />
              <Tooltip contentStyle={{ background: "#0d1117", border: "none", fontSize: 11 }}
                labelFormatter={(l: number) => `pH ${l}`}
                formatter={(v: any) => [`${v} mV`, "Electrode"]} />
              <Line type="linear" dataKey="y" stroke={color} strokeWidth={1.5} dot={{ r: 3, fill: color }} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        {/* Stability time series */}
        <div className="h-32">
          <p className="text-[10px] text-muted-foreground/50 text-center mb-0.5">pH Stability (30 min) · avg {avgPH}</p>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={timeData} margin={{ top: 4, right: 4, left: -8, bottom: 4 }}>
              <defs>
                <linearGradient id="ph-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color2} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={color2} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="x" tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }} tickFormatter={(v: number) => `${v}m`} />
              <YAxis tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }} width={28}
                domain={["auto", "auto"]} tickFormatter={(v: number) => v.toFixed(2)} />
              <Tooltip contentStyle={{ background: "#0d1117", border: "none", fontSize: 11 }}
                labelFormatter={(l: number) => `${l} min`}
                formatter={(v: any) => [`${v}`, "pH"]} />
              <Area type="monotone" dataKey="y" stroke={color2} strokeWidth={1.4}
                fill="url(#ph-grad)" dot={false} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

// ── AAS Calibration Curve ─────────────────────────────────────────────────────

function AasChart({ data, color }: { data: any[]; color: string }) {
  // Compute linear regression
  const n = data.length;
  const sumX = data.reduce((s, d) => s + d.x, 0);
  const sumY = data.reduce((s, d) => s + d.y, 0);
  const sumXY = data.reduce((s, d) => s + d.x * d.y, 0);
  const sumX2 = data.reduce((s, d) => s + d.x * d.x, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;
  const ssRes = data.reduce((s, d) => s + (d.y - (slope * d.x + intercept)) ** 2, 0);
  const ssTot = data.reduce((s, d) => s + (d.y - sumY / n) ** 2, 0);
  const r2 = (1 - ssRes / ssTot).toFixed(4);

  // Fit line points
  const xMax = Math.max(...data.map(d => d.x));
  const fitLine = [
    { x: 0, fit: parseFloat(intercept.toFixed(4)) },
    { x: xMax, fit: parseFloat((slope * xMax + intercept).toFixed(4)) },
  ];
  const merged = data.map(d => ({ x: d.x, abs: d.y }));

  return (
    <div className="w-full h-44">
      <p className="text-[11px] text-muted-foreground/60 mb-0.5 text-center">
        AAS Calibration Curve · R² = {r2} · y = {slope.toFixed(4)}x + {intercept.toFixed(4)}
      </p>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart margin={{ top: 4, right: 8, left: 2, bottom: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="x" type="number" domain={[0, xMax * 1.05]}
            tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }}
            label={{ value: "Concentration (ppm)", position: "insideBottom", offset: -6, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }} />
          <YAxis tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }} width={32}
            label={{ value: "Absorbance (AU)", angle: -90, position: "insideLeft", offset: 12, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }} />
          <Tooltip
            contentStyle={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, padding: "5px 9px", fontSize: 12 }}
            labelFormatter={(l: number) => `${l} ppm`}
            formatter={(v: any, name: string) => [
              `${Number(v).toFixed(4)}`,
              name === "abs" ? "Absorbance" : "Linear fit"
            ]}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} iconSize={8} />
          {/* Fit line */}
          <Line data={fitLine} dataKey="fit" type="linear" stroke={`${color}80`} strokeWidth={1.2}
            dot={false} strokeDasharray="4 2" isAnimationActive={false} name="Linear fit" />
          {/* Calibration points */}
          <Scatter data={merged} dataKey="abs" fill={color} name="Calibration points" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── HPLC Chromatogram ─────────────────────────────────────────────────────────

function HplcChart({ data, color }: { data: any[]; color: string }) {
  const peaks = data.filter((_, i) => {
    const prev = data[i - 1]?.y ?? 0;
    const next = data[i + 1]?.y ?? 0;
    return data[i].y > prev && data[i].y > next && data[i].y > 10;
  }).sort((a, b) => b.y - a.y).slice(0, 6);

  return (
    <div className="w-full h-44">
      <p className="text-[11px] text-muted-foreground/60 mb-1 text-center">
        HPLC Chromatogram — Absorbance (mAU) vs Retention Time (min)
      </p>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 8, left: 2, bottom: 16 }}>
          <defs>
            <linearGradient id="hplc-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.35} />
              <stop offset="95%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="x" tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }}
            tickFormatter={(v: number) => `${v.toFixed(1)}`}
            label={{ value: "Retention Time (min)", position: "insideBottom", offset: -6, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }} />
          <YAxis tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }} width={32}
            label={{ value: "mAU", angle: -90, position: "insideLeft", offset: 12, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }} />
          <Tooltip
            contentStyle={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, padding: "5px 9px", fontSize: 12 }}
            labelFormatter={(l: number) => `RT = ${Number(l).toFixed(3)} min`}
            formatter={(v: any) => [`${Number(v).toFixed(1)} mAU`, "Absorbance"]}
          />
          <Area type="monotone" dataKey="y" stroke={color} strokeWidth={1.5}
            fill="url(#hplc-grad)" dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
      {peaks.length > 0 && (
        <p className="text-[10px] text-muted-foreground/50 mt-0.5 text-center">
          Major peaks at: {peaks.map(p => `${p.x.toFixed(2)} min`).join(" · ")}
        </p>
      )}
    </div>
  );
}

// ── Rheology (log-log viscosity curve) ────────────────────────────────────────

function RheologyChart({ data, color }: { data: any[]; color: string }) {
  const logData = data.map(d => ({
    x: parseFloat(Math.log10(Math.max(d.x, 1e-6)).toFixed(4)),
    y: parseFloat(Math.log10(Math.max(d.y, 1e-9)).toFixed(4)),
  }));
  const yMin = Math.floor(Math.min(...logData.map(d => d.y)));
  const yMax = Math.ceil(Math.max(...logData.map(d => d.y)));

  return (
    <div className="w-full h-44">
      <p className="text-[11px] text-muted-foreground/60 mb-1 text-center">
        Viscosity (Pa·s) vs Shear Rate (s⁻¹) — log-log plot
      </p>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={logData} margin={{ top: 4, right: 8, left: 2, bottom: 16 }}>
          <defs>
            <linearGradient id="rheo-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3} />
              <stop offset="95%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="x" tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }}
            tickFormatter={(v: number) => `10^${v.toFixed(0)}`}
            label={{ value: "log(γ̇ / s⁻¹)", position: "insideBottom", offset: -6, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }} />
          <YAxis domain={[yMin, yMax]} tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }} width={36}
            tickFormatter={(v: number) => `10^${v.toFixed(0)}`}
            label={{ value: "log(η / Pa·s)", angle: -90, position: "insideLeft", offset: 14, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }} />
          <Tooltip
            contentStyle={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, padding: "5px 9px", fontSize: 12 }}
            formatter={(v: any, name: string) => [`10^${Number(v).toFixed(2)} Pa·s`, "Viscosity"]}
            labelFormatter={(l: number) => `γ̇ = 10^${Number(l).toFixed(2)} s⁻¹`}
          />
          <Area type="monotone" dataKey="y" stroke={color} strokeWidth={1.8}
            fill="url(#rheo-grad)" dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Electrodeposition (i-t) Chart ─────────────────────────────────────────────

function ECDepChart({ data, color }: { data: any[]; color: string }) {
  const iSS = data[data.length - 1]?.y ?? 0;
  const iPeak = Math.max(...data.map(d => d.y));

  return (
    <div className="w-full h-44">
      <p className="text-[11px] text-muted-foreground/60 mb-1 text-center">
        Chronoamperometry i-t Curve · Peak {iPeak.toFixed(2)} mA → SS {iSS.toFixed(2)} mA
      </p>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 8, left: 2, bottom: 16 }}>
          <defs>
            <linearGradient id="ecdep-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3} />
              <stop offset="95%" stopColor={color} stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="x" tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }}
            label={{ value: "Time (s)", position: "insideBottom", offset: -6, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }} />
          <YAxis tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }} width={32}
            label={{ value: "Current (mA)", angle: -90, position: "insideLeft", offset: 12, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }} />
          <Tooltip
            contentStyle={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, padding: "5px 9px", fontSize: 12 }}
            labelFormatter={(l: number) => `${l} s`}
            formatter={(v: any) => [`${Number(v).toFixed(3)} mA`, "Current"]}
          />
          <Area type="monotone" dataKey="y" stroke={color} strokeWidth={1.8}
            fill="url(#ecdep-grad)" dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Main CharGraph ────────────────────────────────────────────────────────────

const NMR_ABBRS = new Set([
  "NMR", "1H", "13C", "1H NMR", "13C NMR", "H NMR", "C NMR",
  "HNMR", "CNMR", "H-NMR", "C-NMR", "PROTON NMR", "CARBON NMR",
  "1HNMR", "13CNMR", "SOLID STATE NMR", "SS-NMR", "DEPT",
  "19F", "19F NMR", "31P", "31P NMR",
]);

function isNmrAbbr(abbr: string): boolean {
  const u = abbr.toUpperCase().trim();
  return NMR_ABBRS.has(u) || u.includes("NMR") || u === "1H" || u === "13C";
}

export function CharGraph({ abbr, keyPeaks }: CharGraphProps) {
  const a = abbr.toUpperCase();

  // NMR → rich NmrPanel with species, integration, axis, caption
  if (isNmrAbbr(a)) {
    return <NmrPanel keyPeaks={keyPeaks} />;
  }

  // SEM / TEM / AFM → morphology SVG instead of a spectral chart
  if (a === "SEM" || a === "TEM" || a === "AFM" || a === "FESEM" || a === "HRTEM") {
    return <MorphologySvg keyPeaks={keyPeaks} />;
  }

  // Ensure all peaks are strings for the graph generators
  const peakStrings: string[] = keyPeaks.map(peakToString).filter(Boolean);

  const spec = getGraphSpec(abbr, peakStrings);
  if (!spec) return null;

  const { data, data2, data2Label, xLabel, yLabel, xUnit, yUnit, color, color2, reverseX } = spec;

  // ── TGA dual-axis (mass% + DTG) ───────────────────────────────────────────
  if (a === "TGA" && data2) {
    return <TgaChart data={data} data2={data2} color={color} color2={color2 ?? "#fbbf24"} />;
  }

  // ── TOC bar chart with TC/TIC/TOC labels ──────────────────────────────────
  if (a === "TOC") {
    return <TocChart data={data} color={color} />;
  }

  // ── pH calibration + stability dual chart ─────────────────────────────────
  if (a === "PH" || a === "PH METER" || a === "PH-METER") {
    return <PHChart calibData={data} timeData={data2 ?? []} color={color} color2={color2 ?? "#4ade80"} />;
  }

  // ── AAS calibration curve with linear regression ──────────────────────────
  if (a === "AAS") {
    return <AasChart data={data} color={color} />;
  }

  // ── HPLC chromatogram with peak RT annotations ────────────────────────────
  if (a === "HPLC") {
    return <HplcChart data={data} color={color} />;
  }

  // ── Rheology log-log viscosity curve ──────────────────────────────────────
  if (a === "RHEOLOGY") {
    return <RheologyChart data={data} color={color} />;
  }

  // ── Electrodeposition i-t transient ───────────────────────────────────────
  if (a === "EC-DEP" || a.includes("EC-DEP") || a.includes("ELECTRODEP")) {
    return <ECDepChart data={data} color={color} />;
  }

  // ── BET isotherm: dual-line chart (adsorption + desorption) ──────────────
  if ((a === "BET" || a.includes("BET")) && data2) {
    // Merge adsorption and desorption into one array keyed by x
    const merged = data.map((pt, i) => ({
      x: parseFloat(pt.x.toFixed(3)),
      Adsorption: parseFloat(pt.y.toFixed(2)),
      Desorption: parseFloat((data2[i]?.y ?? pt.y).toFixed(2)),
    }));
    const yMax = Math.ceil(Math.max(...merged.map(d => d.Desorption)) * 1.08);
    return (
      <div className="w-full h-44">
        <p className="text-[11px] text-muted-foreground/60 mb-1 text-center">
          Volume Adsorbed at STP (cm³/g) vs Relative Pressure P/P₀
        </p>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={merged} margin={{ top: 4, right: 8, left: 2, bottom: 16 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis
              dataKey="x"
              type="number"
              domain={[0, 1]}
              ticks={[0, 0.2, 0.4, 0.6, 0.8, 1.0]}
              tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }}
              tickFormatter={(v: number) => v.toFixed(1)}
              label={{ value: "P/P₀", position: "insideBottom", offset: -6, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }}
            />
            <YAxis
              domain={[0, yMax]}
              tick={{ fontSize: 13, fontWeight: 700, fill: "#6b7280" }}
              width={36}
              tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`}
              label={{ value: "cm³/g", angle: -90, position: "insideLeft", offset: 12, fontSize: 13, fontWeight: 700, fill: "#9ca3af" }}
            />
            <Tooltip
              contentStyle={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, padding: "5px 9px", fontSize: 12 }}
              labelStyle={{ color: "#9ca3af", fontSize: 11 }}
              labelFormatter={(l: number) => `P/P₀ = ${Number(l).toFixed(3)}`}
              formatter={(v: any, name: string) => [`${Number(v).toFixed(1)} cm³/g`, name]}
              cursor={{ stroke: "rgba(255,255,255,0.15)" }}
            />
            <Legend
              wrapperStyle={{ fontSize: 11, paddingTop: 2 }}
              iconSize={8}
              formatter={(name: string) => <span style={{ color: "#9ca3af", fontSize: 11 }}>{name}</span>}
            />
            <Line type="monotone" dataKey="Adsorption" stroke={color}  strokeWidth={1.8} dot={false} />
            <Line type="monotone" dataKey="Desorption" stroke={color2 ?? "#f87171"} strokeWidth={1.8} dot={false} strokeDasharray="4 2" />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  const displayData = reverseX ? [...data].reverse() : data;

  const useBar = a === "XRD" || a === "ED" || a === "ND";
  const useMS = a === "MS" || a === "GC-MS";

  const formatX = (v: number) => {
    if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(1)}k`;
    return `${parseFloat(v.toFixed(1))}`;
  };

  const labelFmt = `${xLabel} (${xUnit})`;
  const yLabelFmt = `${yLabel}${yUnit ? ` (${yUnit})` : ""}`;
  const chartStyle = { fontSize: 13, fontWeight: 700, fill: "#6b7280" };
  const tickProps = { tick: { ...chartStyle, fill: "#6b7280" } };

  const tooltipStyle = {
    contentStyle: {
      background: "#0d1117",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: 8,
      padding: "6px 10px",
      fontSize: 13,
    },
    labelStyle: { color: "#9ca3af", marginBottom: 2 },
    itemStyle: { color },
    cursor: { stroke: "rgba(255,255,255,0.15)" },
  };

  if (useBar || useMS) {
    return (
      <div className="w-full h-36">
        <p className="text-[11px] text-muted-foreground/60 mb-1 text-center">
          {yLabelFmt} vs {labelFmt}
        </p>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={displayData} barCategoryGap="10%">
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="x" {...tickProps} tickFormatter={formatX} interval="preserveStartEnd" />
            <YAxis {...tickProps} width={30} />
            <Tooltip
              formatter={(v: any) => [`${parseFloat(Number(v).toFixed(2))} ${yUnit}`, yLabel]}
              labelFormatter={(l) => `${xLabel}: ${l} ${xUnit}`}
              {...tooltipStyle}
            />
            <Bar dataKey="y" fill={color} fillOpacity={0.8} radius={[1, 1, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="w-full h-36">
      <p className="text-[11px] text-muted-foreground/60 mb-1 text-center">
        {yLabelFmt} vs {labelFmt}
      </p>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={displayData}>
          <defs>
            <linearGradient id={`cg-${abbr}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.4} />
              <stop offset="95%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
          <XAxis
            dataKey="x"
            {...tickProps}
            tickFormatter={formatX}
            interval="preserveStartEnd"
            reversed={reverseX}
          />
          <YAxis {...tickProps} width={30} />
          <Tooltip
            formatter={(v: any) => [`${parseFloat(Number(v).toFixed(3))} ${yUnit}`, yLabel]}
            labelFormatter={(l) => `${xLabel}: ${l} ${xUnit}`}
            {...tooltipStyle}
          />
          <Area
            type="monotone"
            dataKey="y"
            stroke={color}
            strokeWidth={1.5}
            fill={`url(#cg-${abbr})`}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
