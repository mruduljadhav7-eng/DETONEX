export default function Slide11MortarGasPyro() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[6vw] right-[6vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Platform Detail</p>
        <h2 className="font-display font-800 text-[4.5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#F8F7F4" }}>Mortar, Gas Generator &amp; Pyrotechnic</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2vw]">
          <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw]" style={{ background: "#243044" }}>
            <div className="w-[3.5vw] h-[3.5vw] rounded-full mb-[1.5vh] flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>M</div>
            <p className="font-display font-800 text-[2.8vw] mb-[0.5vh]" style={{ color: "#C8A84B" }}>Mortar</p>
            <p className="font-body text-[2vw] mb-[1vh]" style={{ color: "rgba(248,247,244,0.6)" }}>Low-pressure tube launch</p>
            <div className="w-full h-[0.15vh] mb-[1.2vh]" style={{ background: "rgba(200,168,75,0.25)" }} />
            <p className="font-body text-[2vw] leading-relaxed" style={{ color: "rgba(248,247,244,0.85)" }}>Muzzle velocity at reduced chamber pressure. Structural limits on tube are tighter than artillery.</p>
          </div>
          <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw]" style={{ background: "#243044" }}>
            <div className="w-[3.5vw] h-[3.5vw] rounded-full mb-[1.5vh] flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>G</div>
            <p className="font-display font-800 text-[2.8vw] mb-[0.5vh]" style={{ color: "#C8A84B" }}>Gas Generator</p>
            <p className="font-body text-[2vw] mb-[1vh]" style={{ color: "rgba(248,247,244,0.6)" }}>Airbags, ejection seats, actuators</p>
            <div className="w-full h-[0.15vh] mb-[1.2vh]" style={{ background: "rgba(200,168,75,0.25)" }} />
            <p className="font-body text-[2vw] leading-relaxed" style={{ color: "rgba(248,247,244,0.85)" }}>Optimises volumetric gas output rate (L/s) and total gas volume within pressure tolerance of the device.</p>
          </div>
          <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw]" style={{ background: "#243044" }}>
            <div className="w-[3.5vw] h-[3.5vw] rounded-full mb-[1.5vh] flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>P</div>
            <p className="font-display font-800 text-[2.8vw] mb-[0.5vh]" style={{ color: "#C8A84B" }}>Pyrotechnic</p>
            <p className="font-body text-[2vw] mb-[1vh]" style={{ color: "rgba(248,247,244,0.6)" }}>Flares, igniters, tracers, smoke</p>
            <div className="w-full h-[0.15vh] mb-[1.2vh]" style={{ background: "rgba(200,168,75,0.25)" }} />
            <p className="font-body text-[2vw] leading-relaxed" style={{ color: "rgba(248,247,244,0.85)" }}>Burn characteristics, delay time, and spectral output. Platform-specific sub-model activated.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
