export default function Slide14UXComparison() {
  const cx = 50;
  const cy = 50;
  const maxR = 38;

  const axes = [
    { label: "Ease of Use", cos: 0, sin: -1 },
    { label: "Input Flex", cos: 0.951057, sin: -0.309017 },
    { label: "Output Richness", cos: 0.587785, sin: 0.809017 },
    { label: "Workflow Integ.", cos: -0.587785, sin: 0.809017 },
    { label: "Offline Capable", cos: -0.951057, sin: -0.309017 },
  ];

  function pts(scores: number[]) {
    return scores
      .map((v, i) => {
        const r = (v / 10) * maxR;
        return `${(cx + r * axes[i].cos).toFixed(1)},${(cy + r * axes[i].sin).toFixed(1)}`;
      })
      .join(" ");
  }

  function axisEnd(i: number) {
    return { x: cx + maxR * axes[i].cos, y: cy + maxR * axes[i].sin };
  }

  function labelPos(i: number) {
    const r = maxR + 9;
    return { x: cx + r * axes[i].cos, y: cy + r * axes[i].sin };
  }

  const gridRings = [10, 6, 3];

  const series = [
    { name: "Detonex", scores: [9, 10, 10, 9, 10], color: "#C8A84B", opacity: 0.35, stroke: "#C8A84B", sw: 1.0, zOrder: 5 },
    { name: "EXPLO5", scores: [5, 5, 5, 3, 7], color: "#1A2332", opacity: 0.18, stroke: "#1A2332", sw: 0.5, zOrder: 4 },
    { name: "CHEETAH", scores: [2, 4, 4, 2, 6], color: "#6B7280", opacity: 0.15, stroke: "#6B7280", sw: 0.5, zOrder: 3 },
    { name: "ProPEP", scores: [2, 3, 2, 1, 9], color: "#9CA3AF", opacity: 0.12, stroke: "#9CA3AF", sw: 0.5, zOrder: 2 },
    { name: "BurnSim", scores: [8, 3, 3, 3, 8], color: "#D1D5DB", opacity: 0.1, stroke: "#D1D5DB", sw: 0.5, zOrder: 1 },
  ];

  const labelAnchors = ["middle", "start", "start", "end", "end"] as const;
  const labelDy = ["-0.5em", "0.35em", "0.35em", "0.35em", "0.35em"];

  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />

      <div className="relative h-full flex flex-col" style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "4vh", paddingBottom: "3.5vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.6vh" }}>
          Section 3 — Head-to-Head Comparison
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "2.5vh" }}>
          User Experience Radar
        </div>

        <div style={{ display: "flex", flex: 1, gap: "4vw", alignItems: "center" }}>
          {/* Radar chart */}
          <div style={{ flex: "0 0 46vw", height: "62vh" }}>
            <svg viewBox="-15 -15 130 130" style={{ width: "100%", height: "100%" }}>
              {/* Grid rings */}
              {gridRings.map((v) => (
                <polygon
                  key={v}
                  points={pts(axes.map(() => v))}
                  fill="none"
                  stroke="#1A2332"
                  strokeOpacity={0.12}
                  strokeWidth={0.4}
                />
              ))}
              {/* Outer ring */}
              <polygon points={pts(axes.map(() => 10))} fill="none" stroke="#1A2332" strokeOpacity={0.2} strokeWidth={0.5} />

              {/* Axis lines */}
              {axes.map((_, i) => {
                const end = axisEnd(i);
                return (
                  <line
                    key={i}
                    x1={cx}
                    y1={cy}
                    x2={end.x}
                    y2={end.y}
                    stroke="#1A2332"
                    strokeOpacity={0.2}
                    strokeWidth={0.35}
                  />
                );
              })}

              {/* Series polygons — back to front */}
              {[...series].reverse().map((s) => (
                <polygon
                  key={s.name}
                  points={pts(s.scores)}
                  fill={s.color}
                  fillOpacity={s.opacity}
                  stroke={s.stroke}
                  strokeWidth={s.sw}
                  strokeOpacity={0.8}
                />
              ))}

              {/* Axis labels */}
              {axes.map((ax, i) => {
                const lp = labelPos(i);
                return (
                  <text
                    key={i}
                    x={lp.x}
                    y={lp.y}
                    textAnchor={labelAnchors[i]}
                    dy={labelDy[i]}
                    fontSize="4.8"
                    fontWeight="600"
                    fill="#1A2332"
                    fontFamily="var(--font-body-family)"
                  >
                    {ax.label}
                  </text>
                );
              })}

              {/* Center dot */}
              <circle cx={cx} cy={cy} r={0.8} fill="#C8A84B" />
            </svg>
          </div>

          {/* Legend + key callout */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "2.5vh" }}>
            {series.map((s) => (
              <div key={s.name} style={{ display: "flex", alignItems: "center", gap: "1.2vw" }}>
                <div
                  style={{
                    width: "2.4vw",
                    height: "2.4vw",
                    background: s.color,
                    opacity: s.name === "Detonex" ? 1 : 0.55,
                    borderRadius: "0.2vw",
                    flexShrink: 0,
                  }}
                />
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: s.name === "Detonex" ? 700 : 500, color: "#1A2332" }}>
                  {s.name}
                </div>
                <div style={{ marginLeft: "auto", fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: s.name === "Detonex" ? "#C8A84B" : "#4A5568" }}>
                  {s.scores.reduce((a, b) => a + b, 0)}/50
                </div>
              </div>
            ))}

            <div
              style={{
                marginTop: "2vh",
                borderLeft: "0.35vw solid #C8A84B",
                paddingLeft: "1.5vw",
              }}
            >
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 700, color: "#1A2332", lineHeight: 1.35 }}>
                Detonex scores 48/50 — the only platform above 7 on all five axes simultaneously.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
