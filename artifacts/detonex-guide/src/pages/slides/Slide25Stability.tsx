export default function Slide25Stability() {
  const base = import.meta.env.BASE_URL;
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
            {[
              "Predicted storage life at ambient temperature",
              "Thermal decomposition onset temperature (°C)",
              "Arrhenius activation energy (kJ/mol)",
              "Compatibility flags for ingredient pairs",
              "Recommended storage conditions",
            ].map((t) => (
              <div key={t} className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>{t}</p>
              </div>
            ))}
          </div>

          <div className="w-[34vw] flex-shrink-0 flex flex-col gap-[1vh]">
            <img
              src={`${base}screenshot-results-stability.jpg`}
              alt="Detonex Stability tab showing shelf life, decomposition onset, compatibility matrix"
              className="w-full rounded-[0.6vw]"
              style={{ border: "1px solid rgba(26,35,50,0.15)" }}
            />
            <p className="font-body text-[1.7vw] text-center" style={{ color: "#4A5568" }}>Shelf life · Decomp. onset · Compatibility matrix</p>
          </div>
        </div>
      </div>
    </div>
  );
}
