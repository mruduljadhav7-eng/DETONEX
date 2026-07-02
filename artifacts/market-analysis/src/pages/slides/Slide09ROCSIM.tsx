export default function Slide09ROCSIM() {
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
              ROCSIM
            </div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", fontWeight: 400, color: "#4A5568", lineHeight: 1.3, marginTop: "0.8vh" }}>
              Apogee Components, USA — Hobby rocketry flight simulation
            </div>
          </div>
          <div style={{ background: "#4A5568", borderRadius: "0.4vw", padding: "1.5vh 2vw", textAlign: "center", minWidth: "14vw" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3.2vw", fontWeight: 800, color: "#fff", lineHeight: 1 }}>~$125</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 400, color: "rgba(255,255,255,0.65)", marginTop: "0.4vh" }}>per year subscription</div>
          </div>
        </div>

        <div style={{ height: "0.2vh", background: "#C8A84B", marginBottom: "3.5vh", opacity: 0.4 }} />

        <div className="flex" style={{ gap: "3vw", flex: 1 }}>
          <div className="flex-1">
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 700, color: "#16a34a", marginBottom: "2vh", letterSpacing: "0.05em" }}>Strengths</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1.8vh" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#16a34a", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>+</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>Established in the hobbyist rocketry community; good for trajectory and flight-path simulation</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#16a34a", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>+</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>Aerodynamic drag modelling and recovery system simulation included</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#16a34a", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>+</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>Low-cost subscription; usable on a single Windows PC without IT involvement</div>
              </div>
            </div>
          </div>
          <div style={{ width: "0.15vw", background: "#EDEAE3" }} />
          <div className="flex-1">
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 700, color: "#dc2626", marginBottom: "2vh", letterSpacing: "0.05em" }}>Limitations</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1.8vh" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#dc2626", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>-</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>Purely trajectory and aerodynamics — no energetics physics at all</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#dc2626", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>-</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>No formulation input, no thermochemistry, no interior ballistics, no detonation modelling</div>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "1vw" }}>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#dc2626", fontWeight: 700, lineHeight: 1.3, flexShrink: 0 }}>-</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.6vw", color: "#1A2332", lineHeight: 1.3 }}>Hobbyist target market; entirely unsuitable for DRDO/OFB/ISRO technical programme use</div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ borderTop: "0.15vh solid #EDEAE3", marginTop: "3vh", paddingTop: "2.5vh" }}>
          <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 600, color: "#4A5568", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "1.5vh" }}>Physics Domain Coverage</div>
          <div className="flex" style={{ gap: "1.5vw", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.8vw", height: "1.8vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#9ca3af", fontWeight: 600 }}>Thermochem</div>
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
              <div style={{ width: "1.8vw", height: "1.8vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#9ca3af", fontWeight: 600 }}>Detonation/EOS</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5vw" }}>
              <div style={{ width: "1.8vw", height: "1.8vw", borderRadius: "50%", background: "#f4f4f5", border: "0.15vw solid #d4d4d8" }} />
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#9ca3af", fontWeight: 600 }}>Sensitivity</div>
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
