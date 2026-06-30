export default function DetonexResultsSensitivity() {
  const metrics = [
    { label: "Impact", value: "12 J", sub: "Drop-hammer (BAM)", safe: false },
    { label: "Friction", value: "240 N", sub: "BAM friction (N)", safe: true },
    { label: "ESD", value: "0.36 J", sub: "Electrostatic (J)", safe: false },
    { label: "UN Class", value: "1.1D", sub: "Transport cat.", safe: false },
  ];
  return (
    <div style={{ width: 660, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 8 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 12, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ color: "#4a5568", fontSize: 11 }}>Results / Sensitivity / Candidate A</span>
      </div>
      <div style={{ padding: "14px 16px", display: "flex", gap: 14 }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {metrics.map(m => (
              <div key={m.label} style={{ background: "#141820", border: `1px solid ${m.safe?"#22c55e33":"#1e2535"}`, borderRadius: 6, padding: "12px 14px" }}>
                <div style={{ color: "#6b7a99", fontSize: 11, fontWeight: 600 }}>{m.label}</div>
                <div style={{ color: "#F8F7F4", fontSize: 22, fontWeight: 800, margin: "4px 0 2px" }}>{m.value}</div>
                <div style={{ color: "#4a5568", fontSize: 9 }}>{m.sub}</div>
              </div>
            ))}
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "10px 12px" }}>
            <div style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>Comparative rating</div>
            {[["Impact (J)","12","↑ Less sensitive than RDX-only"],["Friction (N)","240","↑ Good — well above 60 N threshold"],["ESD (J)","0.36","↓ Moderately sensitive to discharge"]].map(([k,v,note]) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", borderBottom: "1px solid #1e2535" }}>
                <div style={{ width: 70, color: "#9aaccc", fontSize: 11, fontWeight: 600 }}>{k}</div>
                <div style={{ width: 40, color: "#C8A84B", fontSize: 12, fontWeight: 700 }}>{v}</div>
                <div style={{ color: "#4a5568", fontSize: 10 }}>{note}</div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ width: 160, display: "flex", flexDirection: "column", gap: 8, justifyContent: "flex-start", paddingTop: 4 }}>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "12px 10px" }}>
            <div style={{ color: "#C8A84B", fontSize: 11, fontWeight: 700, marginBottom: 4 }}>Higher = safer</div>
            <div style={{ color: "#7a8ba8", fontSize: 10, lineHeight: 1.4 }}>More energy required to initiate. Impact J and Friction N — higher is better.</div>
          </div>
          <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 5, padding: "8px 10px" }}>
            <div style={{ color: "#6b7a99", fontSize: 9 }}>Standards</div>
            <div style={{ color: "#9aaccc", fontSize: 10, marginTop: 3 }}>BAM Federal Institute · UN Manual of Tests</div>
          </div>
        </div>
      </div>
    </div>
  );
}
