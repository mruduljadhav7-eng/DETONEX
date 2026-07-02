export default function Slide22Roadmap() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 5 — Strategic Fit
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "5vh" }}>
          Product Roadmap — 2025 to 2027
        </div>

        {/* Timeline rail */}
        <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          {/* Horizontal line */}
          <div style={{ position: "absolute", left: "2vw", right: "2vw", top: "50%", height: "0.3vh", background: "#C8A84B", transform: "translateY(-50%)" }} />

          {/* Milestone cards */}
          <div style={{ display: "flex", justifyContent: "space-between", position: "relative", zIndex: 1 }}>
            {/* Q3 2026 — LAUNCH */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "20vw" }}>
              <div style={{ background: "#1A2332", borderRadius: "0.5vw", padding: "2.5vh 1.5vw", marginBottom: "2.5vh", width: "100%" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.8vh" }}>Q3 2026 — Now</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#F8F7F4", marginBottom: "0.8vh", lineHeight: 1.2 }}>Market Launch</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", color: "rgba(248,247,244,0.7)", lineHeight: 1.3 }}>v1.0 GA. Academic + Professional tiers. DRDO HEMRL pilot onboarding begins.</div>
              </div>
              <div style={{ width: "1.2vw", height: "1.2vw", borderRadius: "50%", background: "#C8A84B", border: "0.3vw solid #1A2332" }} />
            </div>

            {/* Q4 2026 — Monte-Carlo */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "20vw", marginTop: "15vh" }}>
              <div style={{ width: "1.2vw", height: "1.2vw", borderRadius: "50%", background: "#C8A84B", border: "0.3vw solid #1A2332", marginBottom: "2.5vh" }} />
              <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.5vh 1.5vw", width: "100%", borderLeft: "0.4vw solid #C8A84B" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.8vh" }}>Q4 2026</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#1A2332", marginBottom: "0.8vh", lineHeight: 1.2 }}>Monte-Carlo Sensitivity Engine</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", color: "#4A5568", lineHeight: 1.3 }}>Stochastic uncertainty quantification for Isp, VoD, burn time. GeM portal listing and first Enterprise contracts.</div>
              </div>
            </div>

            {/* Q2 2027 — CONOPS */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "20vw" }}>
              <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.5vh 1.5vw", marginBottom: "2.5vh", width: "100%", borderLeft: "0.4vw solid #C8A84B" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.8vh" }}>Q2 2027</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#1A2332", marginBottom: "0.8vh", lineHeight: 1.2 }}>CONOPS Mission Module</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", color: "#4A5568", lineHeight: 1.3 }}>Concept-of-operations scenario builder — links weapon system performance to mission parameters end-to-end.</div>
              </div>
              <div style={{ width: "1.2vw", height: "1.2vw", borderRadius: "50%", background: "#C8A84B", border: "0.3vw solid #1A2332" }} />
            </div>

            {/* Q3 2027 — DRDO-Chain API */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "20vw", marginTop: "15vh" }}>
              <div style={{ width: "1.2vw", height: "1.2vw", borderRadius: "50%", background: "#1A2332", border: "0.3vw solid #C8A84B", marginBottom: "2.5vh" }} />
              <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.5vh 1.5vw", width: "100%", borderLeft: "0.4vw solid #4A5568" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#4A5568", marginBottom: "0.8vh" }}>Q3 2027 — Horizon</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#1A2332", marginBottom: "0.8vh", lineHeight: 1.2 }}>DRDO Supply-Chain API</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", color: "#4A5568", lineHeight: 1.3 }}>REST API integration with DRDO PLM/PDM systems. Classified ingredient database federation for Enterprise.</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
