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
            {/* v1.0 — LAUNCH */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "20vw" }}>
              <div style={{ background: "#1A2332", borderRadius: "0.5vw", padding: "2.5vh 1.5vw", marginBottom: "2.5vh", width: "100%" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.4vh" }}>Q3 2026 — Now</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 700, color: "#C8A84B", opacity: 0.7, marginBottom: "0.6vh", letterSpacing: "0.06em" }}>v1.0 GA</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 700, color: "#F8F7F4", marginBottom: "0.6vh", lineHeight: 1.2 }}>Market Launch</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", color: "rgba(248,247,244,0.7)", lineHeight: 1.3 }}>Full BKW + IB + Gurney + JWL + shelf-life + AI optimiser. DRDO HEMRL pilot begins.</div>
              </div>
              <div style={{ width: "1.2vw", height: "1.2vw", borderRadius: "50%", background: "#C8A84B", border: "0.3vw solid #1A2332" }} />
            </div>

            {/* v1.1 / v1.2 */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "20vw", marginTop: "15vh" }}>
              <div style={{ width: "1.2vw", height: "1.2vw", borderRadius: "50%", background: "#C8A84B", border: "0.3vw solid #1A2332", marginBottom: "2.5vh" }} />
              <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.5vh 1.5vw", width: "100%", borderLeft: "0.4vw solid #C8A84B" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.4vh" }}>Q4 2026 – Q1 2027</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 700, color: "#C8A84B", opacity: 0.8, marginBottom: "0.6vh", letterSpacing: "0.06em" }}>v1.1 → v1.2</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 700, color: "#1A2332", marginBottom: "0.6vh", lineHeight: 1.2 }}>Pareto + CAD Import</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", color: "#4A5568", lineHeight: 1.3 }}>4-candidate grid, Pareto-front optimiser (v1.1). CAD geometry STEP/IGES import, ANFO module (v1.2). GeM listing.</div>
              </div>
            </div>

            {/* v1.3 */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "20vw" }}>
              <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.5vh 1.5vw", marginBottom: "2.5vh", width: "100%", borderLeft: "0.4vw solid #C8A84B" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#C8A84B", marginBottom: "0.4vh" }}>Q3 2027</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 700, color: "#C8A84B", opacity: 0.8, marginBottom: "0.6vh", letterSpacing: "0.06em" }}>v1.3</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 700, color: "#1A2332", marginBottom: "0.6vh", lineHeight: 1.2 }}>Blast &amp; Probe Data</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", color: "#4A5568", lineHeight: 1.3 }}>Underwater blast energy model. VISAR/VOD probe CSV import for experimental D_CJ override and comparison.</div>
              </div>
              <div style={{ width: "1.2vw", height: "1.2vw", borderRadius: "50%", background: "#C8A84B", border: "0.3vw solid #1A2332" }} />
            </div>

            {/* v2.0 / v2.1 */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "20vw", marginTop: "15vh" }}>
              <div style={{ width: "1.2vw", height: "1.2vw", borderRadius: "50%", background: "#1A2332", border: "0.3vw solid #C8A84B", marginBottom: "2.5vh" }} />
              <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.5vh 1.5vw", width: "100%", borderLeft: "0.4vw solid #4A5568" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#4A5568", marginBottom: "0.4vh" }}>2028 — Horizon</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 700, color: "#4A5568", opacity: 0.8, marginBottom: "0.6vh", letterSpacing: "0.06em" }}>v2.0 → v2.1</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 700, color: "#1A2332", marginBottom: "0.6vh", lineHeight: 1.2 }}>Mobile + Digital Twin</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", color: "#4A5568", lineHeight: 1.3 }}>Mobile companion app + Hindi/Arabic localisation (v2.0). Digital twin with live range data, 80+ elements (v2.1).</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
