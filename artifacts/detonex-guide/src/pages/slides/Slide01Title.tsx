const base = import.meta.env.BASE_URL;

export default function Slide01Title() {
  return (
    <div className="relative w-screen h-screen overflow-hidden bg-primary">
      <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, #1A2332 0%, #243044 60%, #1A2332 100%)" }} />
      <div className="absolute top-0 right-0 w-[40vw] h-full opacity-10" style={{ background: "repeating-linear-gradient(90deg, #C8A84B 0px, #C8A84B 1px, transparent 1px, transparent 40px)" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute top-[8vh] left-[7vw]">
        <div className="flex items-center gap-[1.2vw] mb-[3vh]">
          <div className="w-[4vw] h-[4vw] rounded-full border-[0.25vw] flex items-center justify-center" style={{ borderColor: "#C8A84B" }}>
            <div className="w-[2.4vw] h-[2.4vw] rounded-full" style={{ background: "#C8A84B" }} />
          </div>
          <span className="font-display font-700 tracking-widest text-[1.8vw] uppercase" style={{ color: "#C8A84B", letterSpacing: "0.25em" }}>Valyris Systems</span>
        </div>
        <div className="w-[6vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />
        <h1 className="font-display font-800 leading-none tracking-tight text-[9vw] mb-[2vh]" style={{ color: "#F8F7F4", textWrap: "balance" }}>
          DETONEX
        </h1>
        <h2 className="font-display font-600 text-[4.2vw] tracking-wide mb-[5vh]" style={{ color: "#C8A84B", letterSpacing: "0.12em" }}>
          BALLISTICS DESIGNER
        </h2>
        <div className="w-[50vw] h-[0.15vh] mb-[3vh]" style={{ background: "rgba(200,168,75,0.4)" }} />
        <p className="font-body font-400 text-[2.2vw] mb-[1.2vh]" style={{ color: "rgba(248,247,244,0.75)" }}>
          Operator's User Guide
        </p>
        <p className="font-body font-400 text-[1.9vw]" style={{ color: "rgba(248,247,244,0.5)" }}>
          Version 2026 — For authorised research use only
        </p>
      </div>
      <div className="absolute bottom-[5vh] right-[6vw] text-right">
        <p className="font-body text-[1.8vw] font-600 tracking-widest uppercase" style={{ color: "rgba(200,168,75,0.6)", letterSpacing: "0.2em" }}>Confidential</p>
      </div>
    </div>
  );
}
