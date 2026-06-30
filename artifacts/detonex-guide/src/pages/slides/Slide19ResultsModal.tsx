import Callout from "../../components/Callout";

export default function Slide19ResultsModal() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#F8F7F4" }}>The Results Modal — Structure</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="w-[46vw] flex-shrink-0 flex flex-col gap-[0.8vh]">
            {/* Light-theme results modal mockup with Callout overlays */}
            <div className="relative rounded-[0.6vw] overflow-hidden" style={{ border: "1px solid #e2e8f0", background: "#f5f7fa", display: "flex", height: "44vh", fontSize: "1.4vw" }}>
              {/* Sidebar */}
              <div style={{ width: "12vw", flexShrink: 0, background: "#eef1f5", borderRight: "1px solid #e2e8f0", display: "flex", flexDirection: "column" }}>
                <div style={{ padding: "1.2vh 1vw", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ color: "#0f172a", fontWeight: 700, fontSize: "1.3vw" }}>⊕ Results</span>
                  <span style={{ color: "#64748b", border: "1px solid #e2e8f0", borderRadius: "0.3vw", padding: "0.2vh 0.5vw", fontSize: "1.1vw" }}>✕</span>
                </div>
                <div style={{ padding: "0.8vh 0.6vw", flex: 1 }}>
                  <p style={{ color: "#94a3b8", fontSize: "1vw", textTransform: "uppercase", letterSpacing: "0.05em", padding: "0.3vh 0.4vw", marginBottom: "0.4vh" }}>Result Tabs</p>
                  {[["Overview",true],["Rocket Perf.",false],["Interior Bal.",false],["Detonation",false],["Stability",false],["Sensitivity",false]].map(([tab, active]) => (
                    <div key={String(tab)} style={{ padding: "0.7vh 0.7vw", borderRadius: "0.3vw", marginBottom: "0.2vh", background: active ? "#dde8f5" : "transparent", borderLeft: `3px solid ${active ? "#5b8cc8" : "transparent"}`, color: active ? "#2563be" : "#64748b", fontWeight: active ? 600 : 400, fontSize: "1.2vw" }}>{tab}</div>
                  ))}
                </div>
                <div style={{ padding: "0.8vh 0.6vw", borderTop: "1px solid #e2e8f0" }}>
                  <p style={{ color: "#94a3b8", fontSize: "1vw", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5vh" }}>Candidates</p>
                  <div style={{ display: "flex", gap: "0.4vw" }}>
                    {[["A","#c8a84b","#1a2332"],["B","#e2e8f0","#64748b"],["C","#e2e8f0","#64748b"]].map(([id,bg,clr]) => (
                      <div key={id} style={{ flex: 1, textAlign: "center", padding: "0.6vh 0", borderRadius: "0.3vw", background: bg, color: clr, fontWeight: 700, fontSize: "1.3vw" }}>{id}</div>
                    ))}
                  </div>
                </div>
              </div>
              {/* Content panel */}
              <div style={{ flex: 1, padding: "1.2vh 1.2vw", overflowY: "auto" }}>
                <p style={{ color: "#94a3b8", fontSize: "1vw", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.6vh" }}>Overview — Candidate A</p>
                <div style={{ display: "flex", gap: "0.8vw", marginBottom: "1.2vh" }}>
                  {[["Isp","265","s"],["Density","1.72","g/cm³"],["Flame Temp.","3 240","K"]].map(([k,v,u]) => (
                    <div key={k} style={{ flex: 1, background: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.4vw", padding: "0.8vh 0.7vw" }}>
                      <p style={{ color: "#94a3b8", fontSize: "1vw" }}>{k}</p>
                      <p style={{ color: "#0f172a", fontWeight: 700, fontSize: "1.8vw", lineHeight: 1.1 }}>{v}</p>
                      <p style={{ color: "#94a3b8", fontSize: "0.9vw" }}>{u}</p>
                    </div>
                  ))}
                </div>
                <p style={{ color: "#64748b", fontSize: "1vw", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5vh" }}>Ingredient Composition</p>
                {[["RDX","76.0%"],["Paraffin Wax","5.0%"],["Polystyrene","12.0%"],["DOA Plasticizer","7.0%"]].map(([n,p]) => (
                  <div key={n} style={{ display: "flex", justifyContent: "space-between", padding: "0.5vh 0", borderBottom: "1px solid #f0f4f8", fontSize: "1.2vw" }}>
                    <span style={{ color: "#0f172a" }}>{n}</span>
                    <span style={{ color: "#5b8cc8", fontWeight: 600 }}>{p}</span>
                  </div>
                ))}
              </div>
              {/* Callout overlays */}
              <Callout number={1} top="14%"  left="1%"  direction="right" lineWidth="0.5vw" label="Six result tabs"         dark />
              <Callout number={2} top="88%"  left="1%"  direction="right" lineWidth="0.5vw" label="A / B / C candidates"    dark />
              <Callout number={3} top="25%"  left="27%" direction="right" lineWidth="0.5vw" label="Key performance metrics" dark />
              <Callout number={4} top="62%"  left="27%" direction="right" lineWidth="0.5vw" label="Ingredient composition"  dark />
            </div>
            <p className="font-body text-[1.7vw] text-center" style={{ color: "rgba(200,168,75,0.6)" }}>Left sidebar · six result tabs · A/B/C candidate selector</p>
          </div>

          <div className="flex-1 flex flex-col gap-[1.5vh]">
            <p className="font-display font-700 text-[2.2vw] mb-[0.3vh]" style={{ color: "#C8A84B" }}>Right panel — six result tabs</p>
            <div className="grid gap-[1vh]" style={{ gridTemplateColumns: "1fr 1fr" }}>
              {[
                ["Overview","Composition summary"],
                ["Rocket Perf.","Isp, thrust, C*"],
                ["Interior Bal.","Pressure, velocity"],
                ["Detonation","VoD, PCJ, TNT eq."],
                ["Stability","Shelf-life, thermal"],
                ["Sensitivity","Impact, friction, ESD"],
              ].map(([t, d]) => (
                <div key={t} className="p-[1.2vh_1.2vw] rounded-[0.5vw]" style={{ background: "#243044" }}>
                  <p className="font-display font-700 text-[1.8vw]" style={{ color: "#F8F7F4" }}>{t}</p>
                  <p className="font-body text-[1.6vw] mt-[0.2vh]" style={{ color: "rgba(248,247,244,0.5)" }}>{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-[0.5vh] p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "rgba(200,168,75,0.12)", border: "1px solid rgba(200,168,75,0.3)" }}>
              <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>Switching candidates (A/B/C) reloads all six tabs.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
