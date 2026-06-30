export default function Slide21RocketPerformance() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 2 of 6</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Rocket Performance Tab</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="flex-1">
            <p className="font-body text-[2.3vw] mb-[2.5vh]" style={{ color: "#4A5568" }}>For Rocket Motor and Missile platforms. Outputs the full propulsive performance envelope.</p>
            <div className="flex flex-col gap-[1.5vh]">
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Specific impulse (Isp) vs chamber pressure — chart</p>
              </div>
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Thrust coefficient (Cf) curve over burn time</p>
              </div>
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Characteristic velocity C* (m/s)</p>
              </div>
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Delivered total impulse (N·s)</p>
              </div>
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Burn time (s) and mass flow rate (kg/s)</p>
              </div>
            </div>
          </div>

          <div className="w-[30vw] flex flex-col gap-[2vh]">
            <div className="p-[2.5vh_2vw] rounded-[0.8vw]" style={{ background: "#1A2332" }}>
              <p className="font-display font-800 text-[4.5vw] leading-none" style={{ color: "#C8A84B" }}>Isp</p>
              <p className="font-body text-[2vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.7)" }}>Specific impulse (s)</p>
              <p className="font-body text-[1.9vw] mt-[1vh]" style={{ color: "rgba(248,247,244,0.5)" }}>Higher = more efficient propellant. Varies with chamber pressure and nozzle expansion ratio.</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Platform availability</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>This tab is active for Rocket Motor and Missile platforms only. It will be empty for gun-type platforms.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
