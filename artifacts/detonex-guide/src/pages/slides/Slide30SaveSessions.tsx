export default function Slide30SaveSessions() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Tool Reference</p>
        <h2 className="font-display font-800 text-[5.5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Save &amp; Open Sessions</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 flex flex-col gap-[2vh]">
            <div className="flex items-start gap-[2vw] p-[2.5vh_2vw] rounded-[0.8vw]" style={{ background: "#1A2332" }}>
              <p className="font-display font-800 text-[2.8vw] flex-shrink-0" style={{ color: "#C8A84B" }}>Save</p>
              <div>
                <p className="font-body text-[2.2vw] font-600 mb-[0.4vh]" style={{ color: "#F8F7F4" }}>Ctrl+S or toolbar Save button</p>
                <p className="font-body text-[2.1vw]" style={{ color: "rgba(248,247,244,0.65)" }}>Stores the full session — platform, inputs, results, and all candidates — as a .dtx file.</p>
              </div>
            </div>
            <div className="flex items-start gap-[2vw] p-[2.5vh_2vw] rounded-[0.8vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-800 text-[2.8vw] flex-shrink-0" style={{ color: "#1A2332" }}>Open</p>
              <div>
                <p className="font-body text-[2.2vw] font-600 mb-[0.4vh]" style={{ color: "#1A2332" }}>Toolbar Open button</p>
                <p className="font-body text-[2.1vw]" style={{ color: "#4A5568" }}>Loads a previously saved .dtx session file and restores all inputs and results.</p>
              </div>
            </div>
            <div className="flex items-start gap-[2vw] p-[2.5vh_2vw] rounded-[0.8vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-800 text-[2.8vw] flex-shrink-0" style={{ color: "#4A5568" }}>Auto</p>
              <div>
                <p className="font-body text-[2.2vw] font-600 mb-[0.4vh]" style={{ color: "#1A2332" }}>Auto-save</p>
                <p className="font-body text-[2.1vw]" style={{ color: "#4A5568" }}>"Auto-saved" shown in the status bar. If a draft exists on next launch, a restore session prompt appears.</p>
              </div>
            </div>
          </div>

          <div className="w-[28vw] flex flex-col gap-[2vh] justify-center">
            <div className="p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#1A2332" }}>
              <p className="font-display font-800 text-[2.8vw] mb-[0.5vh]" style={{ color: "#C8A84B" }}>.dtx format</p>
              <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.65)" }}>Detonex session file — portable, shareable with colleagues who have Detonex installed.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
