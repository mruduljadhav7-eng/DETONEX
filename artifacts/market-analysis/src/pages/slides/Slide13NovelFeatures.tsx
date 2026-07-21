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
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 400, color: "#4A5568", marginBottom: "2.5vh" }}>
          Six capabilities with no equivalent in any competing platform
        </div>

        {/* Top row — 3 cards */}
        <div style={{ display: "flex", gap: "1.5vw", marginBottom: "1.8vh" }}>
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "2.2vh 1.8vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.2vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.8vh", letterSpacing: "0.05em" }}>01</div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 700, color: "#F8F7F4", lineHeight: 1.1, marginBottom: "0.8vh" }}>AI Composition Optimiser</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 400, color: "rgba(248,247,244,0.7)", lineHeight: 1.4 }}>
              Multi-objective search producing 3 ranked candidates. Optimises simultaneously for performance, sensitivity, and stability.
            </div>
          </div>
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "2.2vh 1.8vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.2vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.8vh", letterSpacing: "0.05em" }}>02</div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 700, color: "#F8F7F4", lineHeight: 1.1, marginBottom: "0.8vh" }}>Ageing &amp; Shelf-Life Prediction</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 400, color: "rgba(248,247,244,0.7)", lineHeight: 1.4 }}>
              Arrhenius-based stabiliser depletion model. Outputs service-life at 25/40/50°C and debonding risk classification.
            </div>
          </div>
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "2.2vh 1.8vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.2vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.8vh", letterSpacing: "0.05em" }}>03</div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 700, color: "#F8F7F4", lineHeight: 1.1, marginBottom: "0.8vh" }}>Climate-Zone Mission Profile</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 400, color: "rgba(248,247,244,0.7)", lineHeight: 1.4 }}>
              Arrhenius time-temperature superposition over monthly climate data. Arctic, tropical, and desert theatres simultaneously.
            </div>
          </div>
        </div>

        {/* Bottom row — 3 cards */}
        <div style={{ display: "flex", gap: "1.5vw" }}>
          <div style={{ flex: 1, background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.2vh 1.8vw", borderLeft: "0.4vw solid #C8A84B" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.2vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.8vh", letterSpacing: "0.05em" }}>04</div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 700, color: "#1A2332", lineHeight: 1.1, marginBottom: "0.8vh" }}>Seven Platform Simultaneous</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 400, color: "#4A5568", lineHeight: 1.4 }}>
              Single formulation evaluated across all 7 deployment systems in one run, with per-platform compliance checking.
            </div>
          </div>
          <div style={{ flex: 1, background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.2vh 1.8vw", borderLeft: "0.4vw solid #C8A84B" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.2vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.8vh", letterSpacing: "0.05em" }}>05</div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 700, color: "#1A2332", lineHeight: 1.1, marginBottom: "0.8vh" }}>Fully Offline-Capable</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 400, color: "#4A5568", lineHeight: 1.4 }}>
              Local Python ballistics engine — no cloud dependency. Deployable on air-gapped DRDO/OFB lab networks without IT exceptions.
            </div>
          </div>
          <div style={{ flex: 1, background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.2vh 1.8vw", borderLeft: "0.4vw solid #C8A84B" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.2vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.8vh", letterSpacing: "0.05em" }}>06</div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 700, color: "#1A2332", lineHeight: 1.1, marginBottom: "0.8vh" }}>IM Compliance Screening</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 400, color: "#4A5568", lineHeight: 1.4 }}>
              STANAG 4439 / AOP-39 insensitive munition screening: Bullet Impact, Fragment Impact, Slow/Fast Heating, Shaped Charge Jet, Sympathetic Reaction.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
