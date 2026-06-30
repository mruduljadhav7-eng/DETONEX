export default function Slide09SmallArmsArtillery() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Platform Detail</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Small Arms &amp; Artillery</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 rounded-[0.8vw] overflow-hidden">
            <div className="p-[2.5vh_2.5vw]" style={{ background: "#1A2332" }}>
              <p className="font-display font-800 text-[3.2vw] tracking-wide mb-[1vh]" style={{ color: "#C8A84B" }}>Small Arms</p>
              <p className="font-body text-[2.2vw] mb-[1.5vh]" style={{ color: "rgba(248,247,244,0.65)" }}>Pistols, rifles, carbines</p>
              <div className="w-full h-[0.15vh] mb-[1.5vh]" style={{ background: "rgba(200,168,75,0.3)" }} />
              <p className="font-body text-[2.2vw] leading-relaxed" style={{ color: "rgba(248,247,244,0.85)" }}>Gun interior ballistics model — optimises breech pressure and propellant burn profile for small-calibre rounds.</p>
            </div>
          </div>
          <div className="flex-1 rounded-[0.8vw] overflow-hidden">
            <div className="p-[2.5vh_2.5vw]" style={{ background: "#243044" }}>
              <p className="font-display font-800 text-[3.2vw] tracking-wide mb-[1vh]" style={{ color: "#C8A84B" }}>Artillery</p>
              <p className="font-body text-[2.2vw] mb-[1.5vh]" style={{ color: "rgba(248,247,244,0.65)" }}>Howitzers, large-calibre guns</p>
              <div className="w-full h-[0.15vh] mb-[1.5vh]" style={{ background: "rgba(200,168,75,0.3)" }} />
              <p className="font-body text-[2.2vw] leading-relaxed" style={{ color: "rgba(248,247,244,0.85)" }}>High chamber pressure regime — targets muzzle velocity and peak Pmax within structural limits of the weapon.</p>
            </div>
          </div>
        </div>

        <div className="mt-[3vh] p-[2.5vh_2.5vw] rounded-[0.8vw]" style={{ background: "#EDEAE3" }}>
          <p className="font-display font-700 text-[2.4vw] mb-[0.6vh]" style={{ color: "#1A2332" }}>Shared solver</p>
          <p className="font-body text-[2.3vw]" style={{ color: "#4A5568" }}>Both platforms use the gun interior ballistics solver. Primary outputs: peak chamber pressure (Pmax, MPa) and muzzle velocity (m/s), integrated over the pressure-time curve.</p>
        </div>
      </div>
    </div>
  );
}
