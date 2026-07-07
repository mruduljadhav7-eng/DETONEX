export default function Slide10Technology() {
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
          right: "-5vw",
          bottom: "-8vh",
          width: "32vw",
          height: "32vw",
          borderRadius: "50%",
          border: "0.18vw solid rgba(212,137,10,0.1)",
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
            Technology
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "5vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Built for accuracy and sovereignty
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "3vw" }}>
          {/* Left column: Physics engine */}
          <div className="flex flex-col" style={{ flex: 1, gap: "1.8vh" }}>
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
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "1vh",
                }}
              >
                Physics Engine
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.8)",
                  lineHeight: 1.45,
                }}
              >
                BKW equation-of-state solver validated to ±2% against LLNL published data. Native ballistics integrator with JWL parameter sets for 60+ compounds.
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderRadius: "0.6vw",
                padding: "2.5vh 2.5vw",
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
                  marginBottom: "1vh",
                }}
              >
                AI Optimiser
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 400,
                  color: "#1A2B3C",
                  lineHeight: 1.45,
                }}
              >
                Bayesian optimisation engine targets user-defined performance metrics. Reduces manual formulation iteration cycles by 60–70%.
              </div>
            </div>
          </div>

          {/* Right column: Deployment + validation */}
          <div className="flex flex-col" style={{ flex: 1, gap: "1.8vh" }}>
            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderRadius: "0.6vw",
                padding: "2.5vh 2.5vw",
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
                  marginBottom: "1vh",
                }}
              >
                Deployment Stack
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 400,
                  color: "#1A2B3C",
                  lineHeight: 1.45,
                }}
              >
                Desktop air-gap · Private on-premises cloud · SaaS India data residency. Identical feature set across all three deployment modes.
              </div>
            </div>

            <div
              style={{
                background: "#D4890A",
                borderRadius: "0.6vw",
                padding: "2.5vh 2.5vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.75)",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "1vh",
                }}
              >
                Validation Standards
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.88)",
                  lineHeight: 1.45,
                }}
              >
                ±2% specific impulse · ±3% detonation velocity · ±5% burn time. Benchmarked against LLNL, NASA CEA, and STANAG 4489 reference data.
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #1C4F6E",
                borderRadius: "0.6vw",
                padding: "2vh 2.5vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                  lineHeight: 1.2,
                }}
              >
                47+ input parameters · 35+ output metrics · No internet required
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
