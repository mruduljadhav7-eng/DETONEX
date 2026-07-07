export default function SlideG_UnitEconomics() {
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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4vh" }}
      >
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
            Unit Economics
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
            Pricing model &amp; margin structure
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "4vw", minHeight: 0, overflow: "hidden" }}>
          {/* Left — Pricing table */}
          <div
            style={{
              flex: 1.2,
              minHeight: 0,
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "2.2vh 2.5vw",
                borderBottom: "0.15vw solid rgba(255,255,255,0.12)",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                }}
              >
                Detonex Licence Tiers · Annual
              </div>
            </div>

            {/* Header row */}
            <div
              className="flex"
              style={{
                padding: "1.2vh 2.5vw",
                background: "rgba(255,255,255,0.08)",
                borderBottom: "0.1vw solid rgba(255,255,255,0.1)",
              }}
            >
              <div
                style={{
                  flex: 1.2,
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.5)",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                Tier
              </div>
              <div
                style={{
                  flex: 1,
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.5)",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  textAlign: "center",
                }}
              >
                Seats
              </div>
              <div
                style={{
                  flex: 1.2,
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.5)",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  textAlign: "right",
                }}
              >
                Annual Fee
              </div>
            </div>

            {/* Row 1 */}
            <div
              className="flex items-center"
              style={{
                padding: "1.8vh 2.5vw",
                borderBottom: "0.1vw solid rgba(255,255,255,0.07)",
              }}
            >
              <div style={{ flex: 1.2 }}>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3.2vw",
                    fontWeight: 600,
                    color: "#FFFFFF",
                  }}
                >
                  Research
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.6vw",
                    color: "rgba(255,255,255,0.5)",
                  }}
                >
                  DRDO lab / academic
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  color: "rgba(255,255,255,0.7)",
                  textAlign: "center",
                }}
              >
                1 seat
              </div>
              <div
                style={{
                  flex: 1.2,
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.8vw",
                  fontWeight: 800,
                  color: "#D4890A",
                  textAlign: "right",
                }}
              >
                ₹4.5L
              </div>
            </div>

            {/* Row 2 */}
            <div
              className="flex items-center"
              style={{
                padding: "1.8vh 2.5vw",
                borderBottom: "0.1vw solid rgba(255,255,255,0.07)",
                background: "rgba(255,255,255,0.04)",
              }}
            >
              <div style={{ flex: 1.2 }}>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3.2vw",
                    fontWeight: 600,
                    color: "#FFFFFF",
                  }}
                >
                  Professional
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.6vw",
                    color: "rgba(255,255,255,0.5)",
                  }}
                >
                  Dedicated lab programme
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  color: "rgba(255,255,255,0.7)",
                  textAlign: "center",
                }}
              >
                3 seats
              </div>
              <div
                style={{
                  flex: 1.2,
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.8vw",
                  fontWeight: 800,
                  color: "#D4890A",
                  textAlign: "right",
                }}
              >
                ₹12L
              </div>
            </div>

            {/* Row 3 */}
            <div
              className="flex items-center"
              style={{ padding: "1.8vh 2.5vw" }}
            >
              <div style={{ flex: 1.2 }}>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3.2vw",
                    fontWeight: 600,
                    color: "#FFFFFF",
                  }}
                >
                  Enterprise
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.6vw",
                    color: "rgba(255,255,255,0.5)",
                  }}
                >
                  Multi-project / DPSU
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  color: "rgba(255,255,255,0.7)",
                  textAlign: "center",
                }}
              >
                Unlimited
              </div>
              <div
                style={{
                  flex: 1.2,
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.8vw",
                  fontWeight: 800,
                  color: "#D4890A",
                  textAlign: "right",
                }}
              >
                ₹35L
              </div>
            </div>
          </div>

          {/* Right — 2×2 metric grid */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              height: "100%",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gridTemplateRows: "1fr 1fr",
              gap: "1.5vh",
            }}
          >
            {/* Metric 1 — Gross Margin */}
            <div
              style={{
                background: "#FFFFFF",
                borderRadius: "0.7vw",
                padding: "1.8vh 1.8vw",
                border: "0.15vw solid rgba(28,79,110,0.1)",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-start",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  marginBottom: "0.3vh",
                  whiteSpace: "nowrap",
                }}
              >
                Gross Margin
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "4vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                }}
              >
                ~87%
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  color: "#6B7F8E",
                  marginTop: "0.3vh",
                  lineHeight: 1.25,
                }}
              >
                Software-only; zero marginal COGS
              </div>
            </div>

            {/* Metric 2 — ACV */}
            <div
              style={{
                background: "#FFFFFF",
                borderRadius: "0.7vw",
                padding: "1.8vh 1.8vw",
                border: "0.15vw solid rgba(28,79,110,0.1)",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-start",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  marginBottom: "0.3vh",
                  whiteSpace: "nowrap",
                }}
              >
                Avg Contract Value
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "4vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                }}
              >
                ₹18L
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  color: "#6B7F8E",
                  marginTop: "0.3vh",
                  lineHeight: 1.25,
                }}
              >
                Blended licence + implementation
              </div>
            </div>

            {/* Metric 3 — CAC */}
            <div
              style={{
                background: "#FFFFFF",
                borderRadius: "0.7vw",
                padding: "1.8vh 1.8vw",
                border: "0.15vw solid rgba(28,79,110,0.1)",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-start",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  marginBottom: "0.3vh",
                  whiteSpace: "nowrap",
                }}
              >
                CAC
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "4vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                }}
              >
                ₹2–5L
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  color: "#6B7F8E",
                  marginTop: "0.3vh",
                  lineHeight: 1.25,
                }}
              >
                Payback under 8 months at ACV
              </div>
            </div>

            {/* Metric 4 — 5-Year LTV */}
            <div
              style={{
                background: "rgba(212,137,10,0.07)",
                borderRadius: "0.7vw",
                padding: "1.8vh 1.8vw",
                border: "0.15vw solid rgba(212,137,10,0.2)",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-start",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  marginBottom: "0.3vh",
                  whiteSpace: "nowrap",
                }}
              >
                5-Year LTV
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "4vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                }}
              >
                ₹75L–1.8Cr
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  color: "#1A2B3C",
                  marginTop: "0.3vh",
                  lineHeight: 1.25,
                }}
              >
                Professional to Enterprise · 5-year contract
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
