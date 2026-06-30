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
            <img
              src={`${base}screenshot-candidate-panel.jpg`}
              alt="Detonex Multiple Candidates panel showing A, B, C candidates with Isp, VoD and Impact metrics"
              className="w-full rounded-[0.6vw]"
              style={{ border: "1px solid rgba(200,168,75,0.25)" }}
            />
            <p className="font-body text-[1.7vw] text-center" style={{ color: "rgba(200,168,75,0.6)" }}>A · B · C — click to switch all six result tabs</p>
          </div>
        </div>
      </div>
    </div>
  );
}
