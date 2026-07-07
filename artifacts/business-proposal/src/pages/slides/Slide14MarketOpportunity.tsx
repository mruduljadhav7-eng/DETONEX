export default function Slide14MarketOpportunity() {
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
          right: "-6vw",
          top: "8vh",
          width: "36vw",
          height: "36vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(28,79,110,0.07)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "6vh", paddingBottom: "5vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "3vh" }}>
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
            Market Opportunity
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
            India's defence modernisation window
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "3vw" }}>
          {/* Left: Market stats */}
          <div className="flex flex-col" style={{ width: "40vw", flexShrink: 0, gap: "2vh" }}>
            <div
              style={{
                background: "#1C4F6E",
                borderRadius: "0.7vw",
                padding: "2.5vh 2.5vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "7vw",
                  fontWeight: 800,
                  color: "#D4890A",
                  lineHeight: 1,
                  marginBottom: "0.8vh",
                }}
              >
                $320M
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.85)",
                }}
              >
                Global energetics simulation software market
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.55)",
                  marginTop: "0.8vh",
                }}
              >
                8–12% CAGR · driven by hypersonics and next-gen propulsion
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderRadius: "0.7vw",
                padding: "2.5vh 2.5vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "7vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                  marginBottom: "0.8vh",
                }}
              >
                ₹6.21L Cr
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 600,
                  color: "#1A2B3C",
                }}
              >
                India defence budget FY 2024–25
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  marginTop: "0.8vh",
                }}
              >
                Largest in India's history · 25% Make in India reserve
              </div>
            </div>
          </div>

          {/* Right: Key drivers */}
          <div className="flex flex-col flex-1" style={{ gap: "1.8vh" }}>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.4vw",
                fontWeight: 600,
                color: "#1C4F6E",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: "0.5vh",
              }}
            >
              Key Market Drivers
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #D4890A",
                borderRadius: "0.5vw",
                padding: "1.8vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.9vw",
                  fontWeight: 600,
                  color: "#1A2B3C",
                }}
              >
                Indigenisation mandate
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.7vw",
                  color: "#6B7F8E",
                  marginTop: "0.4vh",
                }}
              >
                DAP 2020 Positive Indigenisation Lists — software category inclusion planned
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #D4890A",
                borderRadius: "0.5vw",
                padding: "1.8vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.9vw",
                  fontWeight: 600,
                  color: "#1A2B3C",
                }}
              >
                Export-control risk
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.7vw",
                  color: "#6B7F8E",
                  marginTop: "0.4vh",
                }}
              >
                ITAR/EAR-controlled tools unavailable to Indian labs for classified programmes
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #D4890A",
                borderRadius: "0.5vw",
                padding: "1.8vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.9vw",
                  fontWeight: 600,
                  color: "#1A2B3C",
                }}
              >
                DGQA digital transformation
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.7vw",
                  color: "#6B7F8E",
                  marginTop: "0.4vh",
                }}
              >
                2024 re-organisation specifically targets QA process speed and digital tooling
              </div>
            </div>

            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #D4890A",
                borderRadius: "0.5vw",
                padding: "1.8vh 2vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.9vw",
                  fontWeight: 600,
                  color: "#1A2B3C",
                }}
              >
                Private sector defence growth
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.7vw",
                  color: "#6B7F8E",
                  marginTop: "0.4vh",
                }}
              >
                New private munitions manufacturers need in-house simulation capability
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
