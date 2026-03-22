import {
  AreaChart, Area, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { getGraphSpec } from "@/lib/charGraphs";

interface CharGraphProps {
  abbr: string;
  keyPeaks: string[];
}

export function CharGraph({ abbr, keyPeaks }: CharGraphProps) {
  const spec = getGraphSpec(abbr, keyPeaks);
  if (!spec) return null;

  const { data, xLabel, yLabel, xUnit, yUnit, color, reverseX } = spec;
  const displayData = reverseX ? [...data].reverse() : data;

  const a = abbr.toUpperCase();

  // XRD and Raman look better as vertical bars (spike plot)
  const useBar = a === "XRD" || a === "ED" || a === "ND";
  // MS looks best as a bar chart too
  const useMS = a === "MS" || a === "GC-MS";

  const formatX = (v: number) => {
    if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(1)}k`;
    return `${parseFloat(v.toFixed(1))}`;
  };

  const labelFmt = `${xLabel} (${xUnit})`;
  const yLabelFmt = `${yLabel}${yUnit ? ` (${yUnit})` : ""}`;

  const chartStyle = { fontSize: 9, fill: "#6b7280" };
  const tickProps = { tick: { ...chartStyle, fill: "#6b7280" } };

  const tooltipStyle = {
    contentStyle: {
      background: "#0d1117",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: 8,
      padding: "6px 10px",
      fontSize: 11,
    },
    labelStyle: { color: "#9ca3af", marginBottom: 2 },
    itemStyle: { color },
    cursor: { stroke: "rgba(255,255,255,0.15)" },
  };

  if (useBar || useMS) {
    return (
      <div className="w-full h-36">
        <p className="text-[9px] text-muted-foreground/60 mb-1 text-center">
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

  // For most spectra, use an area chart
  return (
    <div className="w-full h-36">
      <p className="text-[9px] text-muted-foreground/60 mb-1 text-center">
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
