export default function Slide28CompareTool() {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Tool Reference</p>
        <h2 className="font-display font-800 text-[5.5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Compare Tool</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 flex flex-col gap-[1.5vh]">
            <img
              src={`${base}screenshot-compare-modal.jpg`}
              alt="Detonex Compare Tool showing side-by-side metric table for Candidate A vs B"
              className="w-full rounded-[0.6vw]"
              style={{ border: "1px solid rgba(26,35,50,0.15)" }}
            />
            <p className="font-body text-[1.7vw] text-center" style={{ color: "#4A5568" }}>Highlighted cells indicate which candidate wins each metric</p>
            <p className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Side-by-side metric table for any two candidates. Use for trade-off analysis.</p>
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
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>All metrics covered</p>
              <p className="font-body text-[2.1vw]" style={{ color: "#4A5568" }}>Isp, VoD, PCJ, impact, friction, ESD, shelf life, and UN class in one view.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
