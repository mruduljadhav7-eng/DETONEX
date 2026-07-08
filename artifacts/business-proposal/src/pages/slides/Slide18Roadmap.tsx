export default function Slide18Roadmap() {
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
          top: "12vh",
          width: "28vw",
          height: "28vw",
          borderRadius: "50%",
          border: "0.15vw solid rgba(28,79,110,0.07)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "3.5vh", paddingBottom: "2.5vh" }}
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
              marginBottom: "0.8vh",
            }}
          >
            Key Plan &amp; Roadmap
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
            Three-phase delivery programme
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        {/* Phase timeline — three phases in columns with connector line */}
        <div className="flex flex-1" style={{ gap: "0", position: "relative", minHeight: 0 }}>
          {/* Horizontal connector line */}
          <div
            style={{
              position: "absolute",
              top: "4.5vh",
              left: "5vw",
              right: "5vw",
              height: "0.3vh",
              background: "rgba(28,79,110,0.15)",
            }}
          />

          {/* Phase 1 */}
          <div className="flex flex-col" style={{ flex: 1, paddingRight: "2vw", minHeight: 0 }}>
            <div
              style={{
                width: "3.2vw",
                height: "3.2vw",
                borderRadius: "50%",
                background: "#1C4F6E",
                border: "0.3vw solid #D4890A",
                marginBottom: "1.1vh",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#D4890A",
                }}
              >
                1
              </div>
            </div>
            <div
              style={{
                background: "#1C4F6E",
                borderRadius: "0.7vw",
                padding: "1.3vh 1.7vw",
                flex: 1,
                minHeight: 0,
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
                  marginBottom: "0.8vh",
                }}
              >
                Now — Q4 2026
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.4vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1.1,
                  marginBottom: "0.8vh",
                }}
              >
                Detonex Commercial Launch
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.7)",
                  lineHeight: 1.2,
                }}
              >
                Full feature set, all deployment modes · DRDO pilot · GeM registration
              </div>
            </div>
          </div>

          {/* Phase 2 */}
          <div className="flex flex-col" style={{ flex: 1, paddingRight: "2vw", minHeight: 0 }}>
            <div
              style={{
                width: "3.2vw",
                height: "3.2vw",
                borderRadius: "50%",
                background: "#D4890A",
                border: "0.3vw solid #D4890A",
                marginBottom: "1.1vh",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                }}
              >
                2
              </div>
            </div>
            <div
              style={{
                background: "#FFFFFF",
                border: "0.15vw solid #E8EEF4",
                borderRadius: "0.7vw",
                padding: "1.3vh 1.7vw",
                flex: 1,
                minHeight: 0,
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
                  marginBottom: "0.8vh",
                }}
              >
                Q1 2027 — Q4 2027
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.4vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.1,
                  marginBottom: "0.8vh",
                }}
              >
                DGQA Platform Launch
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.2,
                }}
              >
                All 5 modules at pilot DGQA · Enterprise tier · API integration
              </div>
            </div>
          </div>

          {/* Phase 3 */}
          <div className="flex flex-col" style={{ flex: 1, minHeight: 0 }}>
            <div
              style={{
                width: "3.2vw",
                height: "3.2vw",
                borderRadius: "50%",
                background: "rgba(28,79,110,0.15)",
                border: "0.3vw solid rgba(28,79,110,0.3)",
                marginBottom: "1.1vh",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  opacity: 0.5,
                }}
              >
                3
              </div>
            </div>
            <div
              style={{
                background: "#FFFFFF",
                border: "0.15vw solid #E8EEF4",
                borderRadius: "0.7vw",
                padding: "1.3vh 1.7vw",
                flex: 1,
                minHeight: 0,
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
                  marginBottom: "0.8vh",
                }}
              >
                2028 onwards
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.4vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.1,
                  marginBottom: "0.8vh",
                }}
              >
                CBRN Platform &amp; Scale
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.2,
                }}
              >
                DRDE Gwalior CBRN pilot · coupled solver · pan-DRDO agreement
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
