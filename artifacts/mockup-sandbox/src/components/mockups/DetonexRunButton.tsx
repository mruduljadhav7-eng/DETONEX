export default function DetonexRunButton() {
  const tbBtns = ["New","Open","Save","Print","Run","Compare","Export","Lab","Database"];
  return (
    <div style={{ width: 760, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      {/* Toolbar with Run highlighted */}
      <div style={{ height: 44, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 12px", gap: 2 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 13, marginRight: 14, letterSpacing: 1 }}>DETONEX</span>
        {tbBtns.map((b) => (
          <button key={b} style={{
            background: b === "Run" ? "#C8A84B" : "#1e2535",
            color: b === "Run" ? "#0f1117" : "#9aaccc",
            border: b === "Run" ? "2px solid #C8A84B" : "1px solid transparent",
            borderRadius: 4,
            padding: "5px 12px",
            fontSize: 12,
            fontWeight: b === "Run" ? 800 : 500,
            cursor: "pointer",
            transform: b === "Run" ? "scale(1.08)" : "none",
            boxShadow: b === "Run" ? "0 0 12px #C8A84B66" : "none",
          }}>{b}</button>
        ))}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e" }} />
          <span style={{ color: "#4a5568", fontSize: 11 }}>Engine ready</span>
        </div>
      </div>
      {/* Pre-run checklist */}
      <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 2 }}>RUN SIMULATION — Step 8</div>
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1, marginBottom: 2 }}>Pre-run checklist</div>
            {[
              { label: "Platform tile selected", done: true },
              { label: "Design objective chosen", done: true },
              { label: "Status bar shows Engine ready", done: true },
            ].map((item) => (
              <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 10, background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "9px 12px" }}>
                <div style={{ width: 20, height: 20, borderRadius: 4, background: item.done ? "#C8A84B" : "#1e2535", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  {item.done && <span style={{ color: "#0f1117", fontSize: 12, fontWeight: 800 }}>✓</span>}
                </div>
                <span style={{ color: item.done ? "#9aaccc" : "#4a5568", fontSize: 12 }}>{item.label}</span>
              </div>
            ))}
          </div>
          <div style={{ width: 240, display: "flex", flexDirection: "column", gap: 10, alignItems: "center", justifyContent: "center" }}>
            <div style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>Or click below</div>
            <button style={{
              width: "100%",
              background: "#C8A84B",
              color: "#0f1117",
              border: "none",
              borderRadius: 8,
              padding: "16px",
              fontWeight: 800,
              fontSize: 15,
              cursor: "pointer",
              letterSpacing: 0.5,
              boxShadow: "0 0 20px #C8A84B44",
            }}>Generate Formulations</button>
            <p style={{ color: "#4a5568", fontSize: 10, textAlign: "center", margin: 0 }}>Simulation typically completes in 15–45 seconds depending on complexity.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
