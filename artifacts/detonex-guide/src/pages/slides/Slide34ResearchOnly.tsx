export default function Slide34ResearchOnly() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, #1A2332 0%, #243044 70%, #1A2332 100%)" }} />
      <div className="absolute top-0 right-0 w-[40vw] h-full opacity-8" style={{ background: "repeating-linear-gradient(90deg, #C8A84B 0px, #C8A84B 1px, transparent 1px, transparent 40px)" }} />
      <div className="absolute top-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute inset-0 flex flex-col items-center justify-center px-[10vw] text-center">
        <div className="w-[8vw] h-[8vw] rounded-full mb-[4vh] flex items-center justify-center border-[0.3vw]" style={{ borderColor: "#C8A84B" }}>
          <div className="w-[5vw] h-[5vw] rounded-full" style={{ background: "#C8A84B", opacity: 0.3 }} />
          <svg className="absolute" width="4vw" height="4vw" viewBox="0 0 40 40">
            <text x="20" y="28" textAnchor="middle" fontSize="26" fontWeight="bold" fill="#C8A84B">!</text>
          </svg>
        </div>

        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[2vh]" style={{ color: "#C8A84B", letterSpacing: "0.25em" }}>Important Notice</p>
        <h2 className="font-display font-800 text-[5.5vw] leading-none tracking-tight mb-[4vh]" style={{ color: "#F8F7F4" }}>Research Use Only</h2>
        <div className="w-[8vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <p className="font-body text-[2.6vw] leading-relaxed mb-[2.5vh]" style={{ color: "rgba(248,247,244,0.85)", maxWidth: "70vw" }}>
          All simulation outputs must be independently verified by qualified experts before any experimental use.
        </p>
        <p className="font-body text-[2.3vw] leading-relaxed mb-[5vh]" style={{ color: "rgba(248,247,244,0.6)", maxWidth: "65vw" }}>
          Energetic materials carry inherent hazards. Consult your institution's safety committee and applicable national regulations before laboratory or field work.
        </p>

        <div className="flex items-center gap-[1.5vw]">
          <div className="w-[3.5vw] h-[3.5vw] rounded-full border-[0.2vw] flex items-center justify-center" style={{ borderColor: "#C8A84B" }}>
            <div className="w-[2vw] h-[2vw] rounded-full" style={{ background: "#C8A84B" }} />
          </div>
          <p className="font-display font-700 text-[2.5vw] tracking-wider" style={{ color: "#C8A84B", letterSpacing: "0.15em" }}>VALYRIS SYSTEMS — DETONEX v2026</p>
        </div>
      </div>
    </div>
  );
}
