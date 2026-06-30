export default function Slide27MultipleCandidates() {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[6vw] right-[6vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Workflow</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#F8F7F4" }}>Working with Multiple Candidates</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 flex flex-col gap-[2vh]">
            <p className="font-body text-[2.3vw]" style={{ color: "rgba(248,247,244,0.75)" }}>Detonex returns up to three candidate formulations per simulation run, each independently computed.</p>

            <div className="flex gap-[1.5vw] mb-[1vh]">
              {[["A","Primary candidate","#C8A84B","#1A2332"],["B","Alternative","#243044","rgba(200,168,75,0.6)"],["C","Alternative","#243044","rgba(200,168,75,0.6)"]].map(([id,label,bg,clr]) => (
                <div key={id} className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: bg }}>
                  <p className="font-display font-800 text-[5vw]" style={{ color: clr }}>{id}</p>
                  <p className="font-body text-[2vw] mt-[0.5vh]" style={{ color: id==="A"?"rgba(26,35,50,0.75)":"rgba(248,247,244,0.5)" }}>{label}</p>
                </div>
              ))}
            </div>

            {[
              "Click A, B, or C in the sidebar — all six result tabs reload for that candidate",
              "Each candidate represents a different trade-off strategy — performance vs. sensitivity vs. cost",
              "Use the Compare tool to view two candidates side by side across all metrics",
            ].map((t) => (
              <div key={t} className="flex items-start gap-[1.5vw]">
                <div className="w-[0.5vw] h-[3.5vh] rounded flex-shrink-0 mt-[0.5vh]" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "rgba(248,247,244,0.85)" }}>{t}</p>
              </div>
            ))}
          </div>

          <div className="w-[36vw] flex-shrink-0 flex flex-col gap-[1vh]">
            <div className="rounded-[0.6vw] overflow-hidden" style={{ border: "1px solid #e2e8f0", background: "#f5f7fa", fontSize: "1.5vw" }}>
              <div style={{ background: "#eef1f5", borderBottom: "1px solid #e2e8f0", padding: "0.8vh 1.2vw", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#0f172a", fontWeight: 700 }}>Select Candidate</span>
                <div style={{ display: "flex", gap: "0.5vw" }}>
                  {[["A","#c8a84b","#1a2332"],["B","#e2e8f0","#64748b"],["C","#e2e8f0","#64748b"]].map(([id,bg,clr]) => (
                    <span key={id} style={{ padding: "0.3vh 1.2vw", borderRadius: "0.3vw", background: bg as string, color: clr as string, fontWeight: 700, fontSize: "1.3vw" }}>{id}</span>
                  ))}
                </div>
              </div>
              <div style={{ padding: "0.8vh 1.2vw", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.8vw" }}>
                {[
                  ["A","RDX/Paraffin/PS","#c8a84b","#1a2332","265 s","7 820 m/s","≥ 7 J"],
                  ["B","RDX/Al/HTPB","#e2e8f0","#64748b","258 s","7 540 m/s","≥ 12 J"],
                  ["C","HMX/Paraffin/PS","#e2e8f0","#64748b","271 s","8 120 m/s","≥ 4 J"],
                ].map(([id,comp,bg,clr,isp,vod,imp]) => (
                  <div key={id as string} style={{ borderRadius: "0.5vw", overflow: "hidden", border: "1px solid #e2e8f0" }}>
                    <div style={{ background: bg as string, padding: "0.7vh 0.8vw" }}>
                      <p style={{ color: clr as string, fontWeight: 700, fontSize: "1.4vw" }}>Candidate {id}</p>
                      <p style={{ color: clr as string, fontSize: "1.1vw", opacity: 0.7 }}>{comp as string}</p>
                    </div>
                    <div style={{ background: "#fff", padding: "0.5vh 0.8vw" }}>
                      {[["Isp", isp],["VoD", vod],["Impact", imp]].map(([mk, mv]) => (
                        <div key={String(mk)} style={{ fontSize: "1.2vw", padding: "0.3vh 0", borderBottom: "1px solid #f0f4f8", display: "flex", justifyContent: "space-between" }}>
                          <span style={{ color: "#94a3b8" }}>{mk}</span>
                          <span style={{ color: "#0f172a", fontWeight: 600 }}>{mv}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <p className="font-body text-[1.7vw] text-center" style={{ color: "rgba(200,168,75,0.6)" }}>A · B · C — click to switch all six result tabs</p>
          </div>
        </div>
      </div>
    </div>
  );
}
