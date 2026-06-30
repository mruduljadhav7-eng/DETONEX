export default function DetonexCandidatePanel() {
  const cands = [
    { id:"A", active:true, label:"Performance", isp:"265 s", vod:"7,850 m/s", impact:"12 J", note:"Max VoD, high-brisance primary" },
    { id:"B", active:false, label:"Balanced", isp:"248 s", vod:"7,610 m/s", impact:"18 J", note:"Performance/sensitivity trade-off" },
    { id:"C", active:false, label:"Low-sensitivity", isp:"231 s", vod:"6,940 m/s", impact:"28 J", note:"Maximum handling safety margin" },
  ];
  return (
    <div style={{ width: 740, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 8 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 12, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ color: "#4a5568", fontSize: 11 }}>Results / Multiple Candidates</span>
      </div>
      <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>3 candidates generated — click to switch active result set</div>
        <div style={{ display: "flex", gap: 10 }}>
          {cands.map(c => (
            <div key={c.id} style={{
              flex: 1,
              background: c.active ? "#141820" : "#0a0e14",
              border: `1px solid ${c.active ? "#C8A84B" : "#1e2535"}`,
              borderRadius: 8,
              padding: "14px 14px",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 6,
                  background: c.active ? "#C8A84B" : "#1e2535",
                  color: c.active ? "#0f1117" : "rgba(200,168,75,0.4)",
                  fontSize: 20, fontWeight: 800,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>{c.id}</div>
                <div>
                  <div style={{ color: c.active ? "#C8A84B" : "#6b7a99", fontSize: 12, fontWeight: 700 }}>{c.label}</div>
                  <div style={{ color: "#4a5568", fontSize: 9 }}>{c.active ? "Active" : "Click to view"}</div>
                </div>
              </div>
              {[["Isp",c.isp],["VoD",c.vod],["Impact",c.impact]].map(([k,v]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", borderTop: "1px solid #1e2535" }}>
                  <span style={{ color: "#4a5568", fontSize: 11 }}>{k}</span>
                  <span style={{ color: c.active ? "#9aaccc" : "#4a5568", fontSize: 11, fontWeight: 600 }}>{v}</span>
                </div>
              ))}
              <div style={{ marginTop: 8, color: "#4a5568", fontSize: 9, fontStyle: "italic" }}>{c.note}</div>
            </div>
          ))}
        </div>
        <p style={{ color: "#4a5568", fontSize: 11, margin: 0 }}>All six result tabs (Overview, Rocket Perf., IB, Detonation, Stability, Sensitivity) reload when you switch candidates.</p>
      </div>
    </div>
  );
}
