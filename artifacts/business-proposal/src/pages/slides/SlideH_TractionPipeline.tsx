export default function SlideH_TractionPipeline() {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#F4F7FA" }}
    >
      <div
        className="absolute top-0 left-0 right-0"
        style={{ height: "0.5vh", background: "#D4890A" }}
      />
      <div
        className="absolute top-0 left-0 bottom-0"
        style={{ width: "0.6vw", background: "#1C4F6E" }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "3.5vh", paddingBottom: "2.5vh" }}
      >
        <div style={{ marginBottom: "1.3vh" }}>
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 600,
              color: "#D4890A",
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              marginBottom: "0.6vh",
            }}
          >
            Traction &amp; Pipeline · Illustrative
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "3.6vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Early engagement across the defence ecosystem
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "2.5vw", minHeight: 0 }}>
          {/* Column 1 — Active Pilots */}
          <div className="flex flex-col" style={{ flex: 1, minHeight: 0 }}>
            <div
              style={{
                background: "#1C4F6E",
                borderRadius: "0.6vw 0.6vw 0 0",
                padding: "0.9vh 1.6vw",
                marginBottom: "0.9vh",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#FFFFFF",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                }}
              >
                Active Pilots
              </div>
            </div>

            <div className="flex flex-col flex-1" style={{ gap: "0.8vh", minHeight: 0 }}>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1vh 1.6vw",
                  borderLeft: "0.4vw solid #1C4F6E",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.2vh",
                  }}
                >
                  DRDO Lab — Energetics
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.9vw",
                    color: "#6B7F8E",
                    lineHeight: 1.2,
                  }}
                >
                  Detonex Pro trial · propellant characterisation
                </div>
              </div>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1vh 1.6vw",
                  borderLeft: "0.4vw solid #1C4F6E",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.2vh",
                  }}
                >
                  Armament Research Lab
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.9vw",
                    color: "#6B7F8E",
                    lineHeight: 1.2,
                  }}
                >
                  Detonex Enterprise eval · warhead design
                </div>
              </div>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1vh 1.6vw",
                  borderLeft: "0.4vw solid #1C4F6E",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.2vh",
                  }}
                >
                  DPSU — Propulsion Division
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.9vw",
                    color: "#6B7F8E",
                    lineHeight: 1.2,
                  }}
                >
                  Ballistics engine vs legacy tools
                </div>
              </div>
            </div>
          </div>

          {/* Column 2 — LOIs & MoUs Pending */}
          <div className="flex flex-col" style={{ flex: 1, minHeight: 0 }}>
            <div
              style={{
                background: "#D4890A",
                borderRadius: "0.6vw 0.6vw 0 0",
                padding: "0.9vh 1.6vw",
                marginBottom: "0.9vh",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#FFFFFF",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                }}
              >
                LOIs &amp; MoUs Pending
              </div>
            </div>

            <div className="flex flex-col flex-1" style={{ gap: "0.8vh", minHeight: 0 }}>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1vh 1.6vw",
                  borderLeft: "0.4vw solid #D4890A",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.2vh",
                  }}
                >
                  DGQA Directorate
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.9vw",
                    color: "#6B7F8E",
                    lineHeight: 1.2,
                  }}
                >
                  DGQA Platform pilot MoU — Trials & QA
                </div>
              </div>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1vh 1.6vw",
                  borderLeft: "0.4vw solid #D4890A",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.2vh",
                  }}
                >
                  Private Sector — Ordnance
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.9vw",
                    color: "#6B7F8E",
                    lineHeight: 1.2,
                  }}
                >
                  LOI for Detonex Enterprise licence
                </div>
              </div>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1vh 1.6vw",
                  borderLeft: "0.4vw solid #D4890A",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.2vh",
                  }}
                >
                  Propellant Research Centre
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.9vw",
                    color: "#6B7F8E",
                    lineHeight: 1.2,
                  }}
                >
                  Academic licence MoU pending approval
                </div>
              </div>
            </div>
          </div>

          {/* Column 3 — Target FY2027 */}
          <div className="flex flex-col" style={{ flex: 1, minHeight: 0 }}>
            <div
              style={{
                background: "rgba(28,79,110,0.12)",
                borderRadius: "0.6vw 0.6vw 0 0",
                padding: "0.9vh 1.6vw",
                marginBottom: "0.9vh",
                border: "0.15vw solid rgba(28,79,110,0.2)",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                }}
              >
                Target FY2027
              </div>
            </div>

            <div className="flex flex-col flex-1" style={{ gap: "0.8vh", minHeight: 0 }}>
              <div
                style={{
                  background: "rgba(28,79,110,0.05)",
                  borderRadius: "0.6vw",
                  padding: "1vh 1.6vw",
                  borderLeft: "0.4vw solid rgba(28,79,110,0.3)",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.2vh",
                  }}
                >
                  DGQA 2 Directorates
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.9vw",
                    color: "#6B7F8E",
                    lineHeight: 1.2,
                  }}
                >
                  Full rollout across two directorates
                </div>
              </div>
              <div
                style={{
                  background: "rgba(28,79,110,0.05)",
                  borderRadius: "0.6vw",
                  padding: "1vh 1.6vw",
                  borderLeft: "0.4vw solid rgba(28,79,110,0.3)",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.2vh",
                  }}
                >
                  8+ Detonex Licences
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.9vw",
                    color: "#6B7F8E",
                    lineHeight: 1.2,
                  }}
                >
                  Across DRDO network & private sector
                </div>
              </div>
              <div
                style={{
                  background: "rgba(28,79,110,0.05)",
                  borderRadius: "0.6vw",
                  padding: "1vh 1.6vw",
                  borderLeft: "0.4vw solid rgba(28,79,110,0.3)",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.2vh",
                  }}
                >
                  GeM + iDEX Listing
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.9vw",
                    color: "#6B7F8E",
                    lineHeight: 1.2,
                  }}
                >
                  Direct purchase channel on both platforms
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
