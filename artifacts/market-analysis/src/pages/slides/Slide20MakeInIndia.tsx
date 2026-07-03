export default function Slide20MakeInIndia() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div
        className="absolute"
        style={{ right: "-5vw", top: "-5vh", width: "35vw", height: "35vw", borderRadius: "50%", border: "0.3vw solid rgba(200,168,75,0.1)" }}
      />

      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4.5vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 5 — Strategic Fit
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#F8F7F4", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "4vh" }}>
          Atmanirbhar Bharat Alignment
        </div>

        {/* 3 large stat cards */}
        <div style={{ display: "flex", gap: "2vw", marginBottom: "4vh" }}>
          <div style={{ flex: 1, background: "rgba(248,247,244,0.06)", border: "0.15vw solid rgba(200,168,75,0.4)", borderRadius: "0.5vw", padding: "3vh 2vw", textAlign: "center" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "6.5vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "1vh" }}>68%</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.3 }}>
              Of defence simulation tools are dual-use and subject to US/EU export controls — access is restricted to case-by-case, per-site licences
            </div>
          </div>
          <div style={{ flex: 1, background: "rgba(248,247,244,0.06)", border: "0.15vw solid rgba(200,168,75,0.4)", borderRadius: "0.5vw", padding: "3vh 2vw", textAlign: "center" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "6.5vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "1vh" }}>Cat-II</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.3 }}>
              DAP 2020 classification — Detonex qualifies for Buy (Indian — IDDM) preference in MoD procurement
            </div>
          </div>
          <div style={{ flex: 1, background: "rgba(248,247,244,0.06)", border: "0.15vw solid rgba(200,168,75,0.4)", borderRadius: "0.5vw", padding: "3vh 2vw", textAlign: "center" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "6.5vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "1vh" }}>GeM</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.3 }}>
              Government e-Marketplace listing enables direct procurement by DPSUs and government laboratories
            </div>
          </div>
        </div>

        {/* Alignment bullets */}
        <div style={{ display: "flex", flexDirection: "column", gap: "2.5vh" }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: "1.5vw" }}>
            <div style={{ width: "0.5vw", height: "3vh", background: "#C8A84B", flexShrink: 0, marginTop: "0.3vh" }} />
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.4 }}>
              Developed, maintained, and supported entirely within India — sovereign IP, zero foreign technology dependency
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "flex-start", gap: "1.5vw" }}>
            <div style={{ width: "0.5vw", height: "3vh", background: "#C8A84B", flexShrink: 0, marginTop: "0.3vh" }} />
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.4 }}>
              Eliminates ITAR exposure entirely — no US Department of State involvement in routine energetics design workflow
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
