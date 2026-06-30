export default function Slide22IBPressure() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[6vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.6vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 3 of 6</p>
        <h2 className="font-display font-800 text-[4.5vw] leading-none tracking-tight mb-[0.6vh]" style={{ color: "#1A2332" }}>Interior Ballistics — Chamber Pressure</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[2.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="flex-1">
            <div className="rounded-[0.8vw] overflow-hidden p-[2.5vh_2vw]" style={{ background: "#1A2332" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[1.5vh]" style={{ color: "#C8A84B" }}>Chamber Pressure vs. Time</p>
              <div className="relative w-full" style={{ height: "28vh", background: "#243044", borderRadius: "0.5vw" }}>
                <svg viewBox="0 0 400 200" className="w-full h-full" preserveAspectRatio="none">
                  <line x1="40" y1="10" x2="40" y2="175" stroke="rgba(200,168,75,0.3)" strokeWidth="1" />
                  <line x1="40" y1="175" x2="390" y2="175" stroke="rgba(200,168,75,0.3)" strokeWidth="1" />
                  <polyline
                    points="40,175 80,170 120,100 160,40 200,55 240,85 280,120 320,148 360,162 390,168"
                    fill="none"
                    stroke="#C8A84B"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <text x="42" y="192" fill="rgba(248,247,244,0.45)" fontSize="12" fontFamily="Source Sans 3">0</text>
                  <text x="380" y="192" fill="rgba(248,247,244,0.45)" fontSize="12" fontFamily="Source Sans 3">t (ms)</text>
                  <text x="5" y="45" fill="rgba(248,247,244,0.45)" fontSize="11" fontFamily="Source Sans 3" transform="rotate(-90,5,100)">P (MPa)</text>
                  <line x1="160" y1="10" x2="160" y2="50" stroke="#C8A84B" strokeWidth="1" strokeDasharray="4,3" />
                  <text x="162" y="25" fill="#C8A84B" fontSize="12" fontFamily="Source Sans 3">Pmax</text>
                </svg>
              </div>
              <div className="flex gap-[3vw] mt-[1.5vh]">
                <p className="font-body text-[1.9vw]" style={{ color: "rgba(248,247,244,0.6)" }}>X-axis: Time (ms)</p>
                <p className="font-body text-[1.9vw]" style={{ color: "rgba(248,247,244,0.6)" }}>Y-axis: Chamber pressure (MPa)</p>
              </div>
            </div>
          </div>

          <div className="w-[30vw] flex flex-col gap-[2vh]">
            <p className="font-body text-[2.3vw] leading-snug" style={{ color: "#1A2332" }}>Available for gun platforms: Small Arms, Artillery, Mortar.</p>
            <div className="flex flex-col gap-[1.3vh]">
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <p className="font-display font-700 text-[2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>Ignition phase</p>
                <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Initial slow rise as primer ignites the propellant</p>
              </div>
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <p className="font-display font-700 text-[2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>Deflagration rise</p>
                <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Rapid pressure build as propellant burns</p>
              </div>
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw] border-l-[0.4vw]" style={{ background: "#EDEAE3", borderColor: "#C8A84B" }}>
                <p className="font-display font-700 text-[2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>Peak Pmax — labelled on chart</p>
                <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>NATO EPVAT limit overlaid if applicable</p>
              </div>
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <p className="font-display font-700 text-[2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>Burnout and decay</p>
                <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Pressure falls as propellant is exhausted</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
