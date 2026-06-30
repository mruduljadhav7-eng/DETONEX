export default function Slide26Sensitivity() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 6 of 6</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Sensitivity Tab</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1">
            <p className="font-body text-[2.2vw] mb-[2.5vh]" style={{ color: "#4A5568" }}>Mechanical and electrostatic sensitivity ratings for handling, transport, and storage classification.</p>
            <div className="grid gap-[1.5vh]" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
                <p className="font-display font-700 text-[2.2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>Impact</p>
                <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Drop-hammer impact sensitivity (J)</p>
              </div>
              <div className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
                <p className="font-display font-700 text-[2.2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>Friction</p>
                <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>BAM friction sensitivity (N)</p>
              </div>
              <div className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
                <p className="font-display font-700 text-[2.2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>ESD</p>
                <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Electrostatic discharge threshold (mJ)</p>
              </div>
              <div className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
                <p className="font-display font-700 text-[2.2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>UN Class</p>
                <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Recommended UN transport classification</p>
              </div>
            </div>
          </div>

          <div className="w-[28vw] flex flex-col gap-[2vh]">
            <div className="p-[3vh_2vw] rounded-[0.8vw]" style={{ background: "#1A2332" }}>
              <p className="font-display font-700 text-[2.4vw] mb-[1vh]" style={{ color: "#C8A84B" }}>Higher value = less sensitive</p>
              <p className="font-body text-[2.1vw] leading-relaxed" style={{ color: "rgba(248,247,244,0.75)" }}>A higher impact or friction value means more energy is required to initiate the material — safer handling.</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>BAM equivalents</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Results cross-referenced to BAM Federal Institute test standards for regulatory filings.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
