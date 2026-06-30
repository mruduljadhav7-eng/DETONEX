const base = import.meta.env.BASE_URL;

export default function Slide15ExistingComposition() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[6vh] left-[5vw] right-[5vw]">
        <div className="flex items-center gap-[1.5vw] mb-[0.6vh]">
          <div className="w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>6</div>
          <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Step 6 — Optional</p>
        </div>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Existing Composition</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1">
            <div className="rounded-[0.6vw] overflow-hidden border mb-[2vh]" style={{ borderColor: "#CCCAB8" }}>
              <img src={`${base}screenshot-existing-composition.jpg`} crossOrigin="anonymous" alt="Existing Composition accordion" className="w-full" style={{ height: "28vh", objectFit: "cover", objectPosition: "top center" }} />
            </div>
            <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Click to expand the accordion. Enter ingredient names and mass fractions (%) for your baseline formulation.</p>
            </div>
          </div>

          <div className="w-[38vw] flex flex-col gap-[2vh]">
            <div className="flex items-start gap-[1.5vw]">
              <div className="flex-shrink-0 w-[2.8vw] h-[2.8vw] rounded-full flex items-center justify-center font-display font-700 text-[1.5vw]" style={{ background: "#1A2332", color: "#C8A84B" }}>1</div>
              <p className="font-body text-[2.3vw] pt-[0.3vw]" style={{ color: "#1A2332" }}>Enables physics computation on your given composition — see real outputs for a known formulation</p>
            </div>
            <div className="flex items-start gap-[1.5vw]">
              <div className="flex-shrink-0 w-[2.8vw] h-[2.8vw] rounded-full flex items-center justify-center font-display font-700 text-[1.5vw]" style={{ background: "#1A2332", color: "#C8A84B" }}>2</div>
              <p className="font-body text-[2.3vw] pt-[0.3vw]" style={{ color: "#1A2332" }}>AI engine uses it as a reference point — new candidates are generated as improvements or alternatives</p>
            </div>
            <div className="flex items-start gap-[1.5vw]">
              <div className="flex-shrink-0 w-[2.8vw] h-[2.8vw] rounded-full flex items-center justify-center font-display font-700 text-[1.5vw]" style={{ background: "#4A5568", color: "#F8F7F4" }}>—</div>
              <p className="font-body text-[2.3vw] pt-[0.3vw]" style={{ color: "#4A5568" }}>Leave blank to allow an unconstrained search across all compatible formulations</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
