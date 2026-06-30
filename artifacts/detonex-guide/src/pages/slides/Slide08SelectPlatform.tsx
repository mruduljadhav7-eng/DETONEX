const base = import.meta.env.BASE_URL;

export default function Slide08SelectPlatform() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[6vh] left-[5vw] right-[5vw]">
        <div className="flex items-center gap-[1.5vw] mb-[0.6vh]">
          <div className="w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>2</div>
          <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Step 2</p>
        </div>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Select a Platform</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[2.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 rounded-[0.6vw] overflow-hidden border" style={{ borderColor: "#CCCAB8" }}>
            <img src={`${base}screenshot-platform-grid.jpg`} crossOrigin="anonymous" alt="Platform selection grid" className="w-full" style={{ height: "48vh", objectFit: "cover", objectPosition: "top left" }} />
          </div>

          <div className="w-[32vw] flex flex-col justify-center gap-[1.5vh]">
            <p className="font-body text-[2.5vw] leading-snug" style={{ color: "#1A2332" }}>The platform defines the deployment context and constrains which physics model is applied during simulation.</p>
            <div className="w-full h-[0.2vh]" style={{ background: "#CCCAB8" }} />
            <p className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Select the tile that matches your target system. The UI will automatically configure the appropriate solver and output metrics.</p>
            <div className="mt-[1vh] p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "rgba(200,168,75,0.15)", border: "1px solid rgba(200,168,75,0.4)" }}>
              <p className="font-display font-700 text-[2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Seven platforms available:</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Small Arms · Artillery · Rocket Motor · Missile · Mortar · Gas Generator · Pyrotechnic</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
