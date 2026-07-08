export default function Slide06CBRN() {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#F4F7FA" }}
    >
      {/* Top amber rule */}
      <div
        className="absolute top-0 left-0 right-0"
        style={{ height: "0.5vh", background: "#D4890A" }}
      />
      {/* Left primary bar */}
      <div
        className="absolute top-0 left-0 bottom-0"
        style={{ width: "0.6vw", background: "#1C4F6E" }}
      />

      <div
        className="absolute"
        style={{
          left: "42vw",
          top: "-10vh",
          width: "40vw",
          height: "40vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(28,79,110,0.07)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "3.5vh", paddingBottom: "2.5vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "1.4vh" }}>
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 600,
              color: "#D4890A",
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              marginBottom: "0.8vh",
            }}
          >
            Pipeline — 2027 · DRDE Gwalior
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
            CBRN Threat Modelling Platform
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "4vw" }}>
          {/* Left narrative */}
          <div className="flex flex-col" style={{ width: "40vw", flexShrink: 0, gap: "1.2vh", minHeight: 0, overflow: "hidden" }}>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.6vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.3,
                textWrap: "pretty",
              }}
            >
              A concept-stage sovereign platform for CBRN threat modelling and response planning.
            </div>

            <div
              style={{
                background: "#1C4F6E",
                borderRadius: "0.6vw",
                padding: "1.3vh 1.6vw",
                overflow: "hidden",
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
                  marginBottom: "0.4vh",
                }}
              >
                Primary User
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1.1,
                }}
              >
                DRDE Gwalior
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.4vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.7)",
                  marginTop: "0.4vh",
                }}
              >
                Defence Research &amp; Development Establishment
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderRadius: "0.6vw",
                padding: "1.3vh 1.6vw",
                overflow: "hidden",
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
                  marginBottom: "0.4vh",
                }}
              >
                Technology Reuse
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  fontWeight: 400,
                  color: "#1A2B3C",
                  lineHeight: 1.3,
                }}
              >
                Built on Detonex&apos;s validated CJ solver and BKW EOS engine, extended for chemical/biological agent dispersion and casualty modelling.
              </div>
            </div>

            <div className="flex" style={{ gap: "1vw" }}>
              <div
                style={{
                  flex: 1,
                  background: "#FFFFFF",
                  border: "0.12vw solid #E8EEF4",
                  borderRadius: "0.5vw",
                  padding: "1vh 1.2vw",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "2.2vw",
                    fontWeight: 800,
                    color: "#1C4F6E",
                    lineHeight: 1.05,
                  }}
                >
                  4
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.2vw",
                    color: "#6B7F8E",
                  }}
                >
                  Core modules
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  background: "#FFFFFF",
                  border: "0.12vw solid #E8EEF4",
                  borderRadius: "0.5vw",
                  padding: "1vh 1.2vw",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "2.2vw",
                    fontWeight: 800,
                    color: "#D4890A",
                    lineHeight: 1.05,
                  }}
                >
                  2027
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.2vw",
                    color: "#6B7F8E",
                  }}
                >
                  Target pilot
                </div>
              </div>
            </div>
          </div>

          {/* Right — four capability pillars */}
          <div className="flex flex-col flex-1" style={{ gap: "0.9vh", minHeight: 0, overflow: "hidden" }}>
            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #1C4F6E",
                borderRadius: "0.5vw",
                padding: "0.9vh 1.5vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.6vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                  lineHeight: 1.15,
                  marginBottom: "0.2vh",
                }}
              >
                Dispersion Modelling
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  color: "#6B7F8E",
                  lineHeight: 1.15,
                }}
              >
                Agent spread across terrain
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #1C4F6E",
                borderRadius: "0.5vw",
                padding: "0.9vh 1.5vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.6vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                  lineHeight: 1.15,
                  marginBottom: "0.2vh",
                }}
              >
                Material Library
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  color: "#6B7F8E",
                  lineHeight: 1.15,
                }}
              >
                Sovereign compound database
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #1C4F6E",
                borderRadius: "0.5vw",
                padding: "0.9vh 1.5vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.6vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                  lineHeight: 1.15,
                  marginBottom: "0.2vh",
                }}
              >
                Response Planning
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  color: "#6B7F8E",
                  lineHeight: 1.15,
                }}
              >
                Casualty &amp; resource models
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #D4890A",
                borderRadius: "0.5vw",
                padding: "0.9vh 1.5vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.6vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  lineHeight: 1.15,
                  marginBottom: "0.2vh",
                }}
              >
                Air-Gap Deployment
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  color: "#6B7F8E",
                  lineHeight: 1.15,
                }}
              >
                Fully sovereign, no cloud
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
