const base = import.meta.env.BASE_URL;

export default function Slide14AdditionalNotes() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[6vh] left-[5vw] right-[5vw]">
        <div className="flex items-center gap-[1.5vw] mb-[0.6vh]">
          <div className="w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>5</div>
          <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Step 5</p>
        </div>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Additional Notes</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1">
            <div className="rounded-[0.6vw] overflow-hidden border mb-[2vh]" style={{ borderColor: "#CCCAB8" }}>
              <img src={`${base}screenshot-additional-notes.jpg`} crossOrigin="anonymous" alt="Additional Notes field" className="w-full" style={{ height: "32vh", objectFit: "cover", objectPosition: "top center" }} />
            </div>
          </div>

          <div className="w-[40vw] flex flex-col gap-[2.5vh] justify-center">
            <p className="font-body text-[2.5vw] leading-snug" style={{ color: "#1A2332" }}>Free-form field for application context, target specifications, and environmental conditions.</p>
            <div className="w-full h-[0.2vh]" style={{ background: "#CCCAB8" }} />
            <p className="font-body text-[2.2vw] leading-relaxed" style={{ color: "#4A5568" }}>Use this to provide deployment context not captured by the platform or objective selectors — operating temperature range, required service life, platform integration constraints, or relevant test standards.</p>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>This field is optional</p>
              <p className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Additional context improves formulation relevance but is not required to run the simulation.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
