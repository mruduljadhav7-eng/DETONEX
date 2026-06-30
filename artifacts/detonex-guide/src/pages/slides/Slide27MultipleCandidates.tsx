export default function Slide27MultipleCandidates() {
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
              <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#C8A84B" }}>
                <p className="font-display font-800 text-[5vw]" style={{ color: "#1A2332" }}>A</p>
                <p className="font-body text-[2vw] mt-[0.5vh]" style={{ color: "rgba(26,35,50,0.75)" }}>Primary candidate</p>
              </div>
              <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#243044" }}>
                <p className="font-display font-800 text-[5vw]" style={{ color: "rgba(200,168,75,0.6)" }}>B</p>
                <p className="font-body text-[2vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.5)" }}>Alternative</p>
              </div>
              <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#243044" }}>
                <p className="font-display font-800 text-[5vw]" style={{ color: "rgba(200,168,75,0.6)" }}>C</p>
                <p className="font-body text-[2vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.5)" }}>Alternative</p>
              </div>
            </div>

            <div className="flex items-start gap-[1.5vw]">
              <div className="w-[0.5vw] h-[3.5vh] rounded flex-shrink-0 mt-[0.5vh]" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.3vw]" style={{ color: "rgba(248,247,244,0.85)" }}>Click A, B, or C in the sidebar — all six result tabs reload for that candidate</p>
            </div>
            <div className="flex items-start gap-[1.5vw]">
              <div className="w-[0.5vw] h-[3.5vh] rounded flex-shrink-0 mt-[0.5vh]" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.3vw]" style={{ color: "rgba(248,247,244,0.85)" }}>Each candidate represents a different trade-off strategy — performance vs. sensitivity vs. cost</p>
            </div>
            <div className="flex items-start gap-[1.5vw]">
              <div className="w-[0.5vw] h-[3.5vh] rounded flex-shrink-0 mt-[0.5vh]" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.3vw]" style={{ color: "rgba(248,247,244,0.85)" }}>Use the Compare tool to view two candidates side by side across all metrics</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
