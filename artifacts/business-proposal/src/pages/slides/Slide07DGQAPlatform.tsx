export default function Slide07DGQAPlatform() {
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
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5.5vh", paddingBottom: "4vh" }}
      >
        {/* Header */}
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
            Pipeline — 2026–27
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "4.8vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            DGQA Quality &amp; Trials Intelligence Platform
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        {/* 5-module grid: 3 top + 2 bottom */}
        <div className="flex flex-col flex-1" style={{ gap: "1.5vh" }}>
          <div className="flex" style={{ gap: "1.5vw" }}>
            {/* Module A */}
            <div
              style={{
                flex: 1,
                background: "#1C4F6E",
                borderRadius: "0.6vw",
                padding: "2vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "0.8vh",
                }}
              >
                Module A
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.8vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1.1,
                  marginBottom: "0.8vh",
                }}
              >
                Trials &amp; QA Orchestrator
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.5vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.7)",
                  lineHeight: 1.35,
                }}
              >
                ATP/QAP from templates · test campaign planning · digital result capture · DGQA-format I-Notes
              </div>
            </div>

            {/* Module B */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderRadius: "0.6vw",
                padding: "2vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2vw",
                  fontWeight: 600,
                  color: "#6B7F8E",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "0.8vh",
                }}
              >
                Module B
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.8vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.1,
                  marginBottom: "0.8vh",
                }}
              >
                Range &amp; Ballistics Workbench
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.5vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.35,
                }}
              >
                Standard firing schema · live trial dashboards · post-trial analytics · Detonex simulation interface
              </div>
            </div>

            {/* Module C */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderRadius: "0.6vw",
                padding: "2vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2vw",
                  fontWeight: 600,
                  color: "#6B7F8E",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "0.8vh",
                }}
              >
                Module C
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.8vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.1,
                  marginBottom: "0.8vh",
                }}
              >
                Vendor Quality Engine
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.5vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.35,
                }}
              >
                Digitised VAAR forms · AHP quality scoring · green-channel eligibility · early-warning alerts
              </div>
            </div>
          </div>

          <div className="flex" style={{ gap: "1.5vw" }}>
            {/* Module D */}
            <div
              style={{
                flex: 1,
                background: "#D4890A",
                borderRadius: "0.6vw",
                padding: "2vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2vw",
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.75)",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "0.8vh",
                }}
              >
                Module D
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.8vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1.1,
                  marginBottom: "0.8vh",
                }}
              >
                Lifecycle Quality Intelligence
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.5vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.8)",
                  lineHeight: 1.35,
                }}
              >
                Central DR &amp; failure database · pattern visualisation · shelf-life recommendations · procurement feedback loop
              </div>
            </div>

            {/* Module E */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #D4890A",
                borderRadius: "0.6vw",
                padding: "2vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "0.8vh",
                }}
              >
                Module E
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.8vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.1,
                  marginBottom: "0.8vh",
                }}
              >
                Defence Testing Portal Pro
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.5vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.35,
                }}
              >
                Gantt test planning · slot optimisation · automated test-report delivery · DTP enhancement layer
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
