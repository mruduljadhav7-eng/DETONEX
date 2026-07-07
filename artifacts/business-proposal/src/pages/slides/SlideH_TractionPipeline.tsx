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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4vh" }}
      >
        <div style={{ marginBottom: "2.5vh" }}>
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
              fontSize: "4.6vw",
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

        <div className="flex flex-1" style={{ gap: "2.5vw" }}>
          {/* Column 1 — Active Pilots */}
          <div className="flex flex-col" style={{ flex: 1 }}>
            <div
              style={{
                background: "#1C4F6E",
                borderRadius: "0.6vw 0.6vw 0 0",
                padding: "1.2vh 2vw",
                marginBottom: "1.5vh",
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

            <div className="flex flex-col flex-1" style={{ gap: "1.5vh" }}>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1.8vh 2vw",
                  borderLeft: "0.4vw solid #1C4F6E",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.3vh",
                  }}
                >
                  DRDO Lab — Energetics
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    color: "#6B7F8E",
                  }}
                >
                  Detonex Professional trial · propellant characterisation
                </div>
              </div>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1.8vh 2vw",
                  borderLeft: "0.4vw solid #1C4F6E",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.3vh",
                  }}
                >
                  Armament Research Lab
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    color: "#6B7F8E",
                  }}
                >
                  Detonex Enterprise evaluation · warhead design
                </div>
              </div>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1.8vh 2vw",
                  borderLeft: "0.4vw solid #1C4F6E",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.3vh",
                  }}
                >
                  DPSU — Propulsion Division
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    color: "#6B7F8E",
                  }}
                >
                  Ballistics engine benchmarking vs legacy tools
                </div>
              </div>
            </div>
          </div>

          {/* Column 2 — LOIs & MoUs Pending */}
          <div className="flex flex-col" style={{ flex: 1 }}>
            <div
              style={{
                background: "#D4890A",
                borderRadius: "0.6vw 0.6vw 0 0",
                padding: "1.2vh 2vw",
                marginBottom: "1.5vh",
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

            <div className="flex flex-col flex-1" style={{ gap: "1.5vh" }}>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1.8vh 2vw",
                  borderLeft: "0.4vw solid #D4890A",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.3vh",
                  }}
                >
                  DGQA Directorate
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    color: "#6B7F8E",
                  }}
                >
                  DGQA Platform pilot MoU — Trials &amp; QA module
                </div>
              </div>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1.8vh 2vw",
                  borderLeft: "0.4vw solid #D4890A",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.3vh",
                  }}
                >
                  Private Sector — Ordnance
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    color: "#6B7F8E",
                  }}
                >
                  LOI for Detonex Enterprise annual licence
                </div>
              </div>
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "0.6vw",
                  padding: "1.8vh 2vw",
                  borderLeft: "0.4vw solid #D4890A",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.3vh",
                  }}
                >
                  Propellant Research Centre
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    color: "#6B7F8E",
                  }}
                >
                  Academic licence MoU pending institutional approval
                </div>
              </div>
            </div>
          </div>

          {/* Column 3 — Target FY2027 */}
          <div className="flex flex-col" style={{ flex: 1 }}>
            <div
              style={{
                background: "rgba(28,79,110,0.12)",
                borderRadius: "0.6vw 0.6vw 0 0",
                padding: "1.2vh 2vw",
                marginBottom: "1.5vh",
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

            <div className="flex flex-col flex-1" style={{ gap: "1.5vh" }}>
              <div
                style={{
                  background: "rgba(28,79,110,0.05)",
                  borderRadius: "0.6vw",
                  padding: "1.8vh 2vw",
                  borderLeft: "0.4vw solid rgba(28,79,110,0.3)",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.3vh",
                  }}
                >
                  DGQA 2 Directorates
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    color: "#6B7F8E",
                  }}
                >
                  Full platform rollout across two quality directorates
                </div>
              </div>
              <div
                style={{
                  background: "rgba(28,79,110,0.05)",
                  borderRadius: "0.6vw",
                  padding: "1.8vh 2vw",
                  borderLeft: "0.4vw solid rgba(28,79,110,0.3)",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.3vh",
                  }}
                >
                  8+ Detonex Licences
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    color: "#6B7F8E",
                  }}
                >
                  Across DRDO network and private ordnance sector
                </div>
              </div>
              <div
                style={{
                  background: "rgba(28,79,110,0.05)",
                  borderRadius: "0.6vw",
                  padding: "1.8vh 2vw",
                  borderLeft: "0.4vw solid rgba(28,79,110,0.3)",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                  flex: 1,
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    marginBottom: "0.3vh",
                  }}
                >
                  GeM + iDEX Listing
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    color: "#6B7F8E",
                  }}
                >
                  Direct institutional purchase channel active on both platforms
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
