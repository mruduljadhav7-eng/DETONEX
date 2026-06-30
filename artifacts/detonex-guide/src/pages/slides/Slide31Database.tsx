export default function Slide31Database() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Tool Reference</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Database — Material Library</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 flex flex-col gap-[2vh]">
            <div className="flex gap-[2.5vw]">
              <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#1A2332" }}>
                <p className="font-display font-800 text-[5vw] leading-none" style={{ color: "#C8A84B" }}>2,001</p>
                <p className="font-body text-[2.1vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.7)" }}>Ingredients indexed with thermochemical properties</p>
              </div>
              <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#1A2332" }}>
                <p className="font-display font-800 text-[5vw] leading-none" style={{ color: "#C8A84B" }}>525</p>
                <p className="font-body text-[2.1vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.7)" }}>Reactions and decomposition pathways</p>
              </div>
            </div>

            <div className="flex flex-col gap-[1.5vh]">
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>CEA engine reference data for combustion products</p>
              </div>
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Search by ingredient name, CAS number, or UN hazard class</p>
              </div>
              <div className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>Use as reference when entering the Existing Composition field</p>
              </div>
            </div>
          </div>

          <div className="w-[26vw] flex flex-col gap-[2vh] justify-center">
            <div className="p-[2.5vh_2vw] rounded-[0.8vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.4vw] mb-[0.6vh]" style={{ color: "#1A2332" }}>Access</p>
              <p className="font-body text-[2.1vw]" style={{ color: "#4A5568" }}>Database button in the toolbar. Opens as a panel alongside the main designer.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
