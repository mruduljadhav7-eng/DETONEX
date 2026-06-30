const base = import.meta.env.BASE_URL;

export default function Slide16AdvancedPhysics() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[6vh] left-[5vw] right-[5vw]">
        <div className="flex items-center gap-[1.5vw] mb-[0.6vh]">
          <div className="w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>7</div>
          <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Step 7 — Optional</p>
        </div>
        <h2 className="font-display font-800 text-[4.5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Advanced Physics Settings</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1">
            <div className="rounded-[0.6vw] overflow-hidden border mb-[2vh]" style={{ borderColor: "#CCCAB8" }}>
              <img src={`${base}screenshot-advanced-physics.jpg`} crossOrigin="anonymous" alt="Advanced Physics accordion" className="w-full" style={{ height: "28vh", objectFit: "cover", objectPosition: "top center" }} />
            </div>
            <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Available in Advanced and Expert modes. Expand the accordion below the Constraints field.</p>
            </div>
          </div>

          <div className="w-[38vw] flex flex-col gap-[1.8vh]">
            <div className="p-[1.8vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Burn rate law</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>r&#775; = a · P<sup>n</sup> — enter coefficients a and n for the Vieille burning law</p>
            </div>
            <div className="p-[1.8vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Chamber geometry</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Bore diameter, case volume, projectile mass</p>
            </div>
            <div className="p-[1.8vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Initial conditions</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Temperature (°C), ambient pressure (kPa)</p>
            </div>
            <div className="p-[1.8vh_2vw] rounded-[0.6vw] border-l-[0.4vw]" style={{ background: "#EDEAE3", borderColor: "#C8A84B" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>BKW EOS calibration — Expert only</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Alpha, beta, kappa, theta calibration coefficients</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
