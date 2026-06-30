export default function DetonexExistingComposition() {
  const rows = [
    { name: "RDX", cas: "121-82-4", pct: "76.0" },
    { name: "Wax (Paraffin)", cas: "8002-74-2", pct: "5.0" },
    { name: "Polystyrene", cas: "9003-53-6", pct: "12.0" },
    { name: "Di-n-octyl adipate", cas: "123-79-5", pct: "7.0" },
  ];
  return (
    <div style={{ width: 600, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px" }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 13, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ marginLeft: 16, color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>/ Existing Composition</span>
      </div>
      <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 2 }}>EXISTING COMPOSITION — Step 6 (Optional)</div>
        {/* Accordion header - expanded */}
        <div style={{ background: "#141820", border: "1px solid #C8A84B55", borderRadius: 6, overflow: "hidden" }}>
          <div style={{ padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #1e2535" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ color: "#C8A84B", fontSize: 13 }}>▾</span>
              <span style={{ color: "#9aaccc", fontSize: 12, fontWeight: 600 }}>Existing Composition</span>
            </div>
            <span style={{ color: "#C8A84B", fontSize: 10, background: "#C8A84B22", padding: "2px 7px", borderRadius: 3 }}>4 ingredients</span>
          </div>
          <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
            {/* Table header */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 80px 28px", gap: 8, padding: "0 4px" }}>
              <div style={{ color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>Ingredient</div>
              <div style={{ color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>CAS Number</div>
              <div style={{ color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, textAlign: "right" }}>Mass %</div>
              <div />
            </div>
            {rows.map((r) => (
              <div key={r.name} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 80px 28px", gap: 8, background: "#0f1117", borderRadius: 4, padding: "7px 8px", alignItems: "center" }}>
                <div style={{ color: "#9aaccc", fontSize: 12 }}>{r.name}</div>
                <div style={{ color: "#6b7a99", fontSize: 11, fontFamily: "monospace" }}>{r.cas}</div>
                <div style={{ color: "#C8A84B", fontSize: 12, fontWeight: 600, textAlign: "right" }}>{r.pct}%</div>
                <div style={{ color: "#4a5568", fontSize: 14, textAlign: "center", cursor: "pointer" }}>×</div>
              </div>
            ))}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 80px 28px", gap: 8, alignItems: "center" }}>
              <div style={{ color: "#4a5568", fontSize: 11, fontStyle: "italic" }}>+ Add ingredient…</div>
              <div />
              <div style={{ color: "#C8A84B", fontSize: 12, fontWeight: 700, textAlign: "right", borderTop: "1px solid #1e2535", paddingTop: 4 }}>100.0%</div>
              <div />
            </div>
          </div>
        </div>
        <p style={{ color: "#4a5568", fontSize: 11, margin: 0 }}>Enter mass fractions for a known baseline formulation. The AI engine uses it as a reference point when generating new candidates.</p>
      </div>
    </div>
  );
}
