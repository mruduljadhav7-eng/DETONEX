export default function Slide20RevenueModel() {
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
          top: "10vh",
          width: "32vw",
          height: "32vw",
          borderRadius: "50%",
          border: "0.15vw solid rgba(28,79,110,0.07)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "1.5vh" }}>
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
            Financial Analysis
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "4.4vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Revenue model &amp; unit economics
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "1.9vw",
              fontWeight: 600,
              color: "#6B7F8E",
              marginTop: "0.7vh",
            }}
          >
            Plus a smaller, secondary licensing line for Retrosynthesis &amp; Virtual Lab (research customers)
          </div>
        </div>

        <div className="flex flex-1" style={{ gap: "3vw", minHeight: 0 }}>
          {/* Three revenue streams */}
          <div className="flex flex-col" style={{ flex: 1, gap: "1.6vh", minHeight: 0 }}>
            {/* Stream 1 */}
            <div
              style={{
                background: "#1C4F6E",
                borderRadius: "0.7vw",
                padding: "2.2vh 2.5vw",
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
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  marginBottom: "1vh",
                }}
              >
                Stream 1 — Recurring
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.4vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1.1,
                  marginBottom: "1.5vh",
                }}
              >
                Software Licences
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.7)",
                  lineHeight: 1.4,
                }}
              >
                Academic · Professional · Enterprise annual licences across all three platforms. Multi-year commitments available at volume discounts.
              </div>
            </div>

            {/* Stream 2 */}
            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderRadius: "0.7vw",
                padding: "2.2vh 2.5vw",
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
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  marginBottom: "1vh",
                }}
              >
                Stream 2 — Recurring
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.4vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.1,
                  marginBottom: "1.5vh",
                }}
              >
                Annual Maintenance &amp; Support
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.4,
                }}
              >
                Updates, patch releases, dedicated SLA, on-site technical support for enterprise customers. Bundled with all institutional licences.
              </div>
            </div>
          </div>

          {/* Stream 3 + unit economics */}
          <div className="flex flex-col" style={{ flex: 1, gap: "2vh" }}>
            {/* Stream 3 */}
            <div
              style={{
                background: "#D4890A",
                borderRadius: "0.7vw",
                padding: "2.2vh 2.5vw",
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
                  color: "rgba(255,255,255,0.7)",
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  marginBottom: "1vh",
                }}
              >
                Stream 3 — Project-Based
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.4vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1.1,
                  marginBottom: "1.5vh",
                }}
              >
                Professional Services
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.82)",
                  lineHeight: 1.4,
                }}
              >
                On-site deployment, integration with customer data systems, custom compound database build, training programmes, and validation consulting.
              </div>
            </div>

            {/* Unit economics + pricing */}
            <div
              style={{
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #1C4F6E",
                borderRadius: "0.7vw",
                padding: "1.6vh 2.5vw",
                flex: 1,
                minHeight: 0,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.8vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  marginBottom: "0.8vh",
                }}
              >
                Unit Economics — Detonex
              </div>

              {/* Pricing tiers */}
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#1A2B3C",
                  marginBottom: "0.3vh",
                }}
              >
                Academic: ₹4.5L / seat / yr
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#1A2B3C",
                  marginBottom: "0.3vh",
                }}
              >
                Professional: ₹12L / seat / yr
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.2vw",
                  fontWeight: 600,
                  color: "#1A2B3C",
                  marginBottom: "0.8vh",
                }}
              >
                Enterprise: ₹35L / programme / yr
              </div>

              {/* Key metrics row */}
              <div className="flex" style={{ gap: "1.5vw", marginTop: "0.3vh" }}>
                <div
                  style={{
                    flex: 1,
                    background: "#F4F7FA",
                    borderRadius: "0.4vw",
                    padding: "0.5vh 0.8vw",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontFamily: "var(--font-display-family)",
                      fontSize: "2.6vw",
                      fontWeight: 800,
                      color: "#1C4F6E",
                      lineHeight: 1,
                    }}
                  >
                    ~82%
                  </div>
                  <div
                    style={{
                      fontFamily: "var(--font-body-family)",
                      fontSize: "1.6vw",
                      color: "#6B7F8E",
                      marginTop: "0.3vh",
                    }}
                  >
                    Gross Margin
                  </div>
                </div>
                <div
                  style={{
                    flex: 1,
                    background: "#F4F7FA",
                    borderRadius: "0.4vw",
                    padding: "0.5vh 0.8vw",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontFamily: "var(--font-display-family)",
                      fontSize: "2.6vw",
                      fontWeight: 800,
                      color: "#D4890A",
                      lineHeight: 1,
                    }}
                  >
                    ₹1.05 Cr
                  </div>
                  <div
                    style={{
                      fontFamily: "var(--font-body-family)",
                      fontSize: "1.6vw",
                      color: "#6B7F8E",
                      marginTop: "0.3vh",
                    }}
                  >
                    Avg Enterprise ACV (3-yr)
                  </div>
                </div>
                <div
                  style={{
                    flex: 1,
                    background: "#F4F7FA",
                    borderRadius: "0.4vw",
                    padding: "0.5vh 0.8vw",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontFamily: "var(--font-display-family)",
                      fontSize: "2.6vw",
                      fontWeight: 800,
                      color: "#1C4F6E",
                      lineHeight: 1,
                    }}
                  >
                    &lt;8 mo
                  </div>
                  <div
                    style={{
                      fontFamily: "var(--font-body-family)",
                      fontSize: "1.6vw",
                      color: "#6B7F8E",
                      marginTop: "0.3vh",
                    }}
                  >
                    CAC Payback
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
