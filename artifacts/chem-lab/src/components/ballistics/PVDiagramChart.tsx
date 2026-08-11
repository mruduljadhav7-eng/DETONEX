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

// ── Chart layout constants (shared between the chart's own margin and the
// CJ label's bounds-checking, so they can never drift out of sync) ───────────

export const CHART_MARGIN = { top: 18, right: 60, left: 4, bottom: 28 };

// ── CJ annotation: square + annotation box as SVG label ──────────────────────
//
// The box defaults to sitting above-right of the CJ marker. Because P_CJ is
// always close to the plotted P-axis maximum (the Hugoniot curve's highest
// point IS the CJ point), the default "above" placement routinely runs past
// the top of the plot and lands on the Y-axis title/ticks. To prevent that,
// the box flips below the marker whenever "above" would clear the chart's
// top margin, and flips left of the marker whenever the CJ point sits near
// the right edge of the plotted V range — so the full box (and its text)
// always stays inside the visible chart area.

export function CJLabel(props: {
  viewBox?: { cx: number; cy: number };
  P_cj: number;
  D_m_s: number;
  T_K?: number | null;
  V_cj: number;
  flipX?: boolean;
}) {
  const { viewBox, P_cj, D_m_s, T_K, V_cj, flipX = false } = props;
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
  const sq = 9;
  const gap = 8;

  const bx = flipX ? cx - gap - boxW : cx + gap;
  const aboveY = cy - boxH - gap;
  const flipY = aboveY < CHART_MARGIN.top;
  const by = flipY ? cy + sq / 2 + gap : aboveY;

  // Leader line runs from the marker's outward corner (away from the plot
  // centre, toward the box) to the box's nearest corner.
  const leaderX1 = flipX ? cx - sq / 2 : cx + sq / 2;
  const leaderY1 = flipY ? cy + sq / 2 : cy - sq / 2;
  const leaderX2 = flipX ? bx + boxW : bx;
  const leaderY2 = flipY ? by : by + boxH;

  const cjTextX = flipX ? cx - 4 : cx + 4;
  const cjTextY = flipY ? cy + sq / 2 + 14 : cy - sq / 2 - 4;

  return (
    <g>
      {/* Square CJ marker */}
      <rect x={cx - sq / 2} y={cy - sq / 2} width={sq} height={sq}
        fill="#f59e0b" stroke="#92400e" strokeWidth={1.5} />
      {/* Annotation box */}
      <rect x={bx} y={by} width={boxW} height={boxH} rx={4}
        fill="#1a1d2e" stroke="#d97706" strokeWidth={1} fillOpacity={0.93} />
      {lines.map((line, i) => (
        <text key={i} x={bx + padX} y={by + padY + (i + 1) * lineH - 2}
          fill="#fbbf24" fontSize={11} fontFamily="'Courier New', monospace">
          {line}
        </text>
      ))}
      {/* Leader dashed line */}
      <line x1={leaderX1} y1={leaderY1} x2={leaderX2} y2={leaderY2}
        stroke="#d97706" strokeWidth={0.8} strokeDasharray="2 2" />
      <text x={cjTextX} y={cjTextY} fill="#d97706" fontSize={10} fontWeight="600"
        textAnchor={flipX ? "end" : "start"}>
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
  const hasP = d.P_GPa != null;
  const hasD = d.D_m_s != null;
  return (
    <div className="bg-card/95 border border-border/50 rounded-lg px-3 py-2 text-xs shadow-lg">
      {d.V_cm3_g != null && <p className="font-mono text-foreground/80">V = {Number(d.V_cm3_g).toFixed(4)} cm³/g</p>}
      {hasP && <p className="font-mono text-orange-400">P = {Number(d.P_GPa).toFixed(3)} GPa</p>}
      {hasD && <p className="font-mono text-blue-400">D = {Math.round(d.D_m_s)} m/s</p>}
      {d.T_K != null && <p className="font-mono text-sky-400">T = {Math.round(d.T_K)} K</p>}
      {d.U_s_m_s != null && <p className="font-mono text-muted-foreground/60">U_s = {Math.round(d.U_s_m_s)} m/s</p>}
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

  // CJ row: last hugoniot row, or first isentrope row (is_cj flag)
  const cjRow = hugoniot[hugoniot.length - 1] ?? null;
  const V0 = 1 / rho_g_cm3;
  const V_CJ = cjRow?.V_cm3_g ?? isentrope[0]?.V_cm3_g ?? V0 * 0.75;

  // ── Series data ──────────────────────────────────────────────────────────

  // Hugoniot scatter dots (left P-axis) — exclude last row (CJ), rendered separately
  const hugScatter = hugoniot
    .filter((_r, i) => i < hugoniot.length - 1)
    .map(r => ({
      V_cm3_g: r.V_cm3_g,
      P_GPa:   r.P_GPa,
      T_K:     r.T_K,
      U_s_m_s: r.U_s_m_s,
    }));

  // Isentrope line (left P-axis)
  const isoLine = isentrope.map(r => ({
    V_cm3_g: r.V_cm3_g,
    P_GPa:   r.P_GPa,
    T_K:     r.T_K,
  }));

  // Rayleigh line (right D-axis): straight from (V₀, 0) to (V_CJ, D_CJ)
  // Binding to the right axis shows D as a function of position along the Rayleigh line
  const rayleighDData: { V_cm3_g: number; D_m_s: number }[] = [
    { V_cm3_g: V0,   D_m_s: 0         },
    { V_cm3_g: V_CJ, D_m_s: D_m_per_s },
  ];

  // ── Axis domains ─────────────────────────────────────────────────────────
  const allV = [V0, ...hugoniot.map(r => r.V_cm3_g), ...isentrope.map(r => r.V_cm3_g)];
  const allP = [0, ...hugoniot.map(r => r.P_GPa), ...isentrope.map(r => r.P_GPa)];
  const vMin = parseFloat((Math.max(0.05, Math.min(...allV) * 0.97)).toFixed(4));
  const vMax = parseFloat((Math.max(...allV) * 1.02).toFixed(4));
  const pMax = parseFloat((Math.max(...allP) * 1.18).toFixed(3));

  // Right D-axis is co-scaled so D_CJ sits at the same visual height as P_CJ
  const D_max_right = P_cj_GPa > 0
    ? parseFloat((D_m_per_s * pMax / P_cj_GPa).toFixed(0))
    : D_m_per_s * 1.5;

  // CJ label horizontal placement: flip to the left of the marker when the
  // CJ point sits near the right edge of the plotted V range, so the box
  // never runs off the right side of the chart.
  const V_CJ_frac = (V_CJ - vMin) / Math.max(vMax - vMin, 1e-9);
  const cjLabelFlipX = V_CJ_frac > 0.72;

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

      <ResponsiveContainer width="100%" height={330}>
        <ComposedChart margin={CHART_MARGIN}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />

          {/* Shared X-axis: specific volume V (cm³/g) */}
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

          {/* Left Y-axis: P (GPa) — for Hugoniot scatter and isentrope */}
          <YAxis
            yAxisId="left"
            orientation="left"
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

          {/* Right Y-axis: D (m/s) — for Rayleigh line
              Co-scaled so D_CJ aligns visually with P_CJ on the left axis. */}
          <YAxis
            yAxisId="right"
            orientation="right"
            dataKey="D_m_s"
            type="number"
            domain={[0, D_max_right]}
            tick={{ ...tickStyle, fill: "#60a5fa" }}
            tickCount={7}
            tickFormatter={(v: number) => Math.round(v).toLocaleString()}
            width={58}
            label={{
              value: "D, m/s",
              angle: 90,
              position: "insideRight",
              offset: -4,
              fontSize: 11,
              fill: "#60a5fa",
            }}
            allowDataOverflow
          />

          <ReTooltip content={<PVTooltip />} />

          <Legend
            verticalAlign="top"
            align="right"
            wrapperStyle={{ fontSize: 10, paddingBottom: 4 }}
            formatter={(name: string) =>
              name === "hugScatter" ? "Hugoniot states (P)"
              : name === "rayleigh"   ? "Rayleigh line (D)"
              : name === "isentrope"  ? "Expansion isentrope (P)"
              : name
            }
          />

          {/* Dashed CJ crosshairs */}
          {cjRow && (
            <>
              <ReferenceLine x={V_CJ}
                stroke="#d97706" strokeDasharray="5 3" strokeWidth={1} strokeOpacity={0.55} />
              <ReferenceLine yAxisId="left" y={P_cj_GPa}
                stroke="#d97706" strokeDasharray="5 3" strokeWidth={1} strokeOpacity={0.55} />
            </>
          )}

          {/* Rayleigh line → RIGHT D-axis (diagonal from V₀,D=0 to V_CJ,D=D_CJ) */}
          <Line
            yAxisId="right"
            name="rayleigh"
            data={rayleighDData}
            dataKey="D_m_s"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
            legendType="line"
            connectNulls
          />

          {/* Expansion isentrope → LEFT P-axis (cyan dashed) */}
          {isoLine.length > 0 && (
            <Line
              yAxisId="left"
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

          {/* Hugoniot scatter dots → LEFT P-axis (orange) */}
          {hugScatter.length > 0 && (
            <Scatter
              yAxisId="left"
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

          {/* CJ point: amber square + annotation, anchored to LEFT axis */}
          {cjRow && (
            <ReferenceDot
              yAxisId="left"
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
                  flipX={cjLabelFlipX}
                />
              }
            />
          )}

          {/* V₀ initial-state reference dot */}
          <ReferenceDot
            yAxisId="left"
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
        Orange dots: BKW-EOS Rayleigh-line states (P, left axis).
        Blue line: Hugoniot / Rayleigh line (D vs V, right axis) — from initial state (D=0) to CJ point (D=D_CJ).
        Cyan dashes: {isJwl ? "JWL principal" : "γ-law"} expansion isentrope (P, left axis).
        Dashed crosshairs mark the CJ point; right axis is co-scaled so D_CJ aligns with P_CJ.
      </p>
    </div>
  );
}
