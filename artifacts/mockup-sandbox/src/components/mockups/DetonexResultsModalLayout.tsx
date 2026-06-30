export default function DetonexResultsModalLayout() {
  const tabs = ["Overview","Rocket Perf.","Interior Bal.","Detonation","Stability","Sensitivity"];
  return (
    <div style={{ width: 900, height: 560, background: "#0f1117", fontFamily: "system-ui, sans-serif", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* Modal header */}
      <div style={{ height: 44, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 12 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 13, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ color: "#4a5568", fontSize: 12 }}>/ Results</span>
        <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          {["Export","Print","Close"].map(b => (
            <button key={b} style={{ background: "#1e2535", color: "#9aaccc", border: "none", borderRadius: 4, padding: "4px 10px", fontSize: 11, cursor: "pointer" }}>{b}</button>
          ))}
        </div>
      </div>
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* Left sidebar */}
        <div style={{ width: 200, background: "#0a0e14", borderRight: "1px solid #1e2535", display: "flex", flexDirection: "column", padding: "14px 0", gap: 0 }}>
          <div style={{ padding: "0 12px 10px", color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>Result Tabs</div>
          {tabs.map((t, i) => (
            <div key={t} style={{
              padding: "9px 14px",
              color: i === 0 ? "#C8A84B" : "#6b7a99",
              fontSize: 12,
              background: i === 0 ? "#141820" : "transparent",
              borderLeft: i === 0 ? "2px solid #C8A84B" : "2px solid transparent",
              cursor: "pointer",
            }}>{t}</div>
          ))}
          <div style={{ marginTop: 16, padding: "0 12px 8px", color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>Candidates</div>
          <div style={{ display: "flex", gap: 8, padding: "0 12px" }}>
            {["A","B","C"].map((c, i) => (
              <div key={c} style={{
                flex: 1, padding: "7px 4px", borderRadius: 5, textAlign: "center",
                background: i === 0 ? "#C8A84B" : "#1e2535",
                color: i === 0 ? "#0f1117" : "rgba(200,168,75,0.4)",
                fontWeight: 700, fontSize: 14, cursor: "pointer",
                border: i !== 0 ? "1px solid rgba(200,168,75,0.2)" : "none",
              }}>{c}</div>
            ))}
          </div>
        </div>
        {/* Right content panel */}
        <div style={{ flex: 1, padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>Overview — Candidate A</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            {[["Isp","s","265","Specific impulse"],["Density","g/cm³","1.72","Loaded"],["Flame Temp.","K","3240","Adiabatic"]].map(([k, u, v, d]) => (
              <div key={k} style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "12px 14px" }}>
                <div style={{ color: "#C8A84B", fontSize: 11, fontWeight: 700 }}>{k}</div>
                <div style={{ color: "#F8F7F4", fontSize: 22, fontWeight: 800, margin: "4px 0 2px" }}>{v}</div>
                <div style={{ color: "#4a5568", fontSize: 10 }}>{u} · {d}</div>
              </div>
            ))}
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "12px 14px" }}>
            <div style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Ingredient composition</div>
            {[["RDX","76.0%"],["Paraffin Wax","5.0%"],["Polystyrene","12.0%"],["DOA Plasticizer","7.0%"]].map(([n, p]) => (
              <div key={n} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", borderBottom: "1px solid #1e2535" }}>
                <span style={{ color: "#9aaccc", fontSize: 12 }}>{n}</span>
                <span style={{ color: "#C8A84B", fontSize: 12, fontWeight: 600 }}>{p}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
