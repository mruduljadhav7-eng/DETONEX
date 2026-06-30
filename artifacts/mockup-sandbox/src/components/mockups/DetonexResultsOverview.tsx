export default function DetonexResultsOverview() {
  return (
    <div style={{ width: 720, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 8 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 12, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ color: "#4a5568", fontSize: 11 }}>Results / Overview / Candidate A</span>
        <div style={{ marginLeft: "auto", background: "#C8A84B", color: "#0f1117", padding: "2px 10px", borderRadius: 3, fontSize: 10, fontWeight: 700 }}>A</div>
      </div>
      <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
          {[["Isp","265 s","Specific impulse"],["Density","1.72 g/cm³","Loaded density"],["Flame Temp.","3,240 K","Adiabatic flame"]].map(([k,v,d]) => (
            <div key={k} style={{ background: "#141820", border: "1px solid #C8A84B33", borderRadius: 6, padding: "12px 12px", textAlign: "center" }}>
              <div style={{ color: "#C8A84B", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>{k}</div>
              <div style={{ color: "#F8F7F4", fontSize: 20, fontWeight: 800 }}>{v}</div>
              <div style={{ color: "#4a5568", fontSize: 10, marginTop: 2 }}>{d}</div>
            </div>
          ))}
        </div>
        <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "12px 14px" }}>
          <div style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Ingredient mass fractions</div>
          {[["RDX","76.0%"],["Paraffin Wax","5.0%"],["Polystyrene","12.0%"],["DOA Plasticizer","7.0%"]].map(([n, p]) => (
            <div key={n} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 0", borderBottom: "1px solid #1e2535" }}>
              <span style={{ color: "#9aaccc", fontSize: 12 }}>{n}</span>
              <span style={{ color: "#C8A84B", fontSize: 12, fontWeight: 600 }}>{p}</span>
            </div>
          ))}
        </div>
        <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "10px 14px" }}>
          <div style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>AI reasoning</div>
          <div style={{ color: "#7a8ba8", fontSize: 11, lineHeight: 1.5 }}>RDX-based composition selected for high brisance and reliable detonation velocity. Wax binder chosen for processability. Oxygen balance −51 % — within acceptable range for the target VoD objective.</div>
        </div>
      </div>
    </div>
  );
}
