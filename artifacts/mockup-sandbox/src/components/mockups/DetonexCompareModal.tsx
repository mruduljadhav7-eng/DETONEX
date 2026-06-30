export default function DetonexCompareModal() {
  const rows = [
    ["Isp (s)","265","248","A"],
    ["VoD (m/s)","7,850","7,610","A"],
    ["PCJ (GPa)","28.4","26.1","A"],
    ["Impact (J)","12","18","B"],
    ["Friction (N)","240","310","B"],
    ["ESD (J)","0.36","0.42","A"],
    ["Shelf Life (yr)","12+","15+","B"],
    ["UN Class","1.1D","1.1D","—"],
  ];
  return (
    <div style={{ width: 820, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 8 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 12, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ color: "#4a5568", fontSize: 11 }}>Compare Tool — Candidate A vs Candidate B</span>
        <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          <button style={{ background: "#1e2535", color: "#9aaccc", border: "none", borderRadius: 4, padding: "4px 10px", fontSize: 11, cursor: "pointer" }}>Export</button>
          <button style={{ background: "#1e2535", color: "#9aaccc", border: "none", borderRadius: 4, padding: "4px 10px", fontSize: 11, cursor: "pointer" }}>Close</button>
        </div>
      </div>
      <div style={{ padding: "14px 16px", display: "flex", gap: 14 }}>
        <div style={{ flex: 1, background: "#141820", border: "1px solid #1e2535", borderRadius: 6, overflow: "hidden" }}>
          {/* Header row */}
          <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", background: "#0a0e14", borderBottom: "1px solid #1e2535" }}>
            <div style={{ padding: "10px 14px", color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>Metric</div>
            <div style={{ padding: "10px 14px", color: "#C8A84B", fontSize: 12, fontWeight: 700, textAlign: "center" }}>A</div>
            <div style={{ padding: "10px 14px", color: "#9aaccc", fontSize: 12, fontWeight: 700, textAlign: "center" }}>B</div>
          </div>
          {rows.map(([metric, a, b, winner]) => (
            <div key={metric} style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", borderBottom: "1px solid #1e2535" }}>
              <div style={{ padding: "8px 14px", color: "#6b7a99", fontSize: 12 }}>{metric}</div>
              <div style={{
                padding: "8px 14px", textAlign: "center",
                background: winner === "A" ? "#C8A84B22" : "transparent",
                color: winner === "A" ? "#C8A84B" : "#4a5568",
                fontSize: 12, fontWeight: winner === "A" ? 700 : 400,
              }}>{a}</div>
              <div style={{
                padding: "8px 14px", textAlign: "center",
                background: winner === "B" ? "#9aaccc22" : "transparent",
                color: winner === "B" ? "#9aaccc" : "#4a5568",
                fontSize: 12, fontWeight: winner === "B" ? 700 : 400,
              }}>{b}</div>
            </div>
          ))}
        </div>
        <div style={{ width: 200, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "12px 12px" }}>
            <div style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>Summary</div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ color: "#C8A84B", fontSize: 12, fontWeight: 700 }}>A wins</span>
              <span style={{ color: "#9aaccc", fontSize: 12 }}>5 metrics</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#9aaccc", fontSize: 12, fontWeight: 700 }}>B wins</span>
              <span style={{ color: "#9aaccc", fontSize: 12 }}>2 metrics</span>
            </div>
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 5, padding: "8px 10px" }}>
            <div style={{ color: "#6b7a99", fontSize: 9 }}>Access</div>
            <div style={{ color: "#9aaccc", fontSize: 10, marginTop: 3 }}>Compare button in the toolbar — available after a simulation run</div>
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 5, padding: "8px 10px" }}>
            <div style={{ color: "#6b7a99", fontSize: 9 }}>Highlighted cell</div>
            <div style={{ color: "#9aaccc", fontSize: 10, marginTop: 3 }}>Indicates which candidate wins each metric</div>
          </div>
        </div>
      </div>
    </div>
  );
}
