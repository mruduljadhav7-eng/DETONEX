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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "4.5vh", paddingBottom: "3vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "1.6vh" }}>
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
              fontSize: "4vw",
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
        <div className="flex flex-col flex-1" style={{ gap: "1.2vh", minHeight: 0 }}>
          <div className="flex" style={{ gap: "1.5vw", flex: 1, minHeight: 0 }}>
            {/* Module A */}
            <div
              style={{
                flex: 1,
                minWidth: 0,
                background: "#1C4F6E",
                borderRadius: "0.6vw",
                padding: "0.9vh 1.4vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "0.35vh",
                }}
              >
                Module A
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.6vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1.1,
                  marginBottom: "0.35vh",
                }}
              >
                Trials &amp; QA Orchestrator
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.7)",
                  lineHeight: 1.15,
                }}
              >
                Digital ATP/QAP with audit trail
              </div>
            </div>

            {/* Module B */}
            <div
              style={{
                flex: 1,
                minWidth: 0,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderRadius: "0.6vw",
                padding: "0.9vh 1.4vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#6B7F8E",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "0.35vh",
                }}
              >
                Module B
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.6vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.1,
                  marginBottom: "0.35vh",
                }}
              >
                Range &amp; Ballistics Workbench
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.15,
                }}
              >
                Live trial dashboards
              </div>
            </div>

            {/* Module C */}
            <div
              style={{
                flex: 1,
                minWidth: 0,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderRadius: "0.6vw",
                padding: "0.9vh 1.4vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#6B7F8E",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "0.35vh",
                }}
              >
                Module C
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.6vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.1,
                  marginBottom: "0.35vh",
                }}
              >
                Vendor Quality Engine
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.15,
                }}
              >
                VAAR scoring &amp; early-warning alerts
              </div>
            </div>
          </div>

          <div className="flex" style={{ gap: "1.5vw", flex: 1, minHeight: 0 }}>
            {/* Module D */}
            <div
              style={{
                flex: 1,
                minWidth: 0,
                background: "#D4890A",
                borderRadius: "0.6vw",
                padding: "0.9vh 1.4vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.75)",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "0.35vh",
                }}
              >
                Module D
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.6vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1.1,
                  marginBottom: "0.35vh",
                }}
              >
                Lifecycle Quality Intelligence
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.8)",
                  lineHeight: 1.15,
                }}
              >
                DR database &amp; shelf-life insights
              </div>
            </div>

            {/* Module E */}
            <div
              style={{
                flex: 1,
                minWidth: 0,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #D4890A",
                borderRadius: "0.6vw",
                padding: "0.9vh 1.4vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "0.35vh",
                }}
              >
                Module E
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.6vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.1,
                  marginBottom: "0.35vh",
                }}
              >
                Defence Testing Portal Pro
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.15,
                }}
              >
                Gantt planning, auto test reports
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
