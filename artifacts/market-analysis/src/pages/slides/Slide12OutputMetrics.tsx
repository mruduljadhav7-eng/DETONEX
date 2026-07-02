export default function Slide12OutputMetrics() {
  function Bar({ tool, count, isDetonex }: { tool: string; count: number; isDetonex?: boolean }) {
    const max = 35;
    const pct = (count / max) * 100;
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "1.5vw" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", fontWeight: isDetonex ? 700 : 400, color: isDetonex ? "#1A2332" : "#4A5568", width: "14vw", flexShrink: 0 }}>
          {tool}
        </div>
        <div style={{ flex: 1, height: "4.8vh", background: "#EDEAE3", borderRadius: "0.25vw", position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: pct + "%", background: isDetonex ? "#1A2332" : "#C8A84B", borderRadius: "0.25vw", opacity: isDetonex ? 1 : 0.55 }} />
          <div style={{ position: "absolute", left: "1vw", top: "50%", transform: "translateY(-50%)", fontFamily: "var(--font-display-family)", fontSize: "2.8vw", fontWeight: 800, color: isDetonex ? "#F8F7F4" : "#1A2332" }}>
            {count}{isDetonex ? "+" : ""}
          </div>
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 600, color: "#4A5568", width: "12vw", flexShrink: 0, textAlign: "right" }}>
          {isDetonex ? "6 result tabs" : count < 10 ? "single domain" : "2–3 domains"}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "7vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 3 — Head-to-Head Comparison
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1.5vh" }}>
          Output Metrics Breadth
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", fontWeight: 400, color: "#4A5568", marginBottom: "4vh" }}>
          Distinct quantified output metrics produced per simulation run
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "2vh", flex: 1, justifyContent: "center" }}>
          <Bar tool="Detonex" count={35} isDetonex />
          <Bar tool="EXPLO5" count={14} />
          <Bar tool="CHEETAH" count={9} />
          <Bar tool="ICT" count={11} />
          <Bar tool="ProPEP" count={6} />
          <Bar tool="BurnSim" count={8} />
          <Bar tool="ROCSIM" count={5} />
        </div>

        <div style={{ borderLeft: "0.3vw solid #C8A84B", paddingLeft: "1.5vw", marginTop: "3vh" }}>
          <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", fontWeight: 600, color: "#1A2332", lineHeight: 1.4 }}>
            Detonex delivers 35+ output metrics across 6 result tabs: Overview, Rocket Performance, IB Pressure/Velocity, Detonation, Stability, and Sensitivity — all in a single run.
          </div>
        </div>
      </div>
    </div>
  );
}
