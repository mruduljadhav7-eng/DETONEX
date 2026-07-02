export default function Slide13NovelFeatures() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 3 — Head-to-Head Comparison
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1vh" }}>
          Novel Features — Detonex Only
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 400, color: "#4A5568", marginBottom: "3.5vh" }}>
          Five capabilities with no equivalent in any competing platform
        </div>

        {/* Top row — 3 cards */}
        <div style={{ display: "flex", gap: "2vw", marginBottom: "2.5vh" }}>
          {/* Card 1 */}
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "3vh 2vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.4vw", fontWeight: 800, color: "#C8A84B", marginBottom: "1.2vh", letterSpacing: "0.05em" }}>
              01
            </div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 700, color: "#F8F7F4", lineHeight: 1.1, marginBottom: "1.2vh" }}>
              AI Composition Optimiser
            </div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 400, color: "rgba(248,247,244,0.7)", lineHeight: 1.4 }}>
              Multi-objective search producing 3 ranked formulation candidates. Optimises simultaneously for performance, sensitivity, and stability.
            </div>
          </div>

          {/* Card 2 */}
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "3vh 2vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.4vw", fontWeight: 800, color: "#C8A84B", marginBottom: "1.2vh", letterSpacing: "0.05em" }}>
              02
            </div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 700, color: "#F8F7F4", lineHeight: 1.1, marginBottom: "1.2vh" }}>
              Ageing &amp; Shelf-Life Prediction
            </div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 400, color: "rgba(248,247,244,0.7)", lineHeight: 1.4 }}>
              Arrhenius-based stabiliser depletion model plus HTPB T&#x1D454; shift. Outputs service-life at 25/40/50°C and debonding risk classification.
            </div>
          </div>

          {/* Card 3 */}
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "3vh 2vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.4vw", fontWeight: 800, color: "#C8A84B", marginBottom: "1.2vh", letterSpacing: "0.05em" }}>
              03
            </div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 700, color: "#F8F7F4", lineHeight: 1.1, marginBottom: "1.2vh" }}>
              Climate-Zone Mission Profile
            </div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 400, color: "rgba(248,247,244,0.7)", lineHeight: 1.4 }}>
              Arrhenius time-temperature superposition over monthly climate data. Computes mission-realistic effective service life for tropical or arctic theatres.
            </div>
          </div>
        </div>

        {/* Bottom row — 2 cards */}
        <div style={{ display: "flex", gap: "2vw" }}>
          {/* Card 4 */}
          <div style={{ flex: 1, background: "#EDEAE3", borderRadius: "0.5vw", padding: "3vh 2vw", borderLeft: "0.4vw solid #C8A84B" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.4vw", fontWeight: 800, color: "#C8A84B", marginBottom: "1.2vh", letterSpacing: "0.05em" }}>
              04
            </div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 700, color: "#1A2332", lineHeight: 1.1, marginBottom: "1.2vh" }}>
              Seven Platform Simultaneous Simulation
            </div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 400, color: "#4A5568", lineHeight: 1.4 }}>
              Single formulation evaluated across all 7 deployment systems (small arms through detonation) in one run, with per-platform compliance checking.
            </div>
          </div>

          {/* Card 5 */}
          <div style={{ flex: 1, background: "#EDEAE3", borderRadius: "0.5vw", padding: "3vh 2vw", borderLeft: "0.4vw solid #C8A84B" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.4vw", fontWeight: 800, color: "#C8A84B", marginBottom: "1.2vh", letterSpacing: "0.05em" }}>
              05
            </div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 700, color: "#1A2332", lineHeight: 1.1, marginBottom: "1.2vh" }}>
              Fully Offline-Capable
            </div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 400, color: "#4A5568", lineHeight: 1.4 }}>
              Local Python ballistics engine — no cloud dependency, no internet requirement. Deployable on air-gapped DRDO/OFB lab networks without IT exceptions.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
