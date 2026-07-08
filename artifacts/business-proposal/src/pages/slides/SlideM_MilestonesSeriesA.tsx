export default function SlideM_MilestonesSeriesA() {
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
            Milestones · Path to Series A
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "3.4vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Three phases to institutional scale
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "2.5vw", minHeight: 0 }}>
          {/* Phase 1 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "1.1vh 1.6vw",
                borderBottom: "0.15vw solid rgba(255,255,255,0.12)",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.4vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "0.2vh",
                }}
              >
                Phase 1
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.3vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1,
                  marginBottom: "0.2vh",
                }}
              >
                0–6 months
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.4vw",
                  color: "rgba(255,255,255,0.5)",
                }}
              >
                Foundation &amp; first revenue
              </div>
            </div>

            <div
              className="flex flex-col flex-1"
              style={{ padding: "1.1vh 1.6vw", gap: "0.7vh", minHeight: 0, overflow: "hidden" }}
            >
              <div
                style={{
                  background: "rgba(255,255,255,0.08)",
                  borderRadius: "0.5vw",
                  padding: "0.7vh 1vw",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    fontWeight: 600,
                    color: "#D4890A",
                  }}
                >
                  First paying DRDO customer
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    color: "rgba(255,255,255,0.55)",
                  }}
                >
                  Detonex Professional or Enterprise licence
                </div>
              </div>
              <div
                style={{
                  background: "rgba(255,255,255,0.08)",
                  borderRadius: "0.5vw",
                  padding: "0.7vh 1vw",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    fontWeight: 600,
                    color: "#D4890A",
                  }}
                >
                  Detonex v2 launch
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    color: "rgba(255,255,255,0.55)",
                  }}
                >
                  Ballistics engine + AI optimiser stable release
                </div>
              </div>
              <div
                style={{
                  background: "rgba(255,255,255,0.08)",
                  borderRadius: "0.5vw",
                  padding: "0.7vh 1vw",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    fontWeight: 600,
                    color: "#D4890A",
                  }}
                >
                  GeM listing live
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    color: "rgba(255,255,255,0.55)",
                  }}
                >
                  iDEX DISC application filed
                </div>
              </div>
            </div>
          </div>

          {/* Phase 2 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              borderRadius: "0.8vw",
              border: "0.15vw solid rgba(28,79,110,0.12)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "1.1vh 1.6vw",
                borderBottom: "0.15vw solid rgba(28,79,110,0.1)",
                background: "rgba(28,79,110,0.03)",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.4vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "0.2vh",
                }}
              >
                Phase 2
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.3vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                  marginBottom: "0.2vh",
                }}
              >
                7–18 months
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.4vw",
                  color: "#6B7F8E",
                }}
              >
                Growth &amp; DGQA pilot
              </div>
            </div>

            <div
              className="flex flex-col flex-1"
              style={{ padding: "1.1vh 1.6vw", gap: "0.7vh", minHeight: 0, overflow: "hidden" }}
            >
              <div
                style={{
                  background: "rgba(28,79,110,0.05)",
                  borderRadius: "0.5vw",
                  padding: "0.7vh 1vw",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                  }}
                >
                  DGQA Platform pilot closed
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    color: "#6B7F8E",
                  }}
                >
                  First directorate live on QA Orchestrator
                </div>
              </div>
              <div
                style={{
                  background: "rgba(28,79,110,0.05)",
                  borderRadius: "0.5vw",
                  padding: "0.7vh 1vw",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                  }}
                >
                  8+ institutional licences
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    color: "#6B7F8E",
                  }}
                >
                  Detonex across DRDO network
                </div>
              </div>
              <div
                style={{
                  background: "rgba(28,79,110,0.05)",
                  borderRadius: "0.5vw",
                  padding: "0.7vh 1vw",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                  }}
                >
                  ₹3 Cr ARR run-rate
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    color: "#6B7F8E",
                  }}
                >
                  Series A preparation begins
                </div>
              </div>
            </div>
          </div>

          {/* Phase 3 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "rgba(212,137,10,0.07)",
              borderRadius: "0.8vw",
              border: "0.15vw solid rgba(212,137,10,0.22)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "1.1vh 1.6vw",
                borderBottom: "0.15vw solid rgba(212,137,10,0.15)",
                background: "rgba(212,137,10,0.05)",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.4vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "0.2vh",
                }}
              >
                Phase 3
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.3vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                  marginBottom: "0.2vh",
                }}
              >
                19–36 months
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.4vw",
                  color: "#6B7F8E",
                }}
              >
                Scale &amp; Series A raise
              </div>
            </div>

            <div
              className="flex flex-col flex-1"
              style={{ padding: "1.1vh 1.6vw", gap: "0.7vh", minHeight: 0, overflow: "hidden" }}
            >
              <div
                style={{
                  background: "rgba(212,137,10,0.1)",
                  borderRadius: "0.5vw",
                  padding: "0.7vh 1vw",
                  border: "0.1vw solid rgba(212,137,10,0.2)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                  }}
                >
                  2 DGQA directorates live
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    color: "#6B7F8E",
                  }}
                >
                  Full platform deployment + Range Workbench
                </div>
              </div>
              <div
                style={{
                  background: "rgba(212,137,10,0.1)",
                  borderRadius: "0.5vw",
                  padding: "0.7vh 1vw",
                  border: "0.1vw solid rgba(212,137,10,0.2)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                  }}
                >
                  CBRN beta with DRDE
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    color: "#6B7F8E",
                  }}
                >
                  Dispersion modelling pilot at Gwalior
                </div>
              </div>
              <div
                style={{
                  background: "rgba(212,137,10,0.1)",
                  borderRadius: "0.5vw",
                  padding: "0.7vh 1vw",
                  border: "0.1vw solid rgba(212,137,10,0.2)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                  }}
                >
                  Series A raise
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    color: "#6B7F8E",
                  }}
                >
                  20+ Detonex seats · ₹8–10 Cr ARR track
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
