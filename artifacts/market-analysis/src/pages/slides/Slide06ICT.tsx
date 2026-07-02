export default function Slide06ICT() {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#F8F7F4" }}
    >
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />

      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "6vw", paddingTop: "5vh", paddingBottom: "4.5vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "1vh" }}>
          Section 2 — Competitor Profiles
        </div>

        <div className="flex items-start justify-between" style={{ marginBottom: "3.5vh" }}>
          <div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "5.5vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em" }}>
              ICT Thermodynamic Code
            </div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", fontWeight: 400, color: "#4A5568", lineHeight: 1.3, marginTop: "0.8vh" }}>
              Fraunhofer ICT, Germany — Thermochemistry for propellants &amp; explosives
            </div>
          </div>
          <div style={{ background: "#1A2332", borderRadius: "0.4vw", padding: "1.5vh 2vw", textAlign: "center", minWidth: "14vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3.2vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1 }}>~€5,000</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 400, color: "rgba(248,247,244,0.65)", marginTop: "0.4vh" }}>academic; industry opaque</div>
          </div>
        </div>

        <div style={{ height: "0.2vh", background: "#C8A84B", marginBottom: "3.5vh", opacity: 0.4 }} />

        <div className="flex" style={{ gap: "3vw", flex: 1 }}>
          <div className="flex-1">
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 700, color: "#16a34a", marginBottom: "2vh", letterSpacing: "0.05em" }}>Strengths</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1.8vh" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#16a34a", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>+</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>Reputable EU academic institution; peer-reviewed thermochemical models</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#16a34a", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>+</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>Covers both propellant thermochem and explosive sensitivity — broader than EXPLO5</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#16a34a", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>+</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>Accessible to select international research partners on case-by-case basis</div>
              </div>
            </div>
          </div>
          <div style={{ width: "0.15vw", background: "#EDEAE3" }} />
          <div className="flex-1">
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 700, color: "#dc2626", marginBottom: "2vh", letterSpacing: "0.05em" }}>Limitations</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1.8vh" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#dc2626", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>-</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>Government and defence pricing is opaque; no published commercial India licence</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#dc2626", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>-</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>No interior ballistics, no ageing/shelf-life, no AI optimiser, no burn rate law</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#dc2626", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>-</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>Academic-focused; limited programme support or SLA for defence customers</div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ borderTop: "0.15vh solid #EDEAE3", marginTop: "3vh", paddingTop: "2.5vh" }}>
          <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 600, color: "#4A5568", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "1.5vh" }}>Physics Domain Coverage</div>
          <div className="flex" style={{ gap: "1.5vw", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.8vw", height: "1.8vw", borderRadius: "50%", background: "#16a34a" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#1A2332", fontWeight: 600 }}>Thermochem</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.8vw", height: "1.8vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#9ca3af", fontWeight: 600 }}>Rocket IB</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.8vw", height: "1.8vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#9ca3af", fontWeight: 600 }}>Gun/Mortar IB</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.8vw", height: "1.8vw", borderRadius: "50%", background: "#ca8a04", opacity: 0.8 }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#1A2332", fontWeight: 600 }}>Detonation/EOS</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.8vw", height: "1.8vw", borderRadius: "50%", background: "#ca8a04", opacity: 0.8 }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#1A2332", fontWeight: 600 }}>Sensitivity</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.8vw", height: "1.8vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#9ca3af", fontWeight: 600 }}>Stability/Ageing</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.8vw", height: "1.8vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#9ca3af", fontWeight: 600 }}>Burn Rate</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.8vw", height: "1.8vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#9ca3af", fontWeight: 600 }}>Optimiser</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
