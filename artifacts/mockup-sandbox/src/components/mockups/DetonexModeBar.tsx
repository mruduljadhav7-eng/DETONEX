export default function DetonexModeBar() {
  return (
    <div style={{ width: 900, background: "#0f1117", fontFamily: "system-ui, sans-serif", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* Toolbar top strip */}
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 2 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 13, marginRight: 14, letterSpacing: 1 }}>DETONEX</span>
        {["New","Open","Save","Print","Run","Compare","Export","Lab","Database"].map((b) => (
          <button key={b} style={{ background: b === "Run" ? "#C8A84B" : "#1e2535", color: b === "Run" ? "#0f1117" : "#9aaccc", border: "none", borderRadius: 4, padding: "3px 10px", fontSize: 11, fontWeight: b === "Run" ? 700 : 500, cursor: "pointer" }}>{b}</button>
        ))}
      </div>
      {/* MODE bar - highlighted focus */}
      <div style={{ padding: "24px 32px", background: "#0f1117", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ color: "#4a5568", fontSize: 11, textTransform: "uppercase", letterSpacing: 2 }}>MODE SELECTION</div>
        <div style={{ display: "flex", gap: 0, border: "1px solid #1e2535", borderRadius: 8, overflow: "hidden", width: "fit-content" }}>
          <div style={{ padding: "12px 36px", background: "transparent", color: "#4a5568", fontSize: 14, fontWeight: 500, cursor: "pointer", borderRight: "1px solid #1e2535" }}>Simple</div>
          <div style={{ padding: "12px 36px", background: "#C8A84B", color: "#0f1117", fontSize: 14, fontWeight: 700, cursor: "pointer", borderRight: "1px solid #1e2535" }}>Advanced</div>
          <div style={{ padding: "12px 36px", background: "transparent", color: "#4a5568", fontSize: 14, fontWeight: 500, cursor: "pointer" }}>Expert</div>
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: 8 }}>
          <div style={{ flex: 1, background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "14px 16px" }}>
            <div style={{ color: "#6b7a99", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Simple</div>
            <div style={{ color: "#4a5568", fontSize: 11 }}>Guided workflow, curated inputs. Best for initial screening.</div>
          </div>
          <div style={{ flex: 1, background: "#1a2235", border: "1px solid #C8A84B55", borderRadius: 6, padding: "14px 16px" }}>
            <div style={{ color: "#C8A84B", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Advanced ← Active</div>
            <div style={{ color: "#9aaccc", fontSize: 11 }}>Full physics settings exposed. Recommended starting point.</div>
          </div>
          <div style={{ flex: 1, background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "14px 16px" }}>
            <div style={{ color: "#6b7a99", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Expert</div>
            <div style={{ color: "#4a5568", fontSize: 11 }}>All parameters unlocked, including calibration coefficients.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
