export default function Slide19ResultsModal() {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#F8F7F4" }}>The Results Modal — Structure</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="w-[46vw] flex-shrink-0">
            <img
              src={`${base}screenshot-results-modal.jpg`}
              alt="Detonex Results Modal showing sidebar tabs and right content panel"
              className="w-full rounded-[0.6vw]"
              style={{ border: "1px solid rgba(200,168,75,0.25)" }}
            />
            <p className="font-body text-[1.7vw] mt-[0.8vh] text-center" style={{ color: "rgba(200,168,75,0.6)" }}>Left sidebar · six result tabs · A/B/C candidate selector</p>
          </div>

          <div className="flex-1 flex flex-col gap-[1.5vh]">
            <p className="font-display font-700 text-[2.2vw] mb-[0.3vh]" style={{ color: "#C8A84B" }}>Right panel — six result tabs</p>
            <div className="grid gap-[1vh]" style={{ gridTemplateColumns: "1fr 1fr" }}>
              {[
                ["Overview","Composition summary"],
                ["Rocket Perf.","Isp, thrust, C*"],
                ["Interior Bal.","Pressure, velocity"],
                ["Detonation","VoD, PCJ, TNT eq."],
                ["Stability","Shelf-life, thermal"],
                ["Sensitivity","Impact, friction, ESD"],
              ].map(([t, d]) => (
                <div key={t} className="p-[1.2vh_1.2vw] rounded-[0.5vw]" style={{ background: "#243044" }}>
                  <p className="font-display font-700 text-[1.8vw]" style={{ color: "#F8F7F4" }}>{t}</p>
                  <p className="font-body text-[1.6vw] mt-[0.2vh]" style={{ color: "rgba(248,247,244,0.5)" }}>{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-[0.5vh] p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "rgba(200,168,75,0.12)", border: "1px solid rgba(200,168,75,0.3)" }}>
              <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>Switching candidates (A/B/C) reloads all six tabs.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
