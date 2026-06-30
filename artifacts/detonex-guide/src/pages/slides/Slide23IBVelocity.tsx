export default function Slide23IBVelocity() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[6vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.6vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 3 of 6</p>
        <h2 className="font-display font-800 text-[4.5vw] leading-none tracking-tight mb-[0.6vh]" style={{ color: "#1A2332" }}>Interior Ballistics — Projectile Velocity</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[2.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="flex-1">
            <div className="rounded-[0.8vw] overflow-hidden p-[2.5vh_2vw]" style={{ background: "#1A2332" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[1.5vh]" style={{ color: "#C8A84B" }}>Projectile Velocity vs. Time</p>
              <div className="relative w-full" style={{ height: "28vh", background: "#243044", borderRadius: "0.5vw" }}>
                <svg viewBox="0 0 400 200" className="w-full h-full" preserveAspectRatio="none">
                  <line x1="40" y1="10" x2="40" y2="175" stroke="rgba(200,168,75,0.3)" strokeWidth="1" />
                  <line x1="40" y1="175" x2="390" y2="175" stroke="rgba(200,168,75,0.3)" strokeWidth="1" />
                  <polyline
                    points="40,175 80,174 120,160 160,130 200,95 240,68 280,50 320,40 360,38 390,37"
                    fill="none"
                    stroke="#C8A84B"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <text x="42" y="192" fill="rgba(248,247,244,0.45)" fontSize="12" fontFamily="Source Sans 3">0</text>
                  <text x="360" y="192" fill="rgba(248,247,244,0.45)" fontSize="12" fontFamily="Source Sans 3">t (ms)</text>
                  <text x="5" y="45" fill="rgba(248,247,244,0.45)" fontSize="11" fontFamily="Source Sans 3" transform="rotate(-90,5,100)">v (m/s)</text>
                  <line x1="390" y1="10" x2="390" y2="40" stroke="#C8A84B" strokeWidth="1" strokeDasharray="4,3" />
                  <text x="330" y="25" fill="#C8A84B" fontSize="12" fontFamily="Source Sans 3">Muzzle v</text>
                </svg>
              </div>
              <div className="flex gap-[3vw] mt-[1.5vh]">
                <p className="font-body text-[1.9vw]" style={{ color: "rgba(248,247,244,0.6)" }}>X-axis: Time (ms) or travel (mm)</p>
                <p className="font-body text-[1.9vw]" style={{ color: "rgba(248,247,244,0.6)" }}>Y-axis: Velocity (m/s)</p>
              </div>
            </div>
          </div>

          <div className="w-[30vw] flex flex-col gap-[2vh] justify-center">
            <p className="font-body text-[2.3vw] leading-snug" style={{ color: "#1A2332" }}>Shows velocity build-up as the projectile travels down the barrel under propellant gas pressure.</p>
            <div className="p-[2vh_2vw] rounded-[0.6vw] border-l-[0.5vw]" style={{ background: "#EDEAE3", borderColor: "#C8A84B" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Muzzle velocity</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Annotated at the barrel exit point. This is the primary output metric for gun platforms.</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Axis mode</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Switch between time (ms) and projectile travel (mm) using the chart toggle.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
