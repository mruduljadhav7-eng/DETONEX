const base = import.meta.env.BASE_URL;

export default function Slide12DesignObjective() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[6vh] left-[5vw] right-[5vw]">
        <div className="flex items-center gap-[1.5vw] mb-[0.6vh]">
          <div className="w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>3</div>
          <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Step 3</p>
        </div>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Set a Design Objective</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1">
            <div className="rounded-[0.6vw] overflow-hidden border mb-[2vh]" style={{ borderColor: "#CCCAB8" }}>
              <img src={`${base}screenshot-design-objective.jpg`} crossOrigin="anonymous" alt="Design Objective dropdown" className="w-full" style={{ height: "30vh", objectFit: "cover", objectPosition: "top center" }} />
            </div>
            <p className="font-body text-[2.4vw] leading-snug" style={{ color: "#1A2332" }}>Select the primary performance goal from the dropdown. The objective focuses the AI formulation search on your specific requirement.</p>
          </div>

          <div className="w-[35vw] flex flex-col gap-[1.5vh]">
            <p className="font-display font-700 text-[2.4vw] mb-[0.5vh]" style={{ color: "#1A2332" }}>Example objectives</p>
            <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="w-[0.5vw] h-full flex-shrink-0 rounded" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Maximum Isp</p>
            </div>
            <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="w-[0.5vw] h-full flex-shrink-0 rounded" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Target muzzle velocity</p>
            </div>
            <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="w-[0.5vw] h-full flex-shrink-0 rounded" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Minimum pressure peak</p>
            </div>
            <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="w-[0.5vw] h-full flex-shrink-0 rounded" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Desired burn time</p>
            </div>
            <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="w-[0.5vw] h-full flex-shrink-0 rounded" style={{ background: "#C8A84B" }} />
              <p className="font-body text-[2.2vw]" style={{ color: "#1A2332" }}>Gas output volume</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
