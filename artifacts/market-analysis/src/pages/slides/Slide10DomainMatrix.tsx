export default function Slide10DomainMatrix() {
  const G = "#16a34a";
  const A = "#ca8a04";
  const R = "#dc2626";
  const gbg = "#f0fdf4";
  const abg = "#fefce8";
  const rbg = "#fef2f2";

  function Cell({ v }: { v: "G" | "A" | "R" }) {
    const label = v === "G" ? "+" : v === "A" ? "~" : "-";
    const color = v === "G" ? G : v === "A" ? A : R;
    const bg = v === "G" ? gbg : v === "A" ? abg : rbg;
    return (
      <td
        style={{
          textAlign: "center",
          padding: "0.8vh 0.5vw",
          background: bg,
          fontFamily: "var(--font-display-family)",
          fontSize: "2.1vw",
          fontWeight: 800,
          color,
          borderRight: "0.15vh solid #EDEAE3",
        }}
      >
        {label}
      </td>
    );
  }

  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#F8F7F4" }}
    >
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />

      <div className="relative h-full flex flex-col" style={{ paddingLeft: "5vw", paddingRight: "5vw", paddingTop: "4.5vh", paddingBottom: "3.5vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.5vh" }}>
          Section 3 — Head-to-Head Comparison
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1.6vh" }}>
          Physics Domain Coverage Matrix
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#1A2332" }}>
                <th style={{ textAlign: "left", padding: "1vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 700, color: "#C8A84B", borderRight: "0.15vh solid rgba(255,255,255,0.1)", width: "18vw" }}>
                  Physics Domain
                </th>
                <th style={{ textAlign: "center", padding: "1vh 0.5vw", fontFamily: "var(--font-display-family)", fontSize: "1.7vw", fontWeight: 800, color: "#C8A84B", borderRight: "0.15vh solid rgba(255,255,255,0.1)" }}>
                  DETONEX
                </th>
                <th style={{ textAlign: "center", padding: "1vh 0.5vw", fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 600, color: "rgba(248,247,244,0.75)", borderRight: "0.15vh solid rgba(255,255,255,0.1)" }}>
                  EXPLO5
                </th>
                <th style={{ textAlign: "center", padding: "1vh 0.5vw", fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 600, color: "rgba(248,247,244,0.75)", borderRight: "0.15vh solid rgba(255,255,255,0.1)" }}>
                  CHEETAH
                </th>
                <th style={{ textAlign: "center", padding: "1vh 0.5vw", fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 600, color: "rgba(248,247,244,0.75)", borderRight: "0.15vh solid rgba(255,255,255,0.1)" }}>
                  ICT
                </th>
                <th style={{ textAlign: "center", padding: "1vh 0.5vw", fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 600, color: "rgba(248,247,244,0.75)", borderRight: "0.15vh solid rgba(255,255,255,0.1)" }}>
                  ProPEP
                </th>
                <th style={{ textAlign: "center", padding: "1vh 0.5vw", fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 600, color: "rgba(248,247,244,0.75)", borderRight: "0.15vh solid rgba(255,255,255,0.1)" }}>
                  BurnSim
                </th>
                <th style={{ textAlign: "center", padding: "1vh 0.5vw", fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 600, color: "rgba(248,247,244,0.75)", borderRight: "0.15vh solid rgba(255,255,255,0.1)" }}>
                  ROCSIM
                </th>
                <th style={{ textAlign: "center", padding: "1vh 0.5vw", fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 600, color: "rgba(248,247,244,0.75)" }}>
                  NASA CEA
                </th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: "0.15vh solid #EDEAE3" }}>
                <td style={{ padding: "0.85vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 600, color: "#1A2332", borderRight: "0.15vh solid #EDEAE3" }}>Thermochemistry</td>
                <Cell v="G" /><Cell v="G" /><Cell v="G" /><Cell v="G" /><Cell v="G" /><Cell v="R" /><Cell v="R" /><Cell v="G" />
              </tr>
              <tr style={{ borderBottom: "0.15vh solid #EDEAE3", background: "#FAFAF8" }}>
                <td style={{ padding: "0.85vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 600, color: "#1A2332", borderRight: "0.15vh solid #EDEAE3" }}>Rocket Motor IB</td>
                <Cell v="G" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="A" /><Cell v="G" /><Cell v="R" /><Cell v="A" />
              </tr>
              <tr style={{ borderBottom: "0.15vh solid #EDEAE3" }}>
                <td style={{ padding: "0.85vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 600, color: "#1A2332", borderRight: "0.15vh solid #EDEAE3" }}>Gun / Mortar IB</td>
                <Cell v="G" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" />
              </tr>
              <tr style={{ borderBottom: "0.15vh solid #EDEAE3", background: "#FAFAF8" }}>
                <td style={{ padding: "0.85vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 600, color: "#1A2332", borderRight: "0.15vh solid #EDEAE3" }}>Detonation / EOS</td>
                <Cell v="G" /><Cell v="G" /><Cell v="G" /><Cell v="A" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="A" />
              </tr>
              <tr style={{ borderBottom: "0.15vh solid #EDEAE3" }}>
                <td style={{ padding: "0.85vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 600, color: "#1A2332", borderRight: "0.15vh solid #EDEAE3" }}>Sensitivity</td>
                <Cell v="G" /><Cell v="A" /><Cell v="A" /><Cell v="A" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" />
              </tr>
              <tr style={{ borderBottom: "0.15vh solid #EDEAE3", background: "#FAFAF8" }}>
                <td style={{ padding: "0.85vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 600, color: "#1A2332", borderRight: "0.15vh solid #EDEAE3" }}>Stability / Ageing</td>
                <Cell v="G" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" />
              </tr>
              <tr style={{ borderBottom: "0.15vh solid #EDEAE3" }}>
                <td style={{ padding: "0.85vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 600, color: "#1A2332", borderRight: "0.15vh solid #EDEAE3" }}>Burn Rate Law</td>
                <Cell v="G" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="A" /><Cell v="G" /><Cell v="R" /><Cell v="R" />
              </tr>
              <tr>
                <td style={{ padding: "0.85vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 600, color: "#1A2332", borderRight: "0.15vh solid #EDEAE3" }}>Composition Optimiser</td>
                <Cell v="G" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" /><Cell v="R" />
              </tr>
            </tbody>
          </table>

          {/* Legend */}
          <div className="flex items-center" style={{ gap: "3vw", marginTop: "1.2vh" }}>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", fontWeight: 600, color: "#4A5568" }}>Legend:</div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6vw" }}>
              <div style={{ width: "1.7vw", height: "1.7vh", background: gbg, border: "0.15vw solid " + G, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontFamily: "var(--font-display-family)", fontSize: "1.8vw", fontWeight: 800, color: G }}>+</span>
              </div>
              <span style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#4A5568" }}>Full coverage</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6vw" }}>
              <div style={{ width: "1.7vw", height: "1.7vh", background: abg, border: "0.15vw solid " + A, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontFamily: "var(--font-display-family)", fontSize: "1.8vw", fontWeight: 800, color: A }}>~</span>
              </div>
              <span style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#4A5568" }}>Partial</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.6vw" }}>
              <div style={{ width: "1.7vw", height: "1.7vh", background: rbg, border: "0.15vw solid " + R, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontFamily: "var(--font-display-family)", fontSize: "1.8vw", fontWeight: 800, color: R }}>-</span>
              </div>
              <span style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#4A5568" }}>Not covered</span>
            </div>
            <div style={{ marginLeft: "auto", fontFamily: "var(--font-body-family)", fontSize: "1.8vw", fontWeight: 700, color: "#16a34a" }}>
              Detonex: 8/8 domains — the only full-coverage platform
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
