export default function Slide14UXComparison() {
  function ScoreRow({ axis, detonex, explo5, cheetah, propep, burnsim }: {
    axis: string; detonex: number; explo5: number; cheetah: number; propep: number; burnsim: number;
  }) {
    function Pip({ score, isDetonex }: { score: number; isDetonex?: boolean }) {
      return (
        <div style={{ display: "flex", gap: "0.3vw", alignItems: "center" }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
            <div
              key={i}
              style={{
                width: isDetonex ? "1.3vw" : "1vw",
                height: isDetonex ? "1.3vw" : "1vw",
                borderRadius: "50%",
                background: i <= score ? (isDetonex ? "#C8A84B" : "#1A2332") : "#EDEAE3",
                opacity: i <= score ? 1 : 1,
              }}
            />
          ))}
        </div>
      );
    }

    return (
      <tr style={{ borderBottom: "0.15vh solid #EDEAE3" }}>
        <td style={{ padding: "1.8vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.7vw", fontWeight: 600, color: "#1A2332", width: "18vw" }}>{axis}</td>
        <td style={{ padding: "1.8vh 1.2vw", background: "#f0fdf4" }}><Pip score={detonex} isDetonex /></td>
        <td style={{ padding: "1.8vh 1.2vw" }}><Pip score={explo5} /></td>
        <td style={{ padding: "1.8vh 1.2vw" }}><Pip score={cheetah} /></td>
        <td style={{ padding: "1.8vh 1.2vw" }}><Pip score={propep} /></td>
        <td style={{ padding: "1.8vh 1.2vw" }}><Pip score={burnsim} /></td>
      </tr>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 3 — Head-to-Head Comparison
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "3vh" }}>
          User Experience Comparison
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#1A2332" }}>
              <th style={{ textAlign: "left", padding: "1.4vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 700, color: "#C8A84B", width: "18vw" }}>Attribute</th>
              <th style={{ textAlign: "center", padding: "1.4vh 1vw", fontFamily: "var(--font-display-family)", fontSize: "2.3vw", fontWeight: 800, color: "#C8A84B" }}>DETONEX</th>
              <th style={{ textAlign: "center", padding: "1.4vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "rgba(248,247,244,0.75)" }}>EXPLO5</th>
              <th style={{ textAlign: "center", padding: "1.4vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "rgba(248,247,244,0.75)" }}>CHEETAH</th>
              <th style={{ textAlign: "center", padding: "1.4vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "rgba(248,247,244,0.75)" }}>ProPEP</th>
              <th style={{ textAlign: "center", padding: "1.4vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "rgba(248,247,244,0.75)" }}>BurnSim</th>
            </tr>
          </thead>
          <tbody>
            <ScoreRow axis="Ease of Use" detonex={9} explo5={5} cheetah={2} propep={2} burnsim={8} />
            <ScoreRow axis="Input Flexibility" detonex={10} explo5={5} cheetah={4} propep={3} burnsim={3} />
            <ScoreRow axis="Output Richness" detonex={10} explo5={5} cheetah={4} propep={2} burnsim={3} />
            <ScoreRow axis="Workflow Integration" detonex={9} explo5={3} cheetah={2} propep={1} burnsim={3} />
            <ScoreRow axis="Offline Capability" detonex={10} explo5={7} cheetah={6} propep={9} burnsim={8} />
          </tbody>
        </table>

        <div style={{ display: "flex", gap: "2vw", marginTop: "3vh", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
            <div style={{ width: "1.3vw", height: "1.3vw", borderRadius: "50%", background: "#C8A84B" }} />
            <span style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#4A5568" }}>Detonex</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
            <div style={{ width: "1vw", height: "1vw", borderRadius: "50%", background: "#1A2332" }} />
            <span style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#4A5568" }}>Competitor (filled = score out of 10)</span>
          </div>
          <div style={{ marginLeft: "auto", fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 700, color: "#16a34a" }}>
            Detonex leads on 4 of 5 axes — the only platform scoring above 7 across all dimensions
          </div>
        </div>
      </div>
    </div>
  );
}
