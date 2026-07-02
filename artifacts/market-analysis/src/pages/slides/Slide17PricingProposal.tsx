export default function Slide17PricingProposal() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 4 — Pricing &amp; Commercial Model
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1vh" }}>
          Detonex Pricing — India Market
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 400, color: "#4A5568", marginBottom: "3.5vh" }}>
          Equivalent Western tools cost 4–8x more and do not cover the full physics scope
        </div>

        {/* 3 tier cards */}
        <div style={{ display: "flex", gap: "2vw", flex: 1 }}>
          {/* Tier 1 — Academic */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "#EDEAE3", borderRadius: "0.6vw", overflow: "hidden" }}>
            <div style={{ background: "#4A5568", padding: "2.5vh 2vw" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#C8A84B", letterSpacing: "0.08em", marginBottom: "0.5vh" }}>RESEARCH / ACADEMIC</div>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "5.5vw", fontWeight: 800, color: "#F8F7F4", lineHeight: 1 }}>&#8377;4.5L</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "rgba(248,247,244,0.7)", marginTop: "0.5vh" }}>per seat / per year</div>
            </div>
            <div style={{ padding: "2.5vh 2vw", flex: 1, display: "flex", flexDirection: "column", gap: "1.5vh" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", fontWeight: 700, color: "#1A2332" }}>For:</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>DRDO research labs, IITs, NIT defence programmes, defence universities</div>
              <div style={{ borderTop: "0.15vh solid #C8A84B", paddingTop: "1.5vh", display: "flex", flexDirection: "column", gap: "1vh" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#4A5568" }}>Offline deployment</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#4A5568" }}>Annual updates included</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#4A5568" }}>Email + remote support</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#4A5568" }}>Export-compliant licence</div>
              </div>
            </div>
          </div>

          {/* Tier 2 — Professional */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "#1A2332", borderRadius: "0.6vw", overflow: "hidden" }}>
            <div style={{ background: "#C8A84B", padding: "2.5vh 2vw" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#1A2332", letterSpacing: "0.08em", marginBottom: "0.5vh" }}>PROFESSIONAL / INDUSTRY</div>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "5.5vw", fontWeight: 800, color: "#1A2332", lineHeight: 1 }}>&#8377;12L</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "rgba(26,35,50,0.75)", marginTop: "0.5vh" }}>per seat / per year</div>
            </div>
            <div style={{ padding: "2.5vh 2vw", flex: 1, display: "flex", flexDirection: "column", gap: "1.5vh" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", fontWeight: 700, color: "#F8F7F4" }}>For:</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "rgba(248,247,244,0.85)", lineHeight: 1.4 }}>Private defence firms, DPSU design offices, OFB, HAL propulsion groups</div>
              <div style={{ borderTop: "0.15vh solid rgba(200,168,75,0.4)", paddingTop: "1.5vh", display: "flex", flexDirection: "column", gap: "1vh" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "rgba(248,247,244,0.7)" }}>Everything in Academic</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "rgba(248,247,244,0.7)" }}>Priority SLA (48h response)</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "rgba(248,247,244,0.7)" }}>Onsite training (2 days)</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "rgba(248,247,244,0.7)" }}>Compliance documentation</div>
              </div>
            </div>
          </div>

          {/* Tier 3 — Enterprise */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "#EDEAE3", borderRadius: "0.6vw", overflow: "hidden" }}>
            <div style={{ background: "#1A2332", padding: "2.5vh 2vw" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#C8A84B", letterSpacing: "0.08em", marginBottom: "0.5vh" }}>ENTERPRISE / PROGRAMME</div>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "5.5vw", fontWeight: 800, color: "#F8F7F4", lineHeight: 1 }}>&#8377;35L</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "rgba(248,247,244,0.65)", marginTop: "0.5vh" }}>programme / year (up to 10 seats)</div>
            </div>
            <div style={{ padding: "2.5vh 2vw", flex: 1, display: "flex", flexDirection: "column", gap: "1.5vh" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", fontWeight: 700, color: "#1A2332" }}>For:</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Major programme offices, large DPSUs, multi-team DRDO clusters</div>
              <div style={{ borderTop: "0.15vh solid #C8A84B", paddingTop: "1.5vh", display: "flex", flexDirection: "column", gap: "1vh" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#4A5568" }}>Everything in Professional</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#4A5568" }}>Dedicated support engineer</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#4A5568" }}>Custom ingredient database</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#4A5568" }}>GeM / DPP procurement support</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
