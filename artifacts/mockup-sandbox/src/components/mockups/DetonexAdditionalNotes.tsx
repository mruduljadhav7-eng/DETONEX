export default function DetonexAdditionalNotes() {
  return (
    <div style={{ width: 560, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px" }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 13, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ marginLeft: 16, color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>/ Additional Notes</span>
      </div>
      <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 2, marginBottom: 4 }}>ADDITIONAL NOTES — Step 5 (Optional)</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <label style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>Additional Notes</label>
            <span style={{ color: "#4a5568", fontSize: 10, background: "#141820", border: "1px solid #1e2535", borderRadius: 3, padding: "2px 7px" }}>Optional</span>
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "10px 12px" }}>
            <div style={{ color: "#9aaccc", fontSize: 12, lineHeight: 1.6, fontFamily: "monospace" }}>
              {"Target operating temperature: −40 to +60 °C\nRequired service life: ≥ 10 years\nMIL-STD-1316 compatibility required"}
            </div>
          </div>
          <p style={{ color: "#4a5568", fontSize: 11, margin: 0 }}>Free-form field for deployment context — temperature range, service life, integration constraints, or test standards not captured by the platform or objective selectors.</p>
        </div>
        <div style={{ background: "#141820", border: "1px solid #C8A84B33", borderRadius: 6, padding: "12px 14px", display: "flex", gap: 10, alignItems: "flex-start" }}>
          <div style={{ color: "#C8A84B", fontSize: 16, flexShrink: 0, marginTop: 1 }}>ℹ</div>
          <div>
            <div style={{ color: "#C8A84B", fontSize: 11, fontWeight: 600, marginBottom: 3 }}>This field is optional</div>
            <div style={{ color: "#7a8ba8", fontSize: 11 }}>Additional context improves formulation relevance but is not required to run the simulation.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
