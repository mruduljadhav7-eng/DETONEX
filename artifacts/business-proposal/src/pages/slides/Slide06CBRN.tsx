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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "6vh", paddingBottom: "5vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "3.5vh" }}>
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
              fontSize: "5.2vw",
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
          <div className="flex flex-col" style={{ width: "40vw", flexShrink: 0, gap: "2vh" }}>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.5,
                textWrap: "pretty",
              }}
            >
              A concept-stage sovereign platform for Chemical, Biological, Radiological, and Nuclear threat scenario modelling — designed to serve strategic response planning, material characterisation, and field simulation requirements.
            </div>

            <div
              style={{
                background: "#1C4F6E",
                borderRadius: "0.6vw",
                padding: "2.5vh 2.5vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.4vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "1.2vh",
                }}
              >
                Primary User
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.4vw",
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
                  fontSize: "2.6vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.7)",
                  marginTop: "0.8vh",
                }}
              >
                Defence Research &amp; Development Establishment
              </div>
            </div>
          </div>

          {/* Right — four capability pillars */}
          <div className="flex flex-col flex-1" style={{ gap: "1.5vh" }}>
            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #1C4F6E",
                borderRadius: "0.5vw",
                padding: "2vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                  marginBottom: "0.5vh",
                }}
              >
                Dispersion &amp; Contamination Modelling
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  color: "#6B7F8E",
                }}
              >
                Agent dispersion in terrain, weather-dependent spread and contamination area estimation
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #1C4F6E",
                borderRadius: "0.5vw",
                padding: "2vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                  marginBottom: "0.5vh",
                }}
              >
                Material Characterisation Library
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  color: "#6B7F8E",
                }}
              >
                Sovereign compound database with physical, chemical, and toxicological properties
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #1C4F6E",
                borderRadius: "0.5vw",
                padding: "2vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                  marginBottom: "0.5vh",
                }}
              >
                Response Planning Simulator
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  color: "#6B7F8E",
                }}
              >
                Casualty estimation, decontamination resource planning and scenario-based exercises
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #D4890A",
                borderRadius: "0.5vw",
                padding: "2vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  marginBottom: "0.5vh",
                }}
              >
                Air-Gap Deployment · Fully Sovereign
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  color: "#6B7F8E",
                }}
              >
                No cloud dependency — all data and compute remain within classified facility boundaries
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
