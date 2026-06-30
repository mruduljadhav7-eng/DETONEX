export default function Slide21RocketPerformance() {
  const base = import.meta.env.BASE_URL;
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
              {[
                "Specific impulse (Isp) vs chamber pressure — chart",
                "Thrust coefficient (Cf) curve over burn time",
                "Characteristic velocity C* (m/s)",
                "Delivered total impulse (N·s)",
                "Burn time (s) and mass flow rate (kg/s)",
              ].map((t) => (
                <div key={t} className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                  <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                  <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>{t}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="w-[34vw] flex-shrink-0 flex flex-col gap-[1vh]">
            <img
              src={`${base}screenshot-results-rocket.jpg`}
              alt="Detonex Rocket Performance tab showing Isp vs chamber pressure chart and performance metrics"
              className="w-full rounded-[0.6vw]"
              style={{ border: "1px solid rgba(26,35,50,0.15)" }}
            />
            <p className="font-body text-[1.7vw] text-center" style={{ color: "#4A5568" }}>Isp vs pressure chart · Total impulse · Burn time · C*</p>
          </div>
        </div>
      </div>
    </div>
  );
}
