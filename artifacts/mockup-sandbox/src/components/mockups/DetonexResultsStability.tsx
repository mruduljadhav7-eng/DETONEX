export default function DetonexResultsStability() {
  const compat = [["RDX","Wax","✓"],["RDX","PS","✓"],["RDX","DOA","⚠"],["Wax","PS","✓"],["Wax","DOA","✓"],["PS","DOA","✓"]];
  return (
    <div style={{ width: 700, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 8 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 12, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ color: "#4a5568", fontSize: 11 }}>Results / Stability & Shelf-Life / Candidate A</span>
      </div>
      <div style={{ padding: "14px 16px", display: "flex", gap: 14 }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {[
              ["Shelf Life","12+ years","At 25 °C ambient"],
              ["Decomp. Onset","218 °C","Thermal onset"],
              ["Activation Energy","142 kJ/mol","Arrhenius Ea"],
              ["Storage Class","UN 1.1D","Transport cat."],
            ].map(([k,v,d]) => (
              <div key={k} style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 5, padding: "8px 10px" }}>
                <div style={{ color: "#6b7a99", fontSize: 10 }}>{k}</div>
                <div style={{ color: "#C8A84B", fontSize: 16, fontWeight: 700, margin: "3px 0 2px" }}>{v}</div>
                <div style={{ color: "#4a5568", fontSize: 9 }}>{d}</div>
              </div>
            ))}
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "10px 12px" }}>
            <div style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Compatibility matrix</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 4 }}>
              {compat.map(([a,b,s]) => (
                <div key={`${a}-${b}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#0f1117", padding: "4px 8px", borderRadius: 4 }}>
                  <span style={{ color: "#7a8ba8", fontSize: 10 }}>{a}+{b}</span>
                  <span style={{ color: s==="✓"?"#22c55e":"#f59e0b", fontSize: 12, fontWeight: 700 }}>{s}</span>
                </div>
              ))}
            </div>
            <div style={{ color: "#4a5568", fontSize: 9, marginTop: 6 }}>⚠ DOA + RDX: minor compatibility note — monitor at elevated temperature</div>
          </div>
        </div>
        <div style={{ width: 160, display: "flex", flexDirection: "column", gap: 8, justifyContent: "flex-start", paddingTop: 4 }}>
          <div style={{ background: "#141820", border: "1px solid #C8A84B44", borderRadius: 6, padding: "14px 10px", textAlign: "center" }}>
            <div style={{ color: "#C8A84B", fontSize: 11, fontWeight: 700 }}>Shelf Life</div>
            <div style={{ color: "#F8F7F4", fontSize: 28, fontWeight: 800, margin: "4px 0" }}>12+</div>
            <div style={{ color: "#4a5568", fontSize: 10 }}>years</div>
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 5, padding: "8px 10px" }}>
            <div style={{ color: "#4a5568", fontSize: 9 }}>Recommended storage</div>
            <div style={{ color: "#9aaccc", fontSize: 11, marginTop: 3 }}>Cool, dry, below 35 °C</div>
          </div>
        </div>
      </div>
    </div>
  );
}
