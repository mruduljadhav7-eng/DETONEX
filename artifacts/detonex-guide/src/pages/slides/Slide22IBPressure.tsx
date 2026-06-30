export default function Slide22IBPressure() {
  const base = import.meta.env.BASE_URL;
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
            <img
              src={`${base}screenshot-results-ib.jpg`}
              alt="Detonex Interior Ballistics tab showing chamber pressure vs time and projectile velocity charts"
              className="w-full rounded-[0.6vw]"
              style={{ border: "1px solid rgba(26,35,50,0.15)" }}
            />
            <p className="font-body text-[1.7vw] mt-[0.8vh] text-center" style={{ color: "#4A5568" }}>Chamber pressure (top) · Projectile velocity (bottom)</p>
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
