export default function Slide24NextSteps() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div
        className="absolute"
        style={{ right: "-8vw", bottom: "-8vh", width: "42vw", height: "42vw", borderRadius: "50%", border: "0.3vw solid rgba(200,168,75,0.08)" }}
      />

      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4.5vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 6 — Conclusion
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#F8F7F4", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "5vh" }}>
          Recommended Next Steps
        </div>

        <div style={{ display: "flex", gap: "2.5vw", flex: 1 }}>
          {/* Step 1 */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ flex: 1, background: "rgba(248,247,244,0.06)", border: "0.15vw solid rgba(200,168,75,0.5)", borderRadius: "0.5vw", padding: "3.5vh 2vw" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#C8A84B", marginBottom: "2vh", letterSpacing: "0.08em" }}>
                STEP 1 — Pilot Trial
              </div>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3.2vw", fontWeight: 700, color: "#F8F7F4", marginBottom: "2vh", lineHeight: 1.1 }}>
                60-Day Proof of Value
              </div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "rgba(248,247,244,0.75)", lineHeight: 1.5 }}>
                One DRDO lab (HEMRL recommended). 2 seats. Valyris onsite for 2 days. Benchmark Detonex outputs against existing EXPLO5 or ProPEP results on a live propellant formulation.
              </div>
            </div>
          </div>

          {/* Step 2 */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ flex: 1, background: "rgba(248,247,244,0.06)", border: "0.15vw solid rgba(200,168,75,0.5)", borderRadius: "0.5vw", padding: "3.5vh 2vw" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#C8A84B", marginBottom: "2vh", letterSpacing: "0.08em" }}>
                STEP 2 — Programme Licence
              </div>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3.2vw", fontWeight: 700, color: "#F8F7F4", marginBottom: "2vh", lineHeight: 1.1 }}>
                DPP / GeM Procurement
              </div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "rgba(248,247,244,0.75)", lineHeight: 1.5 }}>
                Enterprise licence raised via GeM portal or direct procurement under DPP 2020. Valyris provides all compliance documentation (IDDM certificate, data residency statement, security audit report).
              </div>
            </div>
          </div>

          {/* Step 3 */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ flex: 1, background: "rgba(248,247,244,0.06)", border: "0.15vw solid rgba(200,168,75,0.5)", borderRadius: "0.5vw", padding: "3.5vh 2vw" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#C8A84B", marginBottom: "2vh", letterSpacing: "0.08em" }}>
                STEP 3 — Programme Roll-Out
              </div>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3.2vw", fontWeight: 700, color: "#F8F7F4", marginBottom: "2vh", lineHeight: 1.1 }}>
                Full Deployment + Training
              </div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "rgba(248,247,244,0.75)", lineHeight: 1.5 }}>
                Air-gapped or private-cloud deployment. 3-day structured training programme. Custom ingredient database population. Dedicated support engineer assignment for Year 1.
              </div>
            </div>
          </div>
        </div>

        <div style={{ borderLeft: "0.3vw solid #C8A84B", paddingLeft: "1.5vw", marginTop: "3.5vh" }}>
          <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", fontWeight: 600, color: "rgba(248,247,244,0.8)", lineHeight: 1.4 }}>
            Valyris will structure a no-obligation 60-day pilot at cost — contact Valyris Systems to schedule a technical demonstration with your propellant team.
          </div>
        </div>
      </div>
    </div>
  );
}
