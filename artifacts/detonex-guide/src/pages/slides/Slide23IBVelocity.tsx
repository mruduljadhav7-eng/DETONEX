export default function Slide23IBVelocity() {
  const base = import.meta.env.BASE_URL;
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
            <img
              src={`${base}screenshot-results-ib.jpg`}
              alt="Detonex Interior Ballistics tab showing chamber pressure and projectile velocity charts"
              className="w-full rounded-[0.6vw]"
              style={{ border: "1px solid rgba(26,35,50,0.15)" }}
            />
            <p className="font-body text-[1.7vw] mt-[0.8vh] text-center" style={{ color: "#4A5568" }}>Chamber pressure (top) · Projectile velocity (bottom) · MV annotated</p>
          </div>

          <div className="w-[30vw] flex flex-col gap-[2vh] justify-center">
            <p className="font-body text-[2.3vw] leading-snug" style={{ color: "#1A2332" }}>Shows velocity build-up as the projectile travels down the barrel under propellant gas pressure.</p>
            <div className="p-[2vh_2vw] rounded-[0.6vw] border-l-[0.5vw]" style={{ background: "#EDEAE3", borderColor: "#C8A84B" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Muzzle velocity</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Annotated at the barrel exit point. Primary output metric for gun platforms.</p>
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
