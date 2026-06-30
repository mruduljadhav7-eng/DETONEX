export default function Slide25Stability() {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 5 of 6</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Stability &amp; Shelf-Life Tab</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 flex flex-col gap-[1.8vh]">
            <p className="font-body text-[2.2vw] mb-[0.5vh]" style={{ color: "#4A5568" }}>Chemical and thermal stability predictions based on Arrhenius kinetics and ingredient compatibility.</p>
            {[
              "Predicted storage life at ambient temperature",
              "Thermal decomposition onset temperature (°C)",
              "Arrhenius activation energy (kJ/mol)",
              "Compatibility flags for ingredient pairs",
              "Recommended storage conditions",
            ].map((t) => (
              <div key={t} className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>{t}</p>
              </div>
            ))}
          </div>

          <div className="w-[34vw] flex-shrink-0 flex flex-col gap-[1vh]">
            <div className="rounded-[0.6vw] overflow-hidden" style={{ border: "1px solid #e2e8f0", background: "#f5f7fa", fontSize: "1.5vw" }}>
              <div style={{ background: "#eef1f5", borderBottom: "1px solid #e2e8f0", padding: "0.8vh 1.2vw", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#2563be", fontWeight: 700 }}>Stability</span>
                <span style={{ color: "#94a3b8", fontSize: "1.2vw" }}>Candidate A</span>
              </div>
              <div style={{ padding: "0.8vh 1.2vw" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.7vw", marginBottom: "0.8vh" }}>
                  {[["Storage life","18 years"],["Decomp. onset","182 °C"],["Activation energy","124 kJ/mol"],["Condition","Cool, dry, dark"]].map(([k,v]) => (
                    <div key={k} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.4vw", padding: "0.6vh 0.8vw" }}>
                      <p style={{ color: "#94a3b8", fontSize: "1.1vw" }}>{k}</p>
                      <p style={{ color: "#0f172a", fontWeight: 700, fontSize: "1.5vw" }}>{v}</p>
                    </div>
                  ))}
                </div>
                <p style={{ color: "#64748b", fontSize: "1.1vw", marginBottom: "0.4vh" }}>Pairwise compatibility</p>
                <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.4vw", padding: "0.5vh 0.8vw" }}>
                  {[["RDX","Paraffin Wax","✓ Compatible"],["RDX","Polystyrene","✓ Compatible"],["RDX","DOA","✓ Compatible"],["Paraffin Wax","DOA","⚠ Monitor"]].map(([a,b,flag]) => (
                    <div key={a+b} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.4vh 0", borderBottom: "1px solid #f0f4f8", fontSize: "1.2vw" }}>
                      <span style={{ color: "#0f172a" }}>{a} + {b}</span>
                      <span style={{ color: flag.startsWith("✓") ? "#16a34a" : "#f59e0b", fontWeight: 600 }}>{flag}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <p className="font-body text-[1.7vw] text-center" style={{ color: "#4A5568" }}>Shelf life · Decomp. onset · Compatibility matrix</p>
          </div>
        </div>
      </div>
    </div>
  );
}
