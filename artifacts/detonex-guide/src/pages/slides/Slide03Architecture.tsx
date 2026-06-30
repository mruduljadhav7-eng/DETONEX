export default function Slide03Architecture() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>System</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Engine Architecture</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex items-center gap-[2vw]">
          <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#1A2332" }}>
            <p className="font-display font-800 text-[2.4vw] tracking-wide mb-[1vh]" style={{ color: "#C8A84B" }}>DETONEX UI</p>
            <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>React Frontend</p>
            <p className="font-body text-[1.8vw] mt-[0.8vh]" style={{ color: "rgba(248,247,244,0.5)" }}>User inputs, results display</p>
          </div>

          <div className="flex flex-col items-center gap-[0.5vh] flex-shrink-0">
            <div className="w-[6vw] h-[0.3vh]" style={{ background: "#C8A84B" }} />
            <p className="font-body text-[1.7vw] font-600" style={{ color: "#C8A84B" }}>HTTP / JSON</p>
            <div className="w-[6vw] h-[0.3vh]" style={{ background: "#C8A84B" }} />
          </div>

          <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#243044" }}>
            <p className="font-display font-800 text-[2.4vw] tracking-wide mb-[1vh]" style={{ color: "#C8A84B" }}>BALLISTICS ENGINE</p>
            <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>Python / FastAPI</p>
            <p className="font-body text-[1.8vw] mt-[0.8vh]" style={{ color: "rgba(248,247,244,0.5)" }}>Port 8001</p>
          </div>
        </div>

        <div className="flex gap-[2vw] mt-[3vh]">
          <div className="flex-1 p-[2vh_1.8vw] rounded-[0.6vw] border-l-[0.4vw]" style={{ background: "#EDEAE3", borderColor: "#C8A84B" }}>
            <p className="font-display font-700 text-[2.2vw] mb-[0.5vh]" style={{ color: "#1A2332" }}>BKW EOS</p>
            <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Detonation equation of state</p>
          </div>
          <div className="flex-1 p-[2vh_1.8vw] rounded-[0.6vw] border-l-[0.4vw]" style={{ background: "#EDEAE3", borderColor: "#C8A84B" }}>
            <p className="font-display font-700 text-[2.2vw] mb-[0.5vh]" style={{ color: "#1A2332" }}>CEA</p>
            <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Combustion thermodynamics</p>
          </div>
          <div className="flex-1 p-[2vh_1.8vw] rounded-[0.6vw] border-l-[0.4vw]" style={{ background: "#EDEAE3", borderColor: "#C8A84B" }}>
            <p className="font-display font-700 text-[2.2vw] mb-[0.5vh]" style={{ color: "#1A2332" }}>IB Solver</p>
            <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Interior ballistics integration</p>
          </div>
          <div className="flex-1 p-[2vh_1.8vw] rounded-[0.6vw] border-l-[0.4vw]" style={{ background: "#EDEAE3", borderColor: "#C8A84B" }}>
            <p className="font-display font-700 text-[2.2vw] mb-[0.5vh]" style={{ color: "#1A2332" }}>Rocket</p>
            <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>BATES grain + thrust model</p>
          </div>
        </div>

        <div className="mt-[3vh] flex items-center gap-[1.5vw] px-[1.5vw] py-[1.5vh] rounded-[0.5vw]" style={{ background: "rgba(200,168,75,0.12)", border: "1px solid rgba(200,168,75,0.4)" }}>
          <div className="w-[1.2vw] h-[1.2vw] rounded-full" style={{ background: "#22c55e" }} />
          <p className="font-body text-[2.2vw] font-600" style={{ color: "#1A2332" }}>Status bar indicator: <span style={{ color: "#C8A84B" }}>"Engine ready"</span> confirms the backend is reachable before running a simulation.</p>
        </div>
      </div>
    </div>
  );
}
