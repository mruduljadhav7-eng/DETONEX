export default function DetonexMain() {
  const platforms = [
    { label: "Small Arms", icon: "⬡" },
    { label: "Artillery", icon: "⬡" },
    { label: "Rocket Motor", icon: "⬡" },
    { label: "Missile", icon: "⬡" },
    { label: "Mortar", icon: "⬡" },
    { label: "Gas Generator", icon: "⬡" },
    { label: "Pyrotechnic", icon: "⬡" },
  ];
  const tbBtns = ["New","Open","Save","Print","Run","Compare","Export","Lab","Database"];
  return (
    <div style={{ width: 1280, height: 800, background: "#0f1117", fontFamily: "system-ui, sans-serif", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* Toolbar */}
      <div style={{ height: 44, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 12px", gap: 2, flexShrink: 0 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 14, marginRight: 16, letterSpacing: 1 }}>DETONEX</span>
        {tbBtns.map((b) => (
          <button key={b} style={{ background: b === "Run" ? "#C8A84B" : "#1e2535", color: b === "Run" ? "#0f1117" : "#9aaccc", border: "none", borderRadius: 4, padding: "4px 12px", fontSize: 12, fontWeight: b === "Run" ? 700 : 500, cursor: "pointer" }}>{b}</button>
        ))}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e" }} />
          <span style={{ color: "#4a5568", fontSize: 11 }}>Engine ready</span>
        </div>
      </div>
      {/* MODE bar */}
      <div style={{ height: 36, background: "#10151e", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 4, flexShrink: 0 }}>
        <span style={{ color: "#4a5568", fontSize: 11, marginRight: 8, textTransform: "uppercase", letterSpacing: 1 }}>MODE</span>
        {["Simple","Advanced","Expert"].map((m, i) => (
          <div key={m} style={{ padding: "4px 18px", borderRadius: 4, background: i === 1 ? "#C8A84B" : "transparent", color: i === 1 ? "#0f1117" : "#4a5568", fontSize: 12, fontWeight: i === 1 ? 700 : 500, cursor: "pointer", border: i !== 1 ? "1px solid #1e2535" : "none" }}>{m}</div>
        ))}
      </div>
      {/* Main body */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* Left: Platform grid */}
        <div style={{ width: 260, borderRight: "1px solid #1e2535", padding: 16, display: "flex", flexDirection: "column", gap: 8, flexShrink: 0 }}>
          <div style={{ color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>PLATFORM</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {platforms.map((p, i) => (
              <div key={p.label} style={{ background: i === 0 ? "#1e2a3a" : "#141820", border: `1px solid ${i === 0 ? "#C8A84B" : "#1e2535"}`, borderRadius: 6, padding: "12px 8px", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, cursor: "pointer" }}>
                <div style={{ width: 28, height: 28, borderRadius: 4, background: i === 0 ? "#C8A84B22" : "#1e2535", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <div style={{ width: 14, height: 14, background: i === 0 ? "#C8A84B" : "#2d3a4a", borderRadius: 2 }} />
                </div>
                <span style={{ color: i === 0 ? "#C8A84B" : "#6b7a99", fontSize: 10, textAlign: "center", fontWeight: i === 0 ? 700 : 400 }}>{p.label}</span>
              </div>
            ))}
          </div>
        </div>
        {/* Right: Form */}
        <div style={{ flex: 1, padding: "16px 24px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>Design Objective</label>
            <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "8px 12px", color: "#9aaccc", fontSize: 13, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Maximum Isp</span><span style={{ color: "#4a5568" }}>▾</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>Constraints</label>
            <textarea readOnly value="No lead compounds; Isp ≥ 250 s" style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "8px 12px", color: "#9aaccc", fontSize: 12, height: 64, resize: "none", fontFamily: "system-ui" }} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>Additional Notes</label>
            <textarea readOnly value="Target operating temp: -40 to +60 °C" style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "8px 12px", color: "#9aaccc", fontSize: 12, height: 56, resize: "none", fontFamily: "system-ui" }} />
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}>
            <span style={{ color: "#6b7a99", fontSize: 12 }}>Existing Composition</span>
            <span style={{ color: "#4a5568", fontSize: 14 }}>›</span>
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}>
            <span style={{ color: "#6b7a99", fontSize: 12 }}>Advanced Physics Settings</span>
            <span style={{ color: "#4a5568", fontSize: 14 }}>›</span>
          </div>
          <button style={{ marginTop: "auto", background: "#C8A84B", color: "#0f1117", border: "none", borderRadius: 6, padding: "12px", fontWeight: 700, fontSize: 14, cursor: "pointer", letterSpacing: 0.5 }}>Generate Formulations</button>
        </div>
      </div>
    </div>
  );
}
