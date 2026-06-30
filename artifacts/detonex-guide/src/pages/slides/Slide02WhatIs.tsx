export default function Slide02WhatIs() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute top-0 right-0 w-[28vw] h-full" style={{ background: "#EDEAE3" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[8vh] left-[5vw] right-[30vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[1vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Overview</p>
        <h2 className="font-display font-800 text-[5.5vw] leading-none tracking-tight mb-[1.5vh]" style={{ color: "#1A2332" }}>What Is Detonex?</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex flex-col gap-[2.8vh]">
          <div className="flex items-start gap-[2vw]">
            <div className="flex-shrink-0 w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.6vw]" style={{ background: "#1A2332", color: "#C8A84B" }}>1</div>
            <p className="font-body text-[2.8vw] font-400 leading-tight pt-[0.3vw]" style={{ color: "#1A2332" }}>AI-assisted energetic formulation and ballistics modelling platform</p>
          </div>
          <div className="flex items-start gap-[2vw]">
            <div className="flex-shrink-0 w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.6vw]" style={{ background: "#1A2332", color: "#C8A84B" }}>2</div>
            <p className="font-body text-[2.8vw] font-400 leading-tight pt-[0.3vw]" style={{ color: "#1A2332" }}>Physics engine covering interior ballistics, rocket propulsion, detonation, and stability</p>
          </div>
          <div className="flex items-start gap-[2vw]">
            <div className="flex-shrink-0 w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.6vw]" style={{ background: "#1A2332", color: "#C8A84B" }}>3</div>
            <p className="font-body text-[2.8vw] font-400 leading-tight pt-[0.3vw]" style={{ color: "#1A2332" }}>Three operating modes: Simple, Advanced, Expert</p>
          </div>
          <div className="flex items-start gap-[2vw]">
            <div className="flex-shrink-0 w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.6vw]" style={{ background: "#1A2332", color: "#C8A84B" }}>4</div>
            <p className="font-body text-[2.8vw] font-400 leading-tight pt-[0.3vw]" style={{ color: "#1A2332" }}>Supports seven delivery platform types</p>
          </div>
        </div>
      </div>

      <div className="absolute top-[8vh] right-[3vw] w-[22vw] flex flex-col gap-[2vh]">
        <div className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#1A2332" }}>
          <p className="font-display font-800 text-[3.5vw] leading-none" style={{ color: "#C8A84B" }}>2,001</p>
          <p className="font-body text-[1.9vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.75)" }}>Ingredients</p>
        </div>
        <div className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#1A2332" }}>
          <p className="font-display font-800 text-[3.5vw] leading-none" style={{ color: "#C8A84B" }}>525</p>
          <p className="font-body text-[1.9vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.75)" }}>Reactions</p>
        </div>
        <div className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#1A2332" }}>
          <p className="font-display font-800 text-[3.5vw] leading-none" style={{ color: "#C8A84B" }}>7</p>
          <p className="font-body text-[1.9vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.75)" }}>Platforms</p>
        </div>
      </div>
    </div>
  );
}
