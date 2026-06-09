export const CHART_COLORS = {
  isp:      "#2563eb",
  cstar:    "#0d9488",
  tf:       "#d97706",
  burnRate: "#e11d48",
  eps:      "#059669",
  pc:       "#7c3aed",
} as const;

export const CHART_ANNOTATION_COLORS = {
  optimal:       "hsl(142 71% 45%)",
  optimalSubtle: "hsl(142 71% 45% / 0.7)",
  optimalMuted:  "hsl(142 71% 45% / 0.8)",
  danger:        "hsl(0 72% 51%)",
  medium:        "hsl(38 92% 50%)",
} as const;

export const CHART_REF_CURVE_COLORS = {
  blue:   "hsl(217 91% 60%)",
  violet: "hsl(270 90% 65%)",
  red:    "hsl(0 84% 60%)",
  teal:   "hsl(180 60% 45%)",
  orange: "hsl(30 95% 55%)",
  pink:   "hsl(300 60% 55%)",
} as const;

export type ChartColors = typeof CHART_COLORS;
export type ChartAnnotationColors = typeof CHART_ANNOTATION_COLORS;
export type ChartRefCurveColors = typeof CHART_REF_CURVE_COLORS;
