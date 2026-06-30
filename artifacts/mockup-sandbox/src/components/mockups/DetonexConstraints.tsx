export default function DetonexConstraints() {
  return (
    <div style={{ width: 560, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px" }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 13, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ marginLeft: 16, color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>/ Constraints</span>
      </div>
      <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 2, marginBottom: 4 }}>CONSTRAINTS — Step 4</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>Constraints</label>
          <div style={{ background: "#141820", border: "1px solid #C8A84B55", borderRadius: 6, padding: "10px 12px", position: "relative" }}>
            <div style={{ color: "#9aaccc", fontSize: 13, lineHeight: 1.5, fontFamily: "monospace", whiteSpace: "pre-wrap" }}{...{}}>{"No lead compounds; must use solvent-cast process\nIsp ≥ 250 s; no Schedule 1 precursors\nRDX content < 30%"}</div>
            <div style={{ position: "absolute", bottom: 8, right: 10, width: 2, height: 14, background: "#C8A84B", animation: "blink 1s step-end infinite" }} />
          </div>
          <p style={{ color: "#4a5568", fontSize: 11, margin: 0 }}>Plain-text regulatory, material, and process limits. The AI engine treats these as hard constraints during formulation search.</p>
        </div>
        <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>Example constraint strings</div>
          {[
            { type: "Regulatory", text: "No lead compounds; must use solvent-cast process" },
            { type: "Performance floor", text: "Isp ≥ 250 s; no Schedule 1 precursors" },
            { type: "Composition limit", text: "RDX content < 30%; no nitroglycerine" },
          ].map((ex) => (
            <div key={ex.type} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
              <div style={{ width: 3, background: "#C8A84B", borderRadius: 2, alignSelf: "stretch", flexShrink: 0 }} />
              <div>
                <div style={{ color: "#C8A84B", fontSize: 10, fontWeight: 600, marginBottom: 2 }}>{ex.type}</div>
                <div style={{ color: "#7a8ba8", fontSize: 11, fontFamily: "monospace" }}>{ex.text}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
