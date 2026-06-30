export default function DetonexDesignObjective() {
  const objectives = [
    "Maximum Isp",
    "Target Muzzle Velocity",
    "Minimum Pressure Peak",
    "Desired Burn Time",
    "Gas Output Volume",
    "Maximum VoD",
    "Minimum Sensitivity",
  ];
  return (
    <div style={{ width: 560, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px" }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 13, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ marginLeft: 16, color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>/ Design Objective</span>
      </div>
      <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 2, marginBottom: 4 }}>DESIGN OBJECTIVE — Step 3</div>
        <label style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>Select Primary Goal</label>
        {/* Closed dropdown showing selected */}
        <div style={{ background: "#141820", border: "1px solid #C8A84B55", borderRadius: 6, padding: "9px 12px", color: "#C8A84B", fontSize: 13, display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
          <span>Maximum Isp</span><span style={{ color: "#C8A84B", fontSize: 11 }}>▾</span>
        </div>
        {/* Dropdown open state */}
        <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, overflow: "hidden", boxShadow: "0 8px 24px #00000066" }}>
          {objectives.map((o, i) => (
            <div key={o} style={{
              padding: "9px 14px",
              color: i === 0 ? "#C8A84B" : "#7a8ba8",
              fontSize: 13,
              background: i === 0 ? "#1a2235" : "transparent",
              borderBottom: i < objectives.length - 1 ? "1px solid #1e2535" : "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}>
              {i === 0 && <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#C8A84B", flexShrink: 0, display: "inline-block" }} />}
              {i !== 0 && <span style={{ width: 6, height: 6, borderRadius: "50%", background: "transparent", flexShrink: 0, display: "inline-block" }} />}
              {o}
            </div>
          ))}
        </div>
        <p style={{ color: "#4a5568", fontSize: 11, margin: 0 }}>The selected objective focuses the AI formulation search on your primary requirement.</p>
      </div>
    </div>
  );
}
