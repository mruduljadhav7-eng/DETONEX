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

        <div className="flex flex-1" style={{ gap: "4vw" }}>
          {/* Left — Pricing table */}
          <div
            style={{
              flex: 1.2,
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

          {/* Right — metrics */}
          <div className="flex flex-col" style={{ flex: 1, gap: "2vh" }}>
            {/* Metric 1 */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                borderRadius: "0.7vw",
                padding: "2vh 2.5vw",
                border: "0.15vw solid rgba(28,79,110,0.1)",
                overflow: "hidden",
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
                  marginBottom: "0.5vh",
                }}
              >
                Gross Margin
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "5.5vw",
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
                }}
              >
                Software-only delivery; zero marginal COGS per new licence
              </div>
            </div>

            {/* Metric 2 */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                borderRadius: "0.7vw",
                padding: "2vh 2.5vw",
                border: "0.15vw solid rgba(28,79,110,0.1)",
                overflow: "hidden",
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
                  marginBottom: "0.5vh",
                }}
              >
                Avg Contract Value
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "5.5vw",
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
                }}
              >
                Blended licence + implementation — CAC payback under 8 months
              </div>
            </div>

            {/* Metric 3 */}
            <div
              style={{
                flex: 1,
                background: "rgba(212,137,10,0.07)",
                borderRadius: "0.7vw",
                padding: "2vh 2.5vw",
                border: "0.15vw solid rgba(212,137,10,0.2)",
                overflow: "hidden",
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
                  marginBottom: "0.5vh",
                }}
              >
                5-Year LTV
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "5.5vw",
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
                }}
              >
                Professional to Enterprise tier over 5-year institutional contract
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
