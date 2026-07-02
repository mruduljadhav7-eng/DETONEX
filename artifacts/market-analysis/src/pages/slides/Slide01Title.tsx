export default function Slide01Title() {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#1A2332" }}
    >
      {/* Gold vertical accent bar */}
      <div
        className="absolute top-0 left-0 bottom-0"
        style={{ width: "0.6vw", background: "#C8A84B" }}
      />

      {/* Top decorative rule */}
      <div
        className="absolute top-0 left-0 right-0"
        style={{ height: "0.4vh", background: "#C8A84B", opacity: 0.6 }}
      />

      {/* Bottom decorative rule */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{ height: "0.4vh", background: "#C8A84B", opacity: 0.4 }}
      />

      {/* Background geometric accent */}
      <div
        className="absolute"
        style={{
          right: "-5vw",
          top: "-8vh",
          width: "45vw",
          height: "45vw",
          borderRadius: "50%",
          border: "0.3vw solid rgba(200,168,75,0.1)",
        }}
      />
      <div
        className="absolute"
        style={{
          right: "2vw",
          top: "-2vh",
          width: "30vw",
          height: "30vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(200,168,75,0.08)",
        }}
      />

      {/* Main content */}
      <div className="relative h-full flex flex-col justify-between" style={{ paddingLeft: "8vw", paddingRight: "8vw", paddingTop: "8vh", paddingBottom: "7vh" }}>
        {/* Top label */}
        <div className="flex items-center" style={{ gap: "2vw" }}>
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 600,
              color: "#C8A84B",
              letterSpacing: "0.18em",
              textTransform: "uppercase",
            }}
          >
            Valyris Systems
          </div>
          <div style={{ width: "4vw", height: "0.15vh", background: "#C8A84B", opacity: 0.5 }} />
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 400,
              color: "rgba(248,247,244,0.5)",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
            }}
          >
            Confidential — 2026
          </div>
        </div>

        {/* Centre block */}
        <div>
          {/* Kicker */}
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.4vw",
              fontWeight: 600,
              color: "#C8A84B",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              marginBottom: "2vh",
            }}
          >
            Energetics Simulation Software
          </div>

          {/* Main title */}
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "8.5vw",
              fontWeight: 800,
              color: "#F8F7F4",
              lineHeight: 0.92,
              letterSpacing: "-0.01em",
              textWrap: "balance",
              marginBottom: "3vh",
            }}
          >
            Detonex
          </div>

          {/* Subtitle */}
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "3.8vw",
              fontWeight: 600,
              color: "rgba(248,247,244,0.75)",
              letterSpacing: "0.02em",
              lineHeight: 1.2,
              marginBottom: "4vh",
            }}
          >
            Market Position &amp; Competitive Analysis
          </div>

          {/* Gold divider */}
          <div style={{ width: "10vw", height: "0.35vh", background: "#C8A84B", marginBottom: "3vh" }} />

          {/* Meta line */}
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.6vw",
              fontWeight: 400,
              color: "rgba(248,247,244,0.55)",
              lineHeight: 1.6,
            }}
          >
            Indian Defence &amp; Aerospace Market — DRDO · OFB · ISRO · DPSUs · Private Sector
          </div>
        </div>

        {/* Bottom right watermark */}
        <div className="flex justify-end">
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 400,
              color: "rgba(248,247,244,0.3)",
              letterSpacing: "0.08em",
            }}
          >
            Prepared for authorised recipients only
          </div>
        </div>
      </div>
    </div>
  );
}
