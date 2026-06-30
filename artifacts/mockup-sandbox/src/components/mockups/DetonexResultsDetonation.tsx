export default function DetonexResultsDetonation() {
  return (
    <div style={{ width: 680, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 8 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 12, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ color: "#4a5568", fontSize: 11 }}>Results / Detonation / Candidate A</span>
        <div style={{ marginLeft: "auto", background: "#C8A84B", color: "#0f1117", padding: "2px 10px", borderRadius: 3, fontSize: 10, fontWeight: 700 }}>A</div>
      </div>
      <div style={{ padding: "14px 16px", display: "flex", gap: 14 }}>
        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {[
            ["VoD","7,850 m/s","Detonation velocity","Brisance indicator"],
            ["PCJ","28.4 GPa","CJ pressure","Detonation strength"],
            ["Qdet","5,230 kJ/kg","Heat of detonation","Energy release"],
            ["Gurney","2,640 m/s","(2E)^0.5","Fragmentation"],
          ].map(([k,v,d1,d2]) => (
            <div key={k} style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "10px 12px" }}>
              <div style={{ color: "#C8A84B", fontSize: 18, fontWeight: 800 }}>{k}</div>
              <div style={{ color: "#F8F7F4", fontSize: 16, fontWeight: 700, margin: "4px 0 2px" }}>{v}</div>
              <div style={{ color: "#4a5568", fontSize: 9 }}>{d1}</div>
              <div style={{ color: "#4a5568", fontSize: 9 }}>{d2}</div>
            </div>
          ))}
        </div>
        <div style={{ width: 180, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ background: "#C8A84B", borderRadius: 8, padding: "16px 12px", textAlign: "center" }}>
            <div style={{ color: "#0f1117", fontSize: 11, fontWeight: 700 }}>TNT Equivalent</div>
            <div style={{ color: "#0f1117", fontSize: 28, fontWeight: 800, margin: "4px 0 2px" }}>1.46×</div>
            <div style={{ color: "rgba(26,35,50,0.7)", fontSize: 10 }}>By pressure (PCJ)</div>
            <div style={{ color: "#0f1117", fontSize: 16, fontWeight: 700, marginTop: 8 }}>1.38×</div>
            <div style={{ color: "rgba(26,35,50,0.7)", fontSize: 10 }}>By mass (Qdet)</div>
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "10px 12px" }}>
            <div style={{ color: "#6b7a99", fontSize: 10, fontWeight: 600 }}>EOS Model</div>
            <div style={{ color: "#9aaccc", fontSize: 11, marginTop: 4 }}>BKW equation of state — calibrated α,β,κ,θ coefficients</div>
          </div>
        </div>
      </div>
    </div>
  );
}
