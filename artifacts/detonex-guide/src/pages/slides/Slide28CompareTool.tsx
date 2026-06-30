export default function Slide28CompareTool() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Tool Reference</p>
        <h2 className="font-display font-800 text-[5.5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Compare Tool</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1">
            <div className="p-[2.5vh_2.5vw] rounded-[0.8vw] mb-[2vh]" style={{ background: "#1A2332" }}>
              <p className="font-body text-[2.2vw] mb-[2vh]" style={{ color: "rgba(248,247,244,0.7)" }}>Side-by-side metric table for any two candidates</p>
              <div className="grid" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
                <div className="p-[1.2vh_1vw] font-display font-700 text-[2vw]" style={{ color: "#C8A84B", borderBottom: "1px solid rgba(200,168,75,0.2)" }}>Metric</div>
                <div className="p-[1.2vh_1vw] font-display font-700 text-[2vw] text-center" style={{ color: "#C8A84B", borderBottom: "1px solid rgba(200,168,75,0.2)" }}>Candidate A</div>
                <div className="p-[1.2vh_1vw] font-display font-700 text-[2vw] text-center" style={{ color: "#C8A84B", borderBottom: "1px solid rgba(200,168,75,0.2)" }}>Candidate B</div>
                <div className="p-[1.2vh_1vw] font-body text-[1.9vw]" style={{ color: "rgba(248,247,244,0.7)", borderBottom: "1px solid rgba(248,247,244,0.08)" }}>Isp (s)</div>
                <div className="p-[1.2vh_1vw] font-body text-[1.9vw] text-center rounded" style={{ color: "#1A2332", background: "#C8A84B", borderBottom: "1px solid rgba(248,247,244,0.08)" }}>265</div>
                <div className="p-[1.2vh_1vw] font-body text-[1.9vw] text-center" style={{ color: "rgba(248,247,244,0.6)", borderBottom: "1px solid rgba(248,247,244,0.08)" }}>248</div>
                <div className="p-[1.2vh_1vw] font-body text-[1.9vw]" style={{ color: "rgba(248,247,244,0.7)", borderBottom: "1px solid rgba(248,247,244,0.08)" }}>Impact (J)</div>
                <div className="p-[1.2vh_1vw] font-body text-[1.9vw] text-center" style={{ color: "rgba(248,247,244,0.6)", borderBottom: "1px solid rgba(248,247,244,0.08)" }}>12</div>
                <div className="p-[1.2vh_1vw] font-body text-[1.9vw] text-center rounded" style={{ color: "#1A2332", background: "#C8A84B", borderBottom: "1px solid rgba(248,247,244,0.08)" }}>18</div>
                <div className="p-[1.2vh_1vw] font-body text-[1.9vw]" style={{ color: "rgba(248,247,244,0.7)" }}>VoD (m/s)</div>
                <div className="p-[1.2vh_1vw] font-body text-[1.9vw] text-center rounded" style={{ color: "#1A2332", background: "#C8A84B" }}>7850</div>
                <div className="p-[1.2vh_1vw] font-body text-[1.9vw] text-center" style={{ color: "rgba(248,247,244,0.6)" }}>7610</div>
              </div>
            </div>
            <p className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Highlighted cells indicate which candidate wins each metric. Use for trade-off analysis.</p>
          </div>

          <div className="w-[28vw] flex flex-col gap-[2vh] justify-center">
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Access</p>
              <p className="font-body text-[2.1vw]" style={{ color: "#4A5568" }}>Compare button in the toolbar — active after at least one simulation run.</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Cross-session</p>
              <p className="font-body text-[2.1vw]" style={{ color: "#4A5568" }}>Compare candidates from different sessions by loading both first.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
