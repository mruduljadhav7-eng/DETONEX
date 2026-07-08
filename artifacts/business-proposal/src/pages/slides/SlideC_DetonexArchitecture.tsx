export default function SlideC_DetonexArchitecture() {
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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4vh", minHeight: 0 }}
      >
        <div style={{ marginBottom: "2vh" }}>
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
            Detonex · Technical Architecture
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
            Three-layer simulation stack
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        {/* Three layers stacked vertically */}
        <div className="flex flex-col flex-1" style={{ gap: "1.2vh", minHeight: 0 }}>
          {/* Layer 1 — Input */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              background: "rgba(28,79,110,0.06)",
              border: "0.15vw solid rgba(28,79,110,0.15)",
              borderRadius: "0.7vw",
              padding: "1.8vh 2.5vw",
              display: "flex",
              alignItems: "center",
              gap: "3vw",
              overflow: "hidden",
            }}
          >
            <div style={{ minWidth: "12vw" }}>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "0.3vh",
                }}
              >
                Layer 1
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.6vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                }}
              >
                Input
              </div>
            </div>
            <div
              style={{ width: "0.15vw", alignSelf: "stretch", background: "rgba(28,79,110,0.15)" }}
            />
            <div className="flex flex-1" style={{ gap: "1.2vw", minWidth: 0 }}>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "#FFFFFF",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1.2vw",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    lineHeight: 1.15,
                    marginBottom: "0.2vh",
                  }}
                >
                  Formulator
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    color: "#6B7F8E",
                    lineHeight: 1.15,
                  }}
                >
                  Mix builder
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "#FFFFFF",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1.2vw",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    lineHeight: 1.15,
                    marginBottom: "0.2vh",
                  }}
                >
                  Ingredients
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    color: "#6B7F8E",
                    lineHeight: 1.15,
                  }}
                >
                  300+ compounds
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "#FFFFFF",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1.2vw",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    lineHeight: 1.15,
                    marginBottom: "0.2vh",
                  }}
                >
                  Climate Profiler
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    color: "#6B7F8E",
                    lineHeight: 1.15,
                  }}
                >
                  Multi-zone
                </div>
              </div>
            </div>
          </div>

          {/* Arrow */}
          <div className="flex justify-center" style={{ height: "1.5vh", flexShrink: 0 }}>
            <div style={{ width: "0.2vw", background: "#1C4F6E", height: "100%", opacity: 0.3 }} />
          </div>

          {/* Layer 2 — Physics Engine */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              background: "#1C4F6E",
              borderRadius: "0.7vw",
              padding: "1.8vh 2vw",
              display: "flex",
              alignItems: "center",
              gap: "1.5vw",
              overflow: "hidden",
            }}
          >
            <div style={{ minWidth: "9vw", flexShrink: 0 }}>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "0.3vh",
                }}
              >
                Layer 2
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.6vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1.05,
                }}
              >
                Physics Engine
              </div>
            </div>
            <div
              style={{ width: "0.15vw", alignSelf: "stretch", background: "rgba(255,255,255,0.2)" }}
            />
            <div className="flex flex-1" style={{ gap: "1vw", minWidth: 0 }}>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "rgba(255,255,255,0.1)",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1vw",
                  border: "0.1vw solid rgba(255,255,255,0.15)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#FFFFFF",
                    lineHeight: 1.15,
                    marginBottom: "0.2vh",
                  }}
                >
                  BKW Solver
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2vw",
                    color: "rgba(255,255,255,0.6)",
                    lineHeight: 1.15,
                  }}
                >
                  ±2% accuracy
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "rgba(255,255,255,0.1)",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1vw",
                  border: "0.1vw solid rgba(255,255,255,0.15)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#FFFFFF",
                    lineHeight: 1.15,
                    marginBottom: "0.2vh",
                  }}
                >
                  CJ Calculator
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2vw",
                    color: "rgba(255,255,255,0.6)",
                    lineHeight: 1.15,
                  }}
                >
                  CJ detonation
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "rgba(255,255,255,0.1)",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1vw",
                  border: "0.1vw solid rgba(255,255,255,0.15)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#FFFFFF",
                    lineHeight: 1.15,
                    marginBottom: "0.2vh",
                  }}
                >
                  Ballistics
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2vw",
                    color: "rgba(255,255,255,0.6)",
                    lineHeight: 1.15,
                  }}
                >
                  Interior/ext.
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "rgba(212,137,10,0.25)",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1vw",
                  border: "0.1vw solid rgba(212,137,10,0.4)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#D4890A",
                    lineHeight: 1.15,
                    marginBottom: "0.2vh",
                  }}
                >
                  AI Optimiser
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2vw",
                    color: "rgba(255,255,255,0.6)",
                    lineHeight: 1.15,
                  }}
                >
                  Max performance
                </div>
              </div>
            </div>
          </div>

          {/* Arrow */}
          <div className="flex justify-center" style={{ height: "1.5vh", flexShrink: 0 }}>
            <div style={{ width: "0.2vw", background: "#1C4F6E", height: "100%", opacity: 0.3 }} />
          </div>

          {/* Layer 3 — Output */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              background: "rgba(212,137,10,0.07)",
              border: "0.15vw solid rgba(212,137,10,0.22)",
              borderRadius: "0.7vw",
              padding: "1.8vh 2vw",
              display: "flex",
              alignItems: "center",
              gap: "1.5vw",
              overflow: "hidden",
            }}
          >
            <div style={{ minWidth: "9vw", flexShrink: 0 }}>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "0.3vh",
                }}
              >
                Layer 3
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.6vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.05,
                }}
              >
                Output
              </div>
            </div>
            <div
              style={{ width: "0.15vw", alignSelf: "stretch", background: "rgba(28,79,110,0.15)" }}
            />
            <div className="flex flex-1" style={{ gap: "1vw", minWidth: 0 }}>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "#FFFFFF",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1vw",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    lineHeight: 1.15,
                    marginBottom: "0.2vh",
                  }}
                >
                  CJ Params
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2vw",
                    color: "#6B7F8E",
                    lineHeight: 1.15,
                  }}
                >
                  Vdet, PCJ, TCJ
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "#FFFFFF",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1vw",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    lineHeight: 1.15,
                    marginBottom: "0.2vh",
                  }}
                >
                  Pressure
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2vw",
                    color: "#6B7F8E",
                    lineHeight: 1.15,
                  }}
                >
                  P-t curves
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "#FFFFFF",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1vw",
                  border: "0.1vw solid rgba(28,79,110,0.1)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.2vw",
                    fontWeight: 600,
                    color: "#1C4F6E",
                    lineHeight: 1.15,
                    marginBottom: "0.2vh",
                  }}
                >
                  Reports
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2vw",
                    color: "#6B7F8E",
                    lineHeight: 1.15,
                  }}
                >
                  PDF/XML/CSV
                </div>
              </div>
            </div>
            <div
              style={{
                background: "#1C4F6E",
                borderRadius: "0.5vw",
                padding: "1.2vh 1.2vw",
                flexShrink: 0,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  lineHeight: 1.15,
                  marginBottom: "0.2vh",
                }}
              >
                Air-Gap Ready
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2vw",
                  color: "rgba(255,255,255,0.7)",
                  lineHeight: 1.15,
                }}
              >
                No cloud dependency
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
