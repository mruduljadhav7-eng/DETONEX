export default function Slide21FinancialProjection() {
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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "3.5vh", paddingBottom: "2.5vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "1.2vh" }}>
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
            Financial Projections · FY 2026–29
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "3.4vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            3-year ARR forecast — Detonex-led growth
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "4vw", minHeight: 0 }}>
          {/* Bar chart */}
          <div
            className="flex flex-col"
            style={{ flex: 1.5, minHeight: 0 }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.7vw",
                fontWeight: 600,
                color: "#1C4F6E",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: "1vh",
              }}
            >
              Annual Recurring Revenue (₹ Cr)
            </div>

            {/* Chart area */}
            <div
              className="flex items-end flex-1"
              style={{ gap: "3vw", paddingBottom: "1vh", borderBottom: "0.2vh solid rgba(28,79,110,0.15)", minHeight: 0 }}
            >
              {/* Year 1 — ₹1.5 Cr */}
              <div className="flex flex-col items-center" style={{ flex: 1 }}>
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "2.4vw",
                    fontWeight: 800,
                    color: "#1C4F6E",
                    marginBottom: "0.6vh",
                  }}
                >
                  ₹1.5 Cr
                </div>
                <div
                  style={{
                    width: "100%",
                    height: "3vh",
                    background: "rgba(28,79,110,0.25)",
                    borderRadius: "0.4vw 0.4vw 0 0",
                    border: "0.15vw solid rgba(28,79,110,0.3)",
                  }}
                />
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.6vw",
                    fontWeight: 600,
                    color: "#6B7F8E",
                    marginTop: "0.7vh",
                  }}
                >
                  Year 1
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    color: "#6B7F8E",
                  }}
                >
                  FY 2026–27
                </div>
              </div>

              {/* Year 2 — ₹4 Cr */}
              <div className="flex flex-col items-center" style={{ flex: 1 }}>
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "2.4vw",
                    fontWeight: 800,
                    color: "#D4890A",
                    marginBottom: "0.6vh",
                  }}
                >
                  ₹4 Cr
                </div>
                <div
                  style={{
                    width: "100%",
                    height: "8vh",
                    background: "#D4890A",
                    borderRadius: "0.4vw 0.4vw 0 0",
                    opacity: 0.8,
                  }}
                />
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.6vw",
                    fontWeight: 600,
                    color: "#6B7F8E",
                    marginTop: "0.7vh",
                  }}
                >
                  Year 2
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    color: "#6B7F8E",
                  }}
                >
                  FY 2027–28
                </div>
              </div>

              {/* Year 3 — ₹10 Cr */}
              <div className="flex flex-col items-center" style={{ flex: 1 }}>
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "2.4vw",
                    fontWeight: 800,
                    color: "#1C4F6E",
                    marginBottom: "0.6vh",
                  }}
                >
                  ₹10 Cr
                </div>
                <div
                  style={{
                    width: "100%",
                    height: "20vh",
                    background: "#1C4F6E",
                    borderRadius: "0.4vw 0.4vw 0 0",
                  }}
                />
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.6vw",
                    fontWeight: 600,
                    color: "#6B7F8E",
                    marginTop: "0.7vh",
                  }}
                >
                  Year 3
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.5vw",
                    color: "#6B7F8E",
                  }}
                >
                  FY 2028–29
                </div>
              </div>
            </div>

            {/* CAGR callout below chart */}
            <div
              className="flex"
              style={{ gap: "2.5vw", marginTop: "1.2vh" }}
            >
              <div
                style={{
                  flex: 1,
                  background: "#1C4F6E",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1.5vw",
                  display: "flex",
                  alignItems: "center",
                  gap: "1.2vw",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "4.2vw",
                    fontWeight: 800,
                    color: "#D4890A",
                    lineHeight: 1,
                  }}
                >
                  158%
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "rgba(255,255,255,0.85)",
                    lineHeight: 1.25,
                  }}
                >
                  2-yr CAGR (FY27–29)
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  background: "#FFFFFF",
                  border: "0.12vw solid #E8EEF4",
                  borderRadius: "0.5vw",
                  padding: "1.2vh 1.5vw",
                  display: "flex",
                  alignItems: "center",
                  gap: "1.2vw",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "4.2vw",
                    fontWeight: 800,
                    color: "#1C4F6E",
                    lineHeight: 1,
                  }}
                >
                  6.7×
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#6B7F8E",
                    lineHeight: 1.25,
                  }}
                >
                  ARR growth (3yr)
                </div>
              </div>
            </div>
          </div>

          {/* Key Assumptions */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.7vw",
              padding: "1.3vh 1.8vw",
              overflow: "hidden",
              minHeight: 0,
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.6vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                marginBottom: "1vh",
              }}
            >
              Key Assumptions
            </div>

            {/* Y1 */}
            <div style={{ marginBottom: "1vh" }}>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.4vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1,
                  marginBottom: "0.5vh",
                }}
              >
                Year 1 · ₹1.5 Cr
              </div>
              <div
                style={{ height: "0.2vh", background: "rgba(212,137,10,0.4)", marginBottom: "0.5vh" }}
              />
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  color: "rgba(255,255,255,0.65)",
                  lineHeight: 1.2,
                }}
              >
                5–7 Detonex institutional licences plus implementation and onboarding services
              </div>
            </div>

            {/* Y2 */}
            <div style={{ marginBottom: "1vh" }}>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.4vw",
                  fontWeight: 800,
                  color: "#D4890A",
                  lineHeight: 1,
                  marginBottom: "0.5vh",
                }}
              >
                Year 2 · ₹4 Cr
              </div>
              <div
                style={{ height: "0.2vh", background: "rgba(212,137,10,0.4)", marginBottom: "0.5vh" }}
              />
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  color: "rgba(255,255,255,0.65)",
                  lineHeight: 1.2,
                }}
              >
                DGQA Platform pilot (1 directorate) plus 10 Detonex licences across DRDO network
              </div>
            </div>

            {/* Y3 */}
            <div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.4vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1,
                  marginBottom: "0.3vh",
                }}
              >
                Year 3 · ₹10 Cr
              </div>
              <div
                style={{ height: "0.2vh", background: "rgba(212,137,10,0.4)", marginBottom: "0.5vh" }}
              />
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  color: "rgba(255,255,255,0.65)",
                  lineHeight: 1.2,
                }}
              >
                2 DGQA directorates live plus 22 Detonex seats plus CBRN beta revenues
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
