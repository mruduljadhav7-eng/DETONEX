export default function Slide29ExportTool() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Tool Reference</p>
        <h2 className="font-display font-800 text-[5.5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Export Tool</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <p className="font-body text-[2.3vw] mb-[3vh]" style={{ color: "#4A5568" }}>Access via the Export button in the toolbar. Four output formats available.</p>

        <div className="grid gap-[2vw]" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div className="p-[2.5vh_2.5vw] rounded-[0.8vw]" style={{ background: "#1A2332" }}>
            <p className="font-display font-800 text-[3vw] mb-[0.5vh]" style={{ color: "#C8A84B" }}>CSV</p>
            <p className="font-body text-[2.2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>All numerical results for spreadsheet analysis — one row per candidate, all metrics as columns.</p>
          </div>
          <div className="p-[2.5vh_2.5vw] rounded-[0.8vw]" style={{ background: "#1A2332" }}>
            <p className="font-display font-800 text-[3vw] mb-[0.5vh]" style={{ color: "#C8A84B" }}>PNG</p>
            <p className="font-body text-[2.2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>Chart images — pressure vs. time, velocity, thrust curves — at full resolution for reports.</p>
          </div>
          <div className="p-[2.5vh_2.5vw] rounded-[0.8vw]" style={{ background: "#243044" }}>
            <p className="font-display font-800 text-[3vw] mb-[0.5vh]" style={{ color: "#C8A84B" }}>JSON</p>
            <p className="font-body text-[2.2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>Full session data — platform, inputs, all candidates, all metrics — for API integration or archiving.</p>
          </div>
          <div className="p-[2.5vh_2.5vw] rounded-[0.8vw]" style={{ background: "#243044" }}>
            <p className="font-display font-800 text-[3vw] mb-[0.5vh]" style={{ color: "#C8A84B" }}>PDF</p>
            <p className="font-body text-[2.2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>Formatted technical report — print-ready layout with all charts, tables, and AI reasoning narrative.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
