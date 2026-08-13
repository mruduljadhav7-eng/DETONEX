export default function SlideNewNASACEA() {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#F8F7F4" }}
    >
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />

      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "6vw", paddingTop: "3.5vh", paddingBottom: "3vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.6vh" }}>
          Section 2 — Competitor Profiles
        </div>

        <div className="flex items-start justify-between" style={{ marginBottom: "1.2vh" }}>
          <div>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.2vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em" }}>
              NASA CEA
            </div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.1vw", fontWeight: 400, color: "#4A5568", lineHeight: 1.25, marginTop: "0.6vh" }}>
              NASA Glenn Research Center, USA — Rocket propellant chemical-equilibrium reference tool
            </div>
          </div>
          <div style={{ background: "#4A5568", borderRadius: "0.4vw", padding: "1vh 2vw", textAlign: "center", minWidth: "14vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#fff", lineHeight: 1 }}>Free</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", fontWeight: 400, color: "rgba(255,255,255,0.65)", marginTop: "0.4vh" }}>Public domain; no GUI</div>
          </div>
        </div>

        <div style={{ height: "0.2vh", background: "#C8A84B", marginBottom: "1.2vh", opacity: 0.4 }} />

        <div className="flex" style={{ gap: "3vw" }}>
          <div className="flex-1">
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.1vw", fontWeight: 700, color: "#16a34a", marginBottom: "0.8vh", letterSpacing: "0.05em" }}>Strengths</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.7vh" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "0.8vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#16a34a", fontWeight: 700, lineHeight: 1.2, flexShrink: 0 }}>+</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#1A2332", lineHeight: 1.2 }}>The reference standard for rocket Isp, characteristic velocity, and thrust coefficient — most other propulsion tools benchmark against it</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "0.8vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#16a34a", fontWeight: 700, lineHeight: 1.2, flexShrink: 0 }}>+</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#1A2332", lineHeight: 1.2 }}>Free and public-domain with no licensing or export barriers; its NASA-7/NASA-9 thermodynamic species data underpins much of the field, including Detonex&apos;s own gas-phase database</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "0.8vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#16a34a", fontWeight: 700, lineHeight: 1.2, flexShrink: 0 }}>+</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#1A2332", lineHeight: 1.2 }}>Decades of validation against real motor test data across the global propulsion community</div>
              </div>
            </div>
          </div>
          <div style={{ width: "0.15vw", background: "#EDEAE3" }} />
          <div className="flex-1">
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.1vw", fontWeight: 700, color: "#dc2626", marginBottom: "0.8vh", letterSpacing: "0.05em" }}>Limitations</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.7vh" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "0.8vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#dc2626", fontWeight: 700, lineHeight: 1.2, flexShrink: 0 }}>-</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#1A2332", lineHeight: 1.2 }}>Legacy command-line, batch-input tool — no GUI, no project workspace, no formulation database</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "0.8vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#dc2626", fontWeight: 700, lineHeight: 1.2, flexShrink: 0 }}>-</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#1A2332", lineHeight: 1.2 }}>No interior ballistics for guns or mortars, no condensed-phase BKW equation of state for solid explosives, no ageing/shelf-life, no sensitivity screening, no composition optimiser</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "0.8vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#dc2626", fontWeight: 700, lineHeight: 1.2, flexShrink: 0 }}>-</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", color: "#1A2332", lineHeight: 1.2 }}>Raw text output only — no formatted report generation, no IM compliance screening, no side-by-side candidate comparison</div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ borderTop: "0.15vh solid #EDEAE3", marginTop: "1.5vh", paddingTop: "1.2vh" }}>
          <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.5vw", fontWeight: 600, color: "#4A5568", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "0.9vh" }}>Physics Domain Coverage</div>
          <div className="flex" style={{ gap: "1vw", rowGap: "0.8vh", alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.5vw", height: "1.5vw", borderRadius: "50%", background: "#16a34a" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", color: "#1A2332", fontWeight: 600 }}>Thermochem</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.5vw", height: "1.5vw", borderRadius: "50%", background: "#ca8a04", opacity: 0.8 }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", color: "#1A2332", fontWeight: 600 }}>Rocket IB</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.5vw", height: "1.5vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", color: "#9ca3af", fontWeight: 600 }}>Gun/Mortar IB</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.5vw", height: "1.5vw", borderRadius: "50%", background: "#ca8a04", opacity: 0.8 }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", color: "#1A2332", fontWeight: 600 }}>Detonation/EOS</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.5vw", height: "1.5vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", color: "#9ca3af", fontWeight: 600 }}>Sensitivity</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.5vw", height: "1.5vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", color: "#9ca3af", fontWeight: 600 }}>Stability/Ageing</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.5vw", height: "1.5vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", color: "#9ca3af", fontWeight: 600 }}>Burn Rate</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.5vw", height: "1.5vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", color: "#9ca3af", fontWeight: 600 }}>Optimiser</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
