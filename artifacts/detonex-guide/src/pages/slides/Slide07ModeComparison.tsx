export default function Slide07ModeComparison() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[8vh] left-[6vw] right-[6vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Reference</p>
        <h2 className="font-display font-800 text-[5.5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#F8F7F4" }}>Mode Comparison</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2vw]">
          <div className="flex-1 rounded-[0.8vw] overflow-hidden">
            <div className="p-[2vh_2vw]" style={{ background: "#243044" }}>
              <p className="font-display font-800 text-[3.5vw] tracking-wide" style={{ color: "rgba(248,247,244,0.5)" }}>Simple</p>
            </div>
            <div className="p-[2.5vh_2vw] flex flex-col gap-[1.5vh]" style={{ background: "#EDEAE3" }}>
              <div className="flex items-center gap-[1vw]">
                <div className="w-[1.5vw] h-[1.5vw] rounded-full flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Platform selection</p>
              </div>
              <div className="flex items-center gap-[1vw]">
                <div className="w-[1.5vw] h-[1.5vw] rounded-full flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Design objective</p>
              </div>
              <div className="flex items-center gap-[1vw]">
                <div className="w-[1.5vw] h-[1.5vw] rounded-full flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Constraints field</p>
              </div>
            </div>
          </div>

          <div className="flex-1 rounded-[0.8vw] overflow-hidden" style={{ outline: "0.25vw solid #C8A84B" }}>
            <div className="p-[2vh_2vw]" style={{ background: "#C8A84B" }}>
              <p className="font-display font-800 text-[3.5vw] tracking-wide" style={{ color: "#1A2332" }}>Advanced</p>
            </div>
            <div className="p-[2.5vh_2vw] flex flex-col gap-[1.5vh]" style={{ background: "#F8F7F4" }}>
              <div className="flex items-center gap-[1vw]">
                <div className="w-[1.5vw] h-[1.5vw] rounded-full flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.2vw] font-600" style={{ color: "#1A2332" }}>Everything in Simple, plus:</p>
              </div>
              <div className="flex items-center gap-[1vw]">
                <div className="w-[1.5vw] h-[1.5vw] rounded-full flex-shrink-0" style={{ background: "#1A2332" }} />
                <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Existing Composition input</p>
              </div>
              <div className="flex items-center gap-[1vw]">
                <div className="w-[1.5vw] h-[1.5vw] rounded-full flex-shrink-0" style={{ background: "#1A2332" }} />
                <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Advanced Physics Settings</p>
              </div>
              <p className="font-body text-[2vw] font-600 mt-[1vh] px-[1vw] py-[0.8vh] rounded" style={{ color: "#1A2332", background: "rgba(200,168,75,0.25)" }}>Recommended starting point</p>
            </div>
          </div>

          <div className="flex-1 rounded-[0.8vw] overflow-hidden">
            <div className="p-[2vh_2vw]" style={{ background: "#243044" }}>
              <p className="font-display font-800 text-[3.5vw] tracking-wide" style={{ color: "rgba(248,247,244,0.5)" }}>Expert</p>
            </div>
            <div className="p-[2.5vh_2vw] flex flex-col gap-[1.5vh]" style={{ background: "#EDEAE3" }}>
              <div className="flex items-center gap-[1vw]">
                <div className="w-[1.5vw] h-[1.5vw] rounded-full flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Everything in Advanced, plus:</p>
              </div>
              <div className="flex items-center gap-[1vw]">
                <div className="w-[1.5vw] h-[1.5vw] rounded-full flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Custom JWL Parameters</p>
              </div>
              <div className="flex items-center gap-[1vw]">
                <div className="w-[1.5vw] h-[1.5vw] rounded-full flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>BKW EOS calibration controls</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
