export default function Slide25Stability() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 5 of 6</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Stability &amp; Shelf-Life Tab</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 flex flex-col gap-[1.8vh]">
            <p className="font-body text-[2.2vw] mb-[0.5vh]" style={{ color: "#4A5568" }}>Chemical and thermal stability predictions based on Arrhenius kinetics and ingredient compatibility.</p>
            <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Predicted storage life at ambient temperature</p>
            </div>
            <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Thermal decomposition onset temperature (°C)</p>
            </div>
            <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Arrhenius activation energy (kJ/mol)</p>
            </div>
            <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Compatibility flags for ingredient pairs</p>
            </div>
            <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Recommended storage conditions</p>
            </div>
          </div>

          <div className="w-[28vw] flex flex-col gap-[2vh]">
            <div className="p-[3vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#1A2332" }}>
              <p className="font-display font-800 text-[4vw] leading-none" style={{ color: "#C8A84B" }}>Shelf Life</p>
              <p className="font-body text-[2.2vw] mt-[0.8vh]" style={{ color: "rgba(248,247,244,0.7)" }}>Years at standard conditions</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Compatibility matrix</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Red flags indicate known reactive ingredient pairs that should not be combined.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
