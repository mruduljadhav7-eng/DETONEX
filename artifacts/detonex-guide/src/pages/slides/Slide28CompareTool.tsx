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
            <div className="rounded-[0.6vw] overflow-hidden" style={{ border: "1px solid #e2e8f0", background: "#f5f7fa", fontSize: "1.5vw" }}>
              <div style={{ background: "#eef1f5", borderBottom: "1px solid #e2e8f0", padding: "0.8vh 1.2vw" }}>
                <span style={{ color: "#0f172a", fontWeight: 700 }}>Compare — Candidate A vs B</span>
              </div>
              <div style={{ padding: "0.5vh 1vw" }}>
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "0.5vw", borderBottom: "2px solid #e2e8f0", padding: "0.5vh 0.5vw", marginBottom: "0.2vh" }}>
                  <span style={{ color: "#94a3b8", fontSize: "1.2vw" }}>Metric</span>
                  <span style={{ color: "#c8a84b", fontWeight: 700, textAlign: "center", fontSize: "1.3vw" }}>A</span>
                  <span style={{ color: "#64748b", fontWeight: 700, textAlign: "center", fontSize: "1.3vw" }}>B</span>
                </div>
                {[
                  ["Isp (s)","265","258",true],
                  ["VoD (m/s)","7 820","7 540",true],
                  ["PCJ (GPa)","27.4","25.8",true],
                  ["Impact (J)","≥ 7","≥ 12",false],
                  ["Friction (N)","≥ 80","≥ 120",false],
                  ["Shelf life","18 yr","22 yr",false],
                ].map(([m,a,b,aBetter]) => (
                  <div key={String(m)} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "0.5vw", padding: "0.5vh 0.5vw", borderBottom: "1px solid #f0f4f8", alignItems: "center" }}>
                    <span style={{ color: "#0f172a", fontSize: "1.2vw" }}>{m as string}</span>
                    <span style={{ textAlign: "center", fontWeight: aBetter ? 700 : 400, color: aBetter ? "#16a34a" : "#64748b", background: aBetter ? "#dcfce7" : "transparent", borderRadius: "0.3vw", padding: "0.2vh 0.4vw", fontSize: "1.2vw" }}>{a as string}</span>
                    <span style={{ textAlign: "center", fontWeight: !aBetter ? 700 : 400, color: !aBetter ? "#16a34a" : "#64748b", background: !aBetter ? "#dcfce7" : "transparent", borderRadius: "0.3vw", padding: "0.2vh 0.4vw", fontSize: "1.2vw" }}>{b as string}</span>
                  </div>
                ))}
              </div>
            </div>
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
