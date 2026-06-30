const base = import.meta.env.BASE_URL;

export default function Slide13Constraints() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[6vh] left-[5vw] right-[5vw]">
        <div className="flex items-center gap-[1.5vw] mb-[0.6vh]">
          <div className="w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>4</div>
          <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Step 4</p>
        </div>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Define Constraints</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="w-[30vw]">
            <div className="rounded-[0.6vw] overflow-hidden border mb-[2vh]" style={{ borderColor: "#CCCAB8" }}>
              <img src={`${base}screenshot-constraints.jpg`} crossOrigin="anonymous" alt="Constraints field" className="w-full" style={{ height: "28vh", objectFit: "cover", objectPosition: "top center" }} />
            </div>
            <p className="font-body text-[2.2vw] leading-snug" style={{ color: "#4A5568" }}>Enter regulatory, material availability, or process constraints in plain text. The AI engine treats these as hard limits during formulation search.</p>
          </div>

          <div className="flex-1 flex flex-col gap-[2vh]">
            <p className="font-display font-700 text-[2.4vw] mb-[0.5vh]" style={{ color: "#1A2332" }}>Example constraint strings</p>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#1A2332" }}>
              <p className="font-body text-[2vw] font-600 mb-[0.3vh]" style={{ color: "#C8A84B" }}>Regulatory</p>
              <p className="font-body text-[2.2vw]" style={{ color: "rgba(248,247,244,0.85)", fontFamily: "monospace" }}>No lead compounds; must use solvent-cast process</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#1A2332" }}>
              <p className="font-body text-[2vw] font-600 mb-[0.3vh]" style={{ color: "#C8A84B" }}>Performance floor</p>
              <p className="font-body text-[2.2vw]" style={{ color: "rgba(248,247,244,0.85)", fontFamily: "monospace" }}>Isp ≥ 250 s; no Schedule 1 precursors</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#1A2332" }}>
              <p className="font-body text-[2vw] font-600 mb-[0.3vh]" style={{ color: "#C8A84B" }}>Composition limit</p>
              <p className="font-body text-[2.2vw]" style={{ color: "rgba(248,247,244,0.85)", fontFamily: "monospace" }}>RDX content &lt; 30%; no nitroglycerine</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
