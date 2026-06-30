export default function Slide20OverviewTab() {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 1 of 6</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Overview Tab</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 flex flex-col gap-[2vh]">
            <p className="font-body text-[2.4vw] leading-snug" style={{ color: "#1A2332" }}>Summary of the selected candidate formulation at a glance.</p>
            <div className="flex flex-col gap-[1.3vh]">
              {[
                "Ingredient list with mass fractions (%)",
                "Predicted Isp (s), density (g/cm³), flame temperature (K)",
                "Oxygen balance (%)",
                "Compliance notes against entered constraints",
                "AI reasoning narrative explaining the formulation choices",
              ].map((t) => (
                <div key={t} className="flex items-center gap-[1.5vw] p-[1.3vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                  <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                  <p className="font-body text-[2.1vw]" style={{ color: "#1A2332" }}>{t}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="w-[34vw] flex-shrink-0 flex flex-col gap-[1vh]">
            <div className="rounded-[0.6vw] overflow-hidden" style={{ border: "1px solid #e2e8f0", background: "#f5f7fa", fontSize: "1.5vw" }}>
              <div style={{ background: "#eef1f5", borderBottom: "1px solid #e2e8f0", padding: "0.8vh 1.2vw", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#2563be", fontWeight: 700 }}>Overview</span>
                <span style={{ color: "#94a3b8", fontSize: "1.2vw" }}>Candidate A</span>
              </div>
              <div style={{ padding: "1vh 1.2vw" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.8vw", marginBottom: "1.2vh" }}>
                  {[["Isp","265 s"],["Density","1.72 g/cm³"],["Flame Temp.","3 240 K"]].map(([k,v]) => (
                    <div key={k} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.4vw", padding: "0.8vh 0.8vw" }}>
                      <p style={{ color: "#94a3b8", fontSize: "1.1vw" }}>{k}</p>
                      <p style={{ color: "#0f172a", fontWeight: 700, fontSize: "1.7vw", lineHeight: 1.2 }}>{v}</p>
                    </div>
                  ))}
                </div>
                <p style={{ color: "#64748b", fontSize: "1.1vw", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.6vh" }}>Ingredient Composition</p>
                {[["RDX","76.0%"],["Paraffin Wax","5.0%"],["Polystyrene","12.0%"],["DOA Plasticizer","7.0%"]].map(([n,p]) => (
                  <div key={n} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.6vh 0", borderBottom: "1px solid #f0f4f8" }}>
                    <span style={{ color: "#0f172a" }}>{n}</span>
                    <span style={{ color: "#5b8cc8", fontWeight: 600 }}>{p}</span>
                  </div>
                ))}
                <div style={{ marginTop: "1.2vh", padding: "0.8vh 1vw", background: "#f0f4ff", borderRadius: "0.4vw", border: "1px solid #c7d7f5" }}>
                  <p style={{ color: "#64748b", fontSize: "1.2vw" }}>OB%: −24.5 · UN Class: 1.1D · Compliance: ✓ all constraints met</p>
                </div>
              </div>
            </div>
            <p className="font-body text-[1.7vw] text-center" style={{ color: "#4A5568" }}>Overview tab — Isp · Density · Flame Temp · ingredients</p>
          </div>
        </div>
      </div>
    </div>
  );
}
