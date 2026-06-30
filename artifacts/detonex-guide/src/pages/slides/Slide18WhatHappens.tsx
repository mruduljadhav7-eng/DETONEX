export default function Slide18WhatHappens() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Under the Hood</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>What Happens During Simulation</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex flex-col gap-[2vh]">
          <div className="flex items-center gap-[2.5vw]">
            <div className="flex-shrink-0 w-[3vw] h-[3vw] rounded-full flex items-center justify-center font-display font-800 text-[1.6vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>1</div>
            <div className="flex-1 p-[1.8vh_2vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-body text-[2.4vw]" style={{ color: "#1A2332" }}>Request sent to Ballistics Engine API</p>
            </div>
          </div>
          <div className="flex items-center gap-[2.5vw]">
            <div className="flex-shrink-0 w-[3vw] h-[3vw] rounded-full flex items-center justify-center font-display font-800 text-[1.6vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>2</div>
            <div className="flex-1 p-[1.8vh_2vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-body text-[2.4vw]" style={{ color: "#1A2332" }}>AI generates 1–3 candidate formulations, labelled A, B, C</p>
            </div>
          </div>
          <div className="flex items-center gap-[2.5vw]">
            <div className="flex-shrink-0 w-[3vw] h-[3vw] rounded-full flex items-center justify-center font-display font-800 text-[1.6vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>3</div>
            <div className="flex-1 p-[1.8vh_2vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-body text-[2.4vw]" style={{ color: "#1A2332" }}>CEA thermodynamics calculates combustion products and flame temperature</p>
            </div>
          </div>
          <div className="flex items-center gap-[2.5vw]">
            <div className="flex-shrink-0 w-[3vw] h-[3vw] rounded-full flex items-center justify-center font-display font-800 text-[1.6vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>4</div>
            <div className="flex-1 p-[1.8vh_2vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-body text-[2.4vw]" style={{ color: "#1A2332" }}>Interior ballistics or rocket solver integrates the pressure-time history</p>
            </div>
          </div>
          <div className="flex items-center gap-[2.5vw]">
            <div className="flex-shrink-0 w-[3vw] h-[3vw] rounded-full flex items-center justify-center font-display font-800 text-[1.6vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>5</div>
            <div className="flex-1 p-[1.8vh_2vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-body text-[2.4vw]" style={{ color: "#1A2332" }}>Detonation, stability, and sensitivity properties computed per candidate</p>
            </div>
          </div>
          <div className="flex items-center gap-[2.5vw]">
            <div className="flex-shrink-0 w-[3vw] h-[3vw] rounded-full flex items-center justify-center font-display font-800 text-[1.6vw]" style={{ background: "#1A2332", color: "#C8A84B" }}>6</div>
            <div className="flex-1 p-[1.8vh_2vw] rounded-[0.5vw]" style={{ background: "#1A2332" }}>
              <p className="font-body text-[2.4vw] font-600" style={{ color: "#C8A84B" }}>Results modal opens automatically on completion</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
