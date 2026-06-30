export default function DetonexResultsRocket() {
  const pts = [
    [0,240],[1,248],[2,253],[3,257],[4,261],[5,263],[6,264],[7,265],[8,265],[9,265],
  ];
  const maxY = 280, minY = 220, w = 480, h = 160;
  const toX = (x: number) => 40 + (x / 9) * (w - 60);
  const toY = (y: number) => h - 16 - ((y - minY) / (maxY - minY)) * (h - 32);
  const d = pts.map(([x,y], i) => `${i===0?'M':'L'}${toX(x)},${toY(y)}`).join(' ');
  return (
    <div style={{ width: 700, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 8 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 12, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ color: "#4a5568", fontSize: 11 }}>Results / Rocket Performance / Candidate A</span>
        <div style={{ marginLeft: "auto", background: "#C8A84B", color: "#0f1117", padding: "2px 10px", borderRadius: 3, fontSize: 10, fontWeight: 700 }}>A</div>
      </div>
      <div style={{ padding: "14px 16px", display: "flex", gap: 14 }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "10px 14px" }}>
            <div style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>Isp vs Chamber Pressure</div>
            <svg width={w} height={h} style={{ display: "block" }}>
              <defs>
                <linearGradient id="ispGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#C8A84B" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#C8A84B" stopOpacity={0} />
                </linearGradient>
              </defs>
              {[240,250,260,270].map(v => (
                <g key={v}>
                  <line x1={40} y1={toY(v)} x2={w-20} y2={toY(v)} stroke="#1e2535" strokeWidth={1} />
                  <text x={34} y={toY(v)+4} textAnchor="end" fill="#4a5568" fontSize={9}>{v}</text>
                </g>
              ))}
              {[0,3,6,9].map(v => (
                <text key={v} x={toX(v)} y={h-2} textAnchor="middle" fill="#4a5568" fontSize={9}>{v*4} MPa</text>
              ))}
              <path d={`${d} L${toX(9)},${h-16} L${toX(0)},${h-16} Z`} fill="url(#ispGrad)" />
              <path d={d} fill="none" stroke="#C8A84B" strokeWidth={2} />
            </svg>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {[["Total Impulse","1,840 N·s"],["Burn Time","2.3 s"],["C* (char. vel.)","1,570 m/s"],["Mass Flow","112 g/s"]].map(([k,v]) => (
              <div key={k} style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 5, padding: "8px 10px" }}>
                <div style={{ color: "#4a5568", fontSize: 10 }}>{k}</div>
                <div style={{ color: "#9aaccc", fontSize: 14, fontWeight: 700, marginTop: 2 }}>{v}</div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ width: 160, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ background: "#141820", border: "1px solid #C8A84B44", borderRadius: 6, padding: "12px 10px", textAlign: "center" }}>
            <div style={{ color: "#C8A84B", fontSize: 11, fontWeight: 700 }}>Isp</div>
            <div style={{ color: "#F8F7F4", fontSize: 26, fontWeight: 800 }}>265 s</div>
            <div style={{ color: "#4a5568", fontSize: 9, marginTop: 2 }}>at 7 MPa</div>
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 5, padding: "8px 10px" }}>
            <div style={{ color: "#4a5568", fontSize: 10 }}>Platform</div>
            <div style={{ color: "#9aaccc", fontSize: 12, fontWeight: 600, marginTop: 2 }}>Rocket Motor</div>
          </div>
        </div>
      </div>
    </div>
  );
}
