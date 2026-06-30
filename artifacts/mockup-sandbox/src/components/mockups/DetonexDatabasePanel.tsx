export default function DetonexDatabasePanel() {
  const results = [
    { name: "RDX (Cyclonite)", cas: "121-82-4", hf: "70.3", ρ: "1.82", ob: "−21.6", un: "1.1D" },
    { name: "HMX (Octogen)", cas: "2691-41-0", hf: "75.7", ρ: "1.91", ob: "−21.4", un: "1.1D" },
    { name: "PETN", cas: "78-11-5", hf: "−514", ρ: "1.77", ob: "−10.1", un: "1.1D" },
    { name: "TNT", cas: "118-96-7", hf: "−54.4", ρ: "1.65", ob: "−73.9", un: "1.1D" },
    { name: "Ammonium nitrate", cas: "6484-52-2", hf: "−365", ρ: "1.72", ob: "+20.0", un: "5.1" },
  ];
  return (
    <div style={{ width: 860, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 8 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 12, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ color: "#4a5568", fontSize: 11 }}>Database — Material Library</span>
        <div style={{ marginLeft: 12, display: "flex", gap: 4 }}>
          {["Ingredients","Reactions"].map((t,i) => (
            <div key={t} style={{ padding: "3px 12px", borderRadius: 4, background: i===0?"#C8A84B":"transparent", color: i===0?"#0f1117":"#4a5568", fontSize: 11, fontWeight: i===0?700:400, cursor: "pointer", border: i!==0?"1px solid #1e2535":"none" }}>{t}</div>
          ))}
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 16 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ color: "#C8A84B", fontSize: 16, fontWeight: 800 }}>2,001</div>
            <div style={{ color: "#4a5568", fontSize: 9 }}>Ingredients</div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ color: "#C8A84B", fontSize: 16, fontWeight: 800 }}>525</div>
            <div style={{ color: "#4a5568", fontSize: 9 }}>Reactions</div>
          </div>
        </div>
      </div>
      <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
        {/* Search bar */}
        <div style={{ background: "#141820", border: "1px solid #C8A84B44", borderRadius: 6, padding: "7px 12px", display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ color: "#4a5568", fontSize: 13 }}>🔍</span>
          <span style={{ color: "#9aaccc", fontSize: 12 }}>rdx</span>
          <span style={{ color: "#4a5568", fontSize: 11, marginLeft: "auto" }}>Search by name, CAS, or UN class</span>
        </div>
        {/* Table */}
        <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, overflow: "hidden" }}>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 0.7fr 0.7fr 0.8fr 0.7fr", background: "#0a0e14", borderBottom: "1px solid #1e2535", padding: "8px 12px" }}>
            {["Ingredient","CAS","ΔHf° kJ/mol","ρ g/cm³","OB %","UN Cls"].map(h => (
              <div key={h} style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5 }}>{h}</div>
            ))}
          </div>
          {results.map((r, i) => (
            <div key={r.name} style={{
              display: "grid", gridTemplateColumns: "2fr 1fr 0.7fr 0.7fr 0.8fr 0.7fr",
              padding: "8px 12px",
              background: i === 0 ? "#1a2235" : "transparent",
              borderBottom: i < results.length-1 ? "1px solid #1e2535" : "none",
            }}>
              <div style={{ color: i===0?"#C8A84B":"#9aaccc", fontSize: 12, fontWeight: i===0?700:400 }}>{r.name}</div>
              <div style={{ color: "#6b7a99", fontSize: 11, fontFamily: "monospace" }}>{r.cas}</div>
              <div style={{ color: "#7a8ba8", fontSize: 11, fontFamily: "monospace" }}>{r.hf}</div>
              <div style={{ color: "#7a8ba8", fontSize: 11, fontFamily: "monospace" }}>{r.ρ}</div>
              <div style={{ color: "#7a8ba8", fontSize: 11, fontFamily: "monospace" }}>{r.ob}</div>
              <div style={{ color: "#7a8ba8", fontSize: 11 }}>{r.un}</div>
            </div>
          ))}
        </div>
        <p style={{ color: "#4a5568", fontSize: 10, margin: 0 }}>Click any row to view full thermochemical record and incompatibility flags.</p>
      </div>
    </div>
  );
}
