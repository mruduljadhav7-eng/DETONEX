export default function DetonexPlatformGrid() {
  const platforms = [
    { label: "Small Arms", active: true, desc: "Pistol, rifle, carbine cartridges" },
    { label: "Artillery", active: false, desc: "Field, mortar, howitzer rounds" },
    { label: "Rocket Motor", active: false, desc: "Solid propellant, staged" },
    { label: "Missile", active: false, desc: "Guided munitions, MANPADS" },
    { label: "Mortar", active: false, desc: "Smooth-bore, fin-stabilised" },
    { label: "Gas Generator", active: false, desc: "Airbag, ejection seat, gas lift" },
    { label: "Pyrotechnic", active: false, desc: "Illumination, smoke, delay" },
  ];
  return (
    <div style={{ width: 560, background: "#0f1117", fontFamily: "system-ui, sans-serif", padding: 0 }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px" }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 13, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ marginLeft: 16, color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>/ Platform Selection</span>
      </div>
      <div style={{ padding: "20px 20px" }}>
        <div style={{ color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 2, marginBottom: 14 }}>SELECT PLATFORM — Step 2</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {platforms.map((p) => (
            <div key={p.label} style={{
              background: p.active ? "#1a2d1a" : "#141820",
              border: `1px solid ${p.active ? "#C8A84B" : "#1e2535"}`,
              borderRadius: 8,
              padding: "14px 14px",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 24, height: 24, borderRadius: 4, background: p.active ? "#C8A84B22" : "#1e2535", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <div style={{ width: 10, height: 10, background: p.active ? "#C8A84B" : "#2d3a4a", borderRadius: 2 }} />
                </div>
                <span style={{ color: p.active ? "#C8A84B" : "#7a8ba8", fontSize: 12, fontWeight: p.active ? 700 : 500 }}>{p.label}</span>
                {p.active && <span style={{ marginLeft: "auto", fontSize: 10, color: "#C8A84B", background: "#C8A84B22", padding: "2px 6px", borderRadius: 3 }}>Active</span>}
              </div>
              <div style={{ color: "#4a5568", fontSize: 10 }}>{p.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
