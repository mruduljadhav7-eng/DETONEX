const base = import.meta.env.BASE_URL;

export default function Slide17RunSimulation() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[6vw] right-[6vw]">
        <div className="flex items-center gap-[1.5vw] mb-[0.8vh]">
          <div className="w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>8</div>
          <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Step 8</p>
        </div>
        <h2 className="font-display font-800 text-[5.5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#F8F7F4" }}>Run the Simulation</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1">
            <div className="rounded-[0.6vw] overflow-hidden border mb-[2.5vh]" style={{ borderColor: "rgba(200,168,75,0.4)" }}>
              <img src={`${base}screenshot-run-button.jpg`} crossOrigin="anonymous" alt="Generate Formulations button" className="w-full" style={{ height: "28vh", objectFit: "cover", objectPosition: "top center" }} />
            </div>
            <p className="font-body text-[2.3vw] leading-snug" style={{ color: "rgba(248,247,244,0.75)" }}>Click Run in the toolbar or the Generate Formulations button at the bottom of the form.</p>
          </div>

          <div className="w-[36vw] flex flex-col gap-[2vh]">
            <p className="font-display font-700 text-[2.4vw] mb-[0.5vh]" style={{ color: "#C8A84B" }}>Pre-run checklist</p>
            <div className="flex items-center gap-[1.5vw] p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
              <div className="w-[2.2vw] h-[2.2vw] rounded flex items-center justify-center font-display font-800 text-[1.4vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>✓</div>
              <p className="font-body text-[2.3vw]" style={{ color: "#F8F7F4" }}>Platform tile selected</p>
            </div>
            <div className="flex items-center gap-[1.5vw] p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
              <div className="w-[2.2vw] h-[2.2vw] rounded flex items-center justify-center font-display font-800 text-[1.4vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>✓</div>
              <p className="font-body text-[2.3vw]" style={{ color: "#F8F7F4" }}>Design objective chosen</p>
            </div>
            <div className="flex items-center gap-[1.5vw] p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
              <div className="w-[2.2vw] h-[2.2vw] rounded flex items-center justify-center font-display font-800 text-[1.4vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>✓</div>
              <div>
                <p className="font-body text-[2.3vw]" style={{ color: "#F8F7F4" }}>Status bar shows <span style={{ color: "#C8A84B" }}>"Engine ready"</span></p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
