export default function Slide20OverviewTab() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 1 of 6</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Overview Tab</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 flex flex-col gap-[2vh]">
            <p className="font-body text-[2.4vw] leading-snug" style={{ color: "#1A2332" }}>Summary of the selected candidate formulation at a glance.</p>
            <div className="flex flex-col gap-[1.5vh]">
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Ingredient list with mass fractions (%)</p>
              </div>
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Predicted Isp (s), density (g/cm³), flame temperature (K)</p>
              </div>
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Oxygen balance (%)</p>
              </div>
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Compliance notes against entered constraints</p>
              </div>
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>AI reasoning narrative explaining the formulation choices</p>
              </div>
            </div>
          </div>

          <div className="w-[28vw] flex flex-col gap-[2vh]">
            <div className="p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#1A2332" }}>
              <p className="font-display font-800 text-[5vw] leading-none" style={{ color: "#C8A84B" }}>Isp</p>
              <p className="font-body text-[2.2vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.7)" }}>Specific impulse (s)</p>
              <p className="font-body text-[1.9vw] mt-[0.3vh]" style={{ color: "rgba(248,247,244,0.45)" }}>Primary performance metric</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw] text-center" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw]" style={{ color: "#1A2332" }}>Density</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>g/cm³</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw] text-center" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw]" style={{ color: "#1A2332" }}>Flame Temp.</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Kelvin</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
