export default function Slide18TCO() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "7vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 4 — Pricing &amp; Commercial Model
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1.5vh" }}>
          5-Year Total Cost of Ownership
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 400, color: "#4A5568", marginBottom: "3.5vh" }}>
          10-seat programme — Legacy stack vs. Detonex Enterprise (₹ Lakhs)
        </div>

        {/* Two bars side by side */}
        <div style={{ display: "flex", gap: "4vw", flex: 1, alignItems: "flex-end" }}>
          {/* Legacy stack */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4vw", fontWeight: 800, color: "#dc2626", marginBottom: "1vh" }}>&#8377;200L</div>
            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 0, borderRadius: "0.4vw", overflow: "hidden", height: "38vh" }}>
              <div style={{ background: "#dc2626", flex: "0 0 13.5vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#fff", fontWeight: 600, textAlign: "center" }}>IT security &amp; integration &#8377;33L</div>
              </div>
              <div style={{ background: "#ef4444", flex: "0 0 9vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#fff", fontWeight: 600 }}>Custom ageing module &#8377;25L</div>
              </div>
              <div style={{ background: "#f87171", flex: "0 0 9vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#fff", fontWeight: 600 }}>EXPLO5 maintenance &#8377;33L</div>
              </div>
              <div style={{ background: "#fca5a5", flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#7f1d1d", fontWeight: 600 }}>EXPLO5 licences (10 seats) &#8377;109L</div>
              </div>
            </div>
            <div style={{ marginTop: "1.5vh", fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 700, color: "#dc2626", textAlign: "center" }}>Legacy Stack</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#dc2626", textAlign: "center" }}>Covers only 3–4 of 8 physics domains</div>
          </div>

          {/* Divider */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "1vh" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4vw", fontWeight: 800, color: "#4A5568" }}>vs.</div>
          </div>

          {/* Detonex Enterprise */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4vw", fontWeight: 800, color: "#16a34a", marginBottom: "1vh" }}>&#8377;175L</div>
            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 0, borderRadius: "0.4vw", overflow: "hidden", height: "38vh" }}>
              <div style={{ background: "#16a34a", flex: "0 0 6.5vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#fff", fontWeight: 600 }}>Training &amp; onboarding &#8377;0 (included)</div>
              </div>
              <div style={{ background: "#22c55e", flex: "0 0 7vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#fff", fontWeight: 600 }}>Updates &amp; support &#8377;0 (included)</div>
              </div>
              <div style={{ background: "#4ade80", flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#14532d", fontWeight: 600, textAlign: "center" }}>Enterprise subscription 5 years &#8377;175L</div>
              </div>
            </div>
            <div style={{ marginTop: "1.5vh", fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 700, color: "#16a34a", textAlign: "center" }}>Detonex Enterprise</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#16a34a", textAlign: "center" }}>Covers all 8 physics domains — complete</div>
          </div>
        </div>

        <div style={{ borderLeft: "0.3vw solid #C8A84B", paddingLeft: "1.5vw", marginTop: "2.5vh" }}>
          <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", fontWeight: 600, color: "#1A2332", lineHeight: 1.4 }}>
            Detonex Enterprise saves &#8377;25L over 5 years while delivering full 8-domain coverage. The legacy stack at &#8377;200L still leaves gun/mortar IB, ageing, and optimisation unaddressed.
          </div>
        </div>
      </div>
    </div>
  );
}
