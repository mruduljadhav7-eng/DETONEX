import {
  ComposedChart, Scatter, Line, XAxis, YAxis, CartesianGrid,
  Tooltip as ReTooltip, ResponsiveContainer, Legend,
  ReferenceLine, ReferenceDot,
} from "recharts";
import { cn } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────────────────────

export interface HugoniotRow {
  v_rel: number;
  V_cm3_g: number;
  P_GPa: number;
  U_s_m_s: number;
  U_p_m_s: number;
  E_kJ_kg: number;
  T_K: number;
  is_cj?: boolean;
}

export interface IsentropeRow {
  v_rel: number;
  V_cm3_g: number;
  P_GPa: number;
  T_K: number;
  is_cj?: boolean;
}

interface PVDiagramChartProps {
  hugoniot: HugoniotRow[];
  isentrope: IsentropeRow[];
  D_m_per_s: number;
  P_cj_GPa: number;
  T_cj_K?: number | null;
  rho_g_cm3: number;
  isJwl?: boolean;
  className?: string;
}

// ── CJ point: square + annotation rendered as an SVG label ───────────────────

function CJLabel(props: {
  viewBox?: { cx: number; cy: number };
  P_cj: number;
  D_m_s: number;
  T_K?: number | null;
  V_cj: number;
}) {
  const { viewBox, P_cj, D_m_s, T_K, V_cj } = props;
  if (!viewBox) return null;
  const { cx, cy } = viewBox;

  const lines = [
    `p = ${P_cj.toFixed(3)} GPa`,
    `D = ${Math.round(D_m_s)} m/s`,
    ...(T_K != null ? [`T = ${Math.round(T_K)} K`] : []),
    `V = ${V_cj.toFixed(2)} cm³/g`,
  ];
  const boxW = 134;
  const lineH = 14;
  const padX = 7;
  const padY = 5;
  const boxH = lines.length * lineH + padY * 2;
  // Place box above-right the CJ point
  const bx = cx + 14;
  const by = cy - boxH - 8;

  const sq = 9;

  return (
    <g>
      {/* Square CJ marker */}
      <rect
        x={cx - sq / 2}
        y={cy - sq / 2}
        width={sq}
        height={sq}
        fill="#f59e0b"
        stroke="#92400e"
        strokeWidth={1.5}
      />
      {/* Annotation box */}
      <rect
        x={bx}
        y={by}
        width={boxW}
        height={boxH}
        rx={4}
        fill="#1a1d2e"
        stroke="#d97706"
        strokeWidth={1}
        fillOpacity={0.93}
      />
      {lines.map((line, i) => (
        <text
          key={i}
          x={bx + padX}
          y={by + padY + (i + 1) * lineH - 2}
          fill="#fbbf24"
          fontSize={11}
          fontFamily="'Courier New', monospace"
        >
          {line}
        </text>
      ))}
      {/* Leader dashed line from square to box */}
      <line
        x1={cx + sq / 2}
        y1={cy - sq / 2}
        x2={bx}
        y2={by + boxH}
        stroke="#d97706"
        strokeWidth={0.8}
        strokeDasharray="2 2"
      />
      {/* CJ label text */}
      <text
        x={cx + 4}
        y={cy - sq / 2 - 4}
        fill="#d97706"
        fontSize={10}
        fontWeight="600"
      >
        CJ point
      </text>
    </g>
  );
}

// ── Tooltip ───────────────────────────────────────────────────────────────────

function PVTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  const V = d.V_cm3_g;
  const P = d.P_GPa;
  if (V == null || P == null) return null;
  return (
    <div className="bg-card/95 border border-border/50 rounded-lg px-3 py-2 text-xs shadow-lg">
      <p className="font-mono text-foreground/80">V = {Number(V).toFixed(4)} cm³/g</p>
      <p className="font-mono text-orange-400">P = {Number(P).toFixed(3)} GPa</p>
      {d.T_K != null && (
        <p className="font-mono text-sky-400">T = {Math.round(d.T_K)} K</p>
      )}
      {d.U_s_m_s != null && (
        <p className="font-mono text-muted-foreground/60">U_s = {Math.round(d.U_s_m_s)} m/s</p>
      )}
    </div>
  );
}

// ── Main chart ────────────────────────────────────────────────────────────────

export function PVDiagramChart({
  hugoniot,
  isentrope,
  D_m_per_s,
  P_cj_GPa,
  T_cj_K,
  rho_g_cm3,
  isJwl = false,
  className,
}: PVDiagramChartProps) {
  if (!hugoniot.length && !isentrope.length) {
    return (
      <div className={cn("flex items-center justify-center h-48 text-muted-foreground/50 text-sm", className)}>
        No Hugoniot / isentrope data available.
      </div>
    );
  }

  const cjRow = hugoniot[hugoniot.length - 1];
  const V0 = 1 / rho_g_cm3;
  const V_CJ = cjRow?.V_cm3_g ?? isentrope[0]?.V_cm3_g ?? V0 * 0.75;

  // ── Standardised data (all use V_cm3_g + P_GPa for XAxis/YAxis dataKey) ──

  // Rayleigh line: two endpoints. Uses same keys as XAxis.
  const rayleighData: { V_cm3_g: number; P_GPa: number }[] = [
    { V_cm3_g: V0, P_GPa: 0 },
    { V_cm3_g: V_CJ, P_GPa: P_cj_GPa },
  ];

  // Hugoniot scatter (Rayleigh-line states, excluding CJ row which gets its own marker)
  const hugScatter = hugoniot
    .filter(r => !r.is_cj)
    .map(r => ({
      V_cm3_g: r.V_cm3_g,
      P_GPa: r.P_GPa,
      T_K: r.T_K,
      U_s_m_s: r.U_s_m_s,
    }));

  // Isentrope line
  const isoLine = isentrope.map(r => ({
    V_cm3_g: r.V_cm3_g,
    P_GPa: r.P_GPa,
    T_K: r.T_K,
  }));

  // ── Axis domain ───────────────────────────────────────────────────────────
  const allV = [V0, ...hugoniot.map(r => r.V_cm3_g), ...isentrope.map(r => r.V_cm3_g)];
  const allP = [0, ...hugoniot.map(r => r.P_GPa), ...isentrope.map(r => r.P_GPa)];
  const vMin = parseFloat((Math.max(0.05, Math.min(...allV) * 0.97)).toFixed(4));
  const vMax = parseFloat((Math.max(...allV) * 1.02).toFixed(4));
  const pMax = parseFloat((Math.max(...allP) * 1.18).toFixed(3));

  const tickStyle = { fontSize: 10, fill: "rgba(148,163,184,0.8)" };
  const gridColor = "rgba(148,163,184,0.1)";

  return (
    <div className={cn("space-y-1", className)}>
      {/* Header */}
      <div className="flex items-center justify-between px-0.5 mb-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
          Shock Adiabat &amp; Expansion Isentrope
        </p>
        <p className="text-[11px] text-muted-foreground/50">
          {isJwl ? "JWL isentrope" : "γ-law isentrope"} · BKW-EOS Rayleigh line
        </p>
      </div>

      <ResponsiveContainer width="100%" height={310}>
        <ComposedChart margin={{ top: 18, right: 16, left: 4, bottom: 28 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />

          {/*
            XAxis and YAxis — type="number" so both Line and Scatter use numeric
            coordinates. dataKey tells Recharts which field to use as x/y.
          */}
          <XAxis
            dataKey="V_cm3_g"
            type="number"
            domain={[vMin, vMax]}
            tick={tickStyle}
            tickCount={7}
            tickFormatter={(v: number) => v.toFixed(3)}
            label={{
              value: "V, cm³/g",
              position: "insideBottom",
              offset: -14,
              fontSize: 11,
              fill: "rgba(148,163,184,0.7)",
            }}
            allowDataOverflow
          />

          <YAxis
            dataKey="P_GPa"
            type="number"
            domain={[0, pMax]}
            tick={{ ...tickStyle, fill: "#f87171" }}
            tickCount={7}
            tickFormatter={(v: number) => v.toFixed(1)}
            width={44}
            label={{
              value: "P, GPa",
              angle: -90,
              position: "insideLeft",
              offset: 10,
              fontSize: 11,
              fill: "#f87171",
            }}
            allowDataOverflow
          />

          <ReTooltip content={<PVTooltip />} />

          <Legend
            verticalAlign="top"
            align="right"
            wrapperStyle={{ fontSize: 10, paddingBottom: 4 }}
            formatter={(name: string) =>
              name === "hugScatter" ? "Rayleigh-line states"
              : name === "rayleigh"   ? "Hugoniot (Rayleigh line)"
              : name === "isentrope"  ? "Expansion isentrope"
              : name
            }
          />

          {/* ── Dashed crosshairs at CJ point ──────────────────────────── */}
          {cjRow && (
            <>
              <ReferenceLine
                x={V_CJ}
                stroke="#d97706"
                strokeDasharray="5 3"
                strokeWidth={1}
                strokeOpacity={0.55}
              />
              <ReferenceLine
                y={P_cj_GPa}
                stroke="#d97706"
                strokeDasharray="5 3"
                strokeWidth={1}
                strokeOpacity={0.55}
              />
            </>
          )}

          {/* ── Rayleigh line (Hugoniot): straight blue diagonal ────────── */}
          <Line
            name="rayleigh"
            data={rayleighData}
            dataKey="P_GPa"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
            legendType="line"
            connectNulls
          />

          {/* ── Expansion isentrope: cyan dashed ────────────────────────── */}
          {isoLine.length > 0 && (
            <Line
              name="isentrope"
              data={isoLine}
              dataKey="P_GPa"
              stroke="#22d3ee"
              strokeWidth={1.8}
              strokeDasharray="6 3"
              dot={false}
              isAnimationActive={false}
              legendType="line"
              connectNulls
            />
          )}

          {/* ── Hugoniot scatter dots (orange) ───────────────────────────── */}
          {hugScatter.length > 0 && (
            <Scatter
              name="hugScatter"
              data={hugScatter}
              fill="#f97316"
              fillOpacity={0.8}
              stroke="#c2410c"
              strokeWidth={0.5}
              isAnimationActive={false}
              legendType="circle"
            />
          )}

          {/* ── CJ point: amber square + annotation box ──────────────────── */}
          {cjRow && (
            <ReferenceDot
              x={V_CJ}
              y={P_cj_GPa}
              r={0}
              fill="transparent"
              stroke="transparent"
              label={
                <CJLabel
                  P_cj={P_cj_GPa}
                  D_m_s={D_m_per_s}
                  T_K={T_cj_K}
                  V_cj={V_CJ}
                />
              }
            />
          )}

          {/* ── V₀ initial-state marker ──────────────────────────────────── */}
          <ReferenceDot
            x={V0}
            y={0}
            r={4}
            fill="#94a3b8"
            stroke="#64748b"
            strokeWidth={1}
            label={{
              value: "V₀",
              position: "top",
              fontSize: 10,
              fill: "#94a3b8",
            }}
          />
        </ComposedChart>
      </ResponsiveContainer>

      {/* Sub-note */}
      <p className="text-[10px] text-muted-foreground/40 leading-snug">
        Orange dots: BKW-EOS Rayleigh-line states (D = D_CJ constant).
        Blue line: Hugoniot (Rayleigh line from initial state to CJ).
        Cyan dashes: {isJwl ? "JWL principal" : "γ-law"} expansion isentrope.
        Dashed crosshairs mark the CJ point.
      </p>
    </div>
  );
}
