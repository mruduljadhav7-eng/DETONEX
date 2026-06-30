export default function Slide32KeyMetrics() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[6vw] right-[6vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Quick Reference</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#F8F7F4" }}>Key Output Metrics</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex flex-col gap-[1.8vh]">
          <div className="flex items-center gap-[2vw] p-[2vh_2.5vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
            <p className="font-display font-800 text-[3vw] w-[10vw] flex-shrink-0" style={{ color: "#C8A84B" }}>Isp</p>
            <div className="w-[0.15vw] self-stretch" style={{ background: "rgba(200,168,75,0.3)" }} />
            <div className="ml-[1vw]">
              <p className="font-body text-[2.3vw] font-600" style={{ color: "#F8F7F4" }}>Specific impulse (s)</p>
              <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.55)" }}>Primary rocket efficiency metric — thrust per unit mass flow</p>
            </div>
          </div>
          <div className="flex items-center gap-[2vw] p-[2vh_2.5vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
            <p className="font-display font-800 text-[3vw] w-[10vw] flex-shrink-0" style={{ color: "#C8A84B" }}>VoD</p>
            <div className="w-[0.15vw] self-stretch" style={{ background: "rgba(200,168,75,0.3)" }} />
            <div className="ml-[1vw]">
              <p className="font-body text-[2.3vw] font-600" style={{ color: "#F8F7F4" }}>Detonation velocity (m/s)</p>
              <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.55)" }}>Explosive brisance indicator — rate of detonation wave propagation</p>
            </div>
          </div>
          <div className="flex items-center gap-[2vw] p-[2vh_2.5vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
            <p className="font-display font-800 text-[3vw] w-[10vw] flex-shrink-0" style={{ color: "#C8A84B" }}>Pmax</p>
            <div className="w-[0.15vw] self-stretch" style={{ background: "rgba(200,168,75,0.3)" }} />
            <div className="ml-[1vw]">
              <p className="font-body text-[2.3vw] font-600" style={{ color: "#F8F7F4" }}>Peak chamber pressure (MPa)</p>
              <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.55)" }}>Structural load on the weapon system — must not exceed proof pressure</p>
            </div>
          </div>
          <div className="flex items-center gap-[2vw] p-[2vh_2.5vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
            <p className="font-display font-800 text-[3vw] w-[10vw] flex-shrink-0" style={{ color: "#C8A84B" }}>C*</p>
            <div className="w-[0.15vw] self-stretch" style={{ background: "rgba(200,168,75,0.3)" }} />
            <div className="ml-[1vw]">
              <p className="font-body text-[2.3vw] font-600" style={{ color: "#F8F7F4" }}>Characteristic velocity (m/s)</p>
              <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.55)" }}>Combustion efficiency — independent of nozzle geometry</p>
            </div>
          </div>
          <div className="flex items-center gap-[2vw] p-[2vh_2.5vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
            <p className="font-display font-800 text-[3vw] w-[10vw] flex-shrink-0" style={{ color: "#C8A84B" }}>PCJ</p>
            <div className="w-[0.15vw] self-stretch" style={{ background: "rgba(200,168,75,0.3)" }} />
            <div className="ml-[1vw]">
              <p className="font-body text-[2.3vw] font-600" style={{ color: "#F8F7F4" }}>Chapman-Jouguet pressure (GPa)</p>
              <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.55)" }}>Detonation strength — peak pressure at the detonation front</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
