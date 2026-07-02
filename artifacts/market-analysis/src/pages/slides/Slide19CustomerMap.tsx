export default function Slide19CustomerMap() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 5 — Strategic Fit
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "3.5vh" }}>
          Target Customer Map
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gridTemplateRows: "1fr 1fr", gap: "2vh 2vw", flex: 1 }}>
          {/* DRDO HEMRL */}
          <div style={{ background: "#1A2332", borderRadius: "0.5vw", padding: "2.5vh 2vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "1vh" }}>DRDO HEMRL</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "rgba(248,247,244,0.65)", marginBottom: "1.2vh" }}>High Energy Materials Research Laboratory, Pune</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "rgba(248,247,244,0.85)", lineHeight: 1.4 }}>Explosives, propellants, detonators — full 8-domain workflow across all platforms</div>
          </div>

          {/* DRDO ARDE */}
          <div style={{ background: "#1A2332", borderRadius: "0.5vw", padding: "2.5vh 2vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "1vh" }}>DRDO ARDE</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "rgba(248,247,244,0.65)", marginBottom: "1.2vh" }}>Armament Research &amp; Development Est., Pune</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "rgba(248,247,244,0.85)", lineHeight: 1.4 }}>Gun propellant design, interior ballistics, sensitivity compliance for artillery &amp; mortar</div>
          </div>

          {/* DRDO DRDL */}
          <div style={{ background: "#1A2332", borderRadius: "0.5vw", padding: "2.5vh 2vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "1vh" }}>DRDO DRDL</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "rgba(248,247,244,0.65)", marginBottom: "1.2vh" }}>Defence R&amp;D Laboratory, Hyderabad</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "rgba(248,247,244,0.85)", lineHeight: 1.4 }}>Rocket motor IB, propellant thermochem, ageing for BrahMos, Astra, Akash programmes</div>
          </div>

          {/* HAL */}
          <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.5vh 2vw", borderLeft: "0.4vw solid #C8A84B" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, marginBottom: "1vh" }}>HAL — Propulsion Division</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#4A5568", marginBottom: "1.2vh" }}>Hindustan Aeronautics Limited</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#1A2332", lineHeight: 1.4 }}>Solid rocket motor qualification, formulation optimisation, ISRO-aligned shelf-life modelling</div>
          </div>

          {/* Munitions India Ltd */}
          <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.5vh 2vw", borderLeft: "0.4vw solid #C8A84B" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, marginBottom: "1vh" }}>Munitions India Ltd</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#4A5568", marginBottom: "1.2vh" }}>OFB successor, Government DPSU</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#1A2332", lineHeight: 1.4 }}>Production-phase propellant qualification, batch conformance, compliance documentation via GeM</div>
          </div>

          {/* Solar Industries */}
          <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.5vh 2vw", borderLeft: "0.4vw solid #C8A84B" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, marginBottom: "1vh" }}>Solar Industries India</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#4A5568", marginBottom: "1.2vh" }}>Private defence — explosives &amp; ammunition</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", color: "#1A2332", lineHeight: 1.4 }}>Explosives R&amp;D, detonation EOS, sensitivity profiling for ordnance export compliance</div>
          </div>
        </div>
      </div>
    </div>
  );
}
