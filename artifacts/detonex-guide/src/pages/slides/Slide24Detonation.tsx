export default function Slide24Detonation() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[6vw] right-[6vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 4 of 6</p>
        <h2 className="font-display font-800 text-[5.5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#F8F7F4" }}>Detonation Tab</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="flex-1 flex flex-col gap-[1.8vh]">
            <p className="font-body text-[2.2vw]" style={{ color: "rgba(248,247,244,0.7)" }}>Detonation properties computed via the BKW equation of state.</p>
            <div className="grid gap-[1.5vh]" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
                <p className="font-display font-800 text-[2.8vw] mb-[0.3vh]" style={{ color: "#C8A84B" }}>VoD</p>
                <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>Detonation velocity (m/s)</p>
                <p className="font-body text-[1.8vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.45)" }}>Brisance indicator</p>
              </div>
              <div className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
                <p className="font-display font-800 text-[2.8vw] mb-[0.3vh]" style={{ color: "#C8A84B" }}>PCJ</p>
                <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>CJ pressure (GPa)</p>
                <p className="font-body text-[1.8vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.45)" }}>Detonation strength</p>
              </div>
              <div className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
                <p className="font-display font-800 text-[2.8vw] mb-[0.3vh]" style={{ color: "#C8A84B" }}>Qdet</p>
                <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>Heat of detonation (kJ/kg)</p>
                <p className="font-body text-[1.8vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.45)" }}>Energy release</p>
              </div>
              <div className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
                <p className="font-display font-800 text-[2.8vw] mb-[0.3vh]" style={{ color: "#C8A84B" }}>Gurney</p>
                <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>(2E)^0.5 (m/s)</p>
                <p className="font-body text-[1.8vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.45)" }}>Fragmentation model input</p>
              </div>
            </div>
          </div>

          <div className="w-[28vw] flex flex-col gap-[2vh]">
            <div className="p-[3vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#C8A84B" }}>
              <p className="font-display font-800 text-[3.5vw] leading-none" style={{ color: "#1A2332" }}>TNT eq.</p>
              <p className="font-body text-[2.2vw] mt-[0.8vh]" style={{ color: "#1A2332" }}>% by mass and by pressure</p>
              <p className="font-body text-[1.9vw] mt-[0.5vh]" style={{ color: "rgba(26,35,50,0.7)" }}>Relative explosive yield referenced to TNT</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#C8A84B" }}>EOS model</p>
              <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.75)" }}>Becker-Kistiakowsky-Wilson (BKW) equation of state — calibrated for common secondary explosives.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
