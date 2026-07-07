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
              marginBottom: "0.6vh",
            }}
          >
            Financial Projections · Indicative Only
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
            Illustrative 3-year revenue outlook [unverified]
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "4vw" }}>
          {/* Bar chart — manual, no .map() */}
          <div
            className="flex flex-col"
            style={{ flex: 1.5 }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.4vw",
                fontWeight: 600,
                color: "#1C4F6E",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: "2vh",
              }}
            >
              Revenue Projection (₹ Cr — indicative)
            </div>

            {/* Chart area */}
            <div
              className="flex items-end flex-1"
              style={{ gap: "3vw", paddingBottom: "1vh", borderBottom: "0.2vh solid rgba(28,79,110,0.15)" }}
            >
              {/* Year 1 */}
              <div className="flex flex-col items-center" style={{ flex: 1 }}>
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "3.5vw",
                    fontWeight: 800,
                    color: "#1C4F6E",
                    marginBottom: "1vh",
                  }}
                >
                  ~₹2–5 Cr
                </div>
                <div
                  style={{
                    width: "100%",
                    height: "15vh",
                    background: "rgba(28,79,110,0.25)",
                    borderRadius: "0.4vw 0.4vw 0 0",
                    border: "0.15vw solid rgba(28,79,110,0.3)",
                  }}
                />
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    fontWeight: 600,
                    color: "#6B7F8E",
                    marginTop: "1.2vh",
                  }}
                >
                  Year 1
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.4vw",
                    color: "#6B7F8E",
                  }}
                >
                  FY 2026–27
                </div>
              </div>

              {/* Year 2 */}
              <div className="flex flex-col items-center" style={{ flex: 1 }}>
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "3.5vw",
                    fontWeight: 800,
                    color: "#D4890A",
                    marginBottom: "1vh",
                  }}
                >
                  ~₹10–18 Cr
                </div>
                <div
                  style={{
                    width: "100%",
                    height: "28vh",
                    background: "#D4890A",
                    borderRadius: "0.4vw 0.4vw 0 0",
                    opacity: 0.7,
                  }}
                />
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    fontWeight: 600,
                    color: "#6B7F8E",
                    marginTop: "1.2vh",
                  }}
                >
                  Year 2
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.4vw",
                    color: "#6B7F8E",
                  }}
                >
                  FY 2027–28
                </div>
              </div>

              {/* Year 3 */}
              <div className="flex flex-col items-center" style={{ flex: 1 }}>
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "3.5vw",
                    fontWeight: 800,
                    color: "#1C4F6E",
                    marginBottom: "1vh",
                  }}
                >
                  ~₹25–40 Cr
                </div>
                <div
                  style={{
                    width: "100%",
                    height: "42vh",
                    background: "#1C4F6E",
                    borderRadius: "0.4vw 0.4vw 0 0",
                  }}
                />
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.8vw",
                    fontWeight: 600,
                    color: "#6B7F8E",
                    marginTop: "1.2vh",
                  }}
                >
                  Year 3
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "2.4vw",
                    color: "#6B7F8E",
                  }}
                >
                  FY 2028–29
                </div>
              </div>
            </div>
          </div>

          {/* Assumptions */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.7vw",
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
                marginBottom: "2vh",
              }}
            >
              Key Assumptions
            </div>

            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.75)",
                lineHeight: 1.45,
                marginBottom: "1.5vh",
              }}
            >
              Year 1: 2–4 DRDO/institutional Detonex licences + initial GeM sales
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.75)",
                lineHeight: 1.45,
                marginBottom: "1.5vh",
              }}
            >
              Year 2: DGQA Platform pilot + enterprise licences + professional services
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.75)",
                lineHeight: 1.45,
                marginBottom: "2vh",
              }}
            >
              Year 3: Multi-directorate rollout + private sector growth + CBRN seed
            </div>

            <div
              style={{
                background: "rgba(212,137,10,0.15)",
                borderRadius: "0.5vw",
                padding: "1.5vh 1.8vw",
                border: "0.12vw solid rgba(212,137,10,0.25)",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.5vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.55)",
                  lineHeight: 1.4,
                  fontStyle: "italic",
                }}
              >
                All figures are illustrative, indicative ranges only. Not audited financial projections. Subject to material variation based on actual procurement outcomes.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
