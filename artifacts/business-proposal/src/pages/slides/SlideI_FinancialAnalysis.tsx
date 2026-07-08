export default function SlideI_FinancialAnalysis() {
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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "3.5vh", paddingBottom: "2.5vh" }}
      >
        <div style={{ marginBottom: "1.3vh" }}>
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
            Financial Analysis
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
            Capacity utilisation &amp; revenue projections
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "4vw", minHeight: 0 }}>
          {/* Table */}
          <div style={{ flex: 1.6, overflow: "hidden", minHeight: 0 }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontFamily: "var(--font-body-family)",
              }}
            >
              {/* Header */}
              <thead>
                <tr style={{ background: "#1C4F6E" }}>
                  <th
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "left",
                      fontSize: "1.5vw",
                      fontWeight: 600,
                      color: "#FFFFFF",
                      letterSpacing: "0.06em",
                      borderRadius: "0.5vw 0 0 0",
                    }}
                  >
                    Year of Production
                  </th>
                  <th
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "center",
                      fontSize: "1.5vw",
                      fontWeight: 600,
                      color: "#FFFFFF",
                      letterSpacing: "0.06em",
                    }}
                  >
                    Capacity
                  </th>
                  <th
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "right",
                      fontSize: "1.5vw",
                      fontWeight: 600,
                      color: "#FFFFFF",
                      letterSpacing: "0.06em",
                    }}
                  >
                    Revenue (₹)
                  </th>
                  <th
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "right",
                      fontSize: "1.5vw",
                      fontWeight: 600,
                      color: "#D4890A",
                      letterSpacing: "0.06em",
                      borderRadius: "0 0.5vw 0 0",
                    }}
                  >
                    Net Profit (₹)
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* Row 1 */}
                <tr style={{ background: "#FFFFFF" }}>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      fontSize: "1.8vw",
                      fontWeight: 600,
                      color: "#1C4F6E",
                      borderBottom: "0.1vw solid rgba(28,79,110,0.08)",
                    }}
                  >
                    1st Year (FY 2026–27)
                    <div
                      style={{
                        fontSize: "1.4vw",
                        fontWeight: 400,
                        color: "#6B7F8E",
                        marginTop: "0.1vh",
                        lineHeight: 1.15,
                      }}
                    >
                      Detonex licences + implementation services
                    </div>
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "center",
                      fontSize: "1.9vw",
                      fontWeight: 700,
                      color: "#1C4F6E",
                      borderBottom: "0.1vw solid rgba(28,79,110,0.08)",
                    }}
                  >
                    50%
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "right",
                      fontSize: "1.9vw",
                      fontWeight: 700,
                      color: "#1A2B3C",
                      borderBottom: "0.1vw solid rgba(28,79,110,0.08)",
                    }}
                  >
                    1,50,00,000
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "right",
                      fontSize: "1.9vw",
                      fontWeight: 700,
                      color: "#1C4F6E",
                      borderBottom: "0.1vw solid rgba(28,79,110,0.08)",
                    }}
                  >
                    10,00,000
                  </td>
                </tr>

                {/* Row 2 */}
                <tr style={{ background: "rgba(28,79,110,0.03)" }}>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      fontSize: "1.8vw",
                      fontWeight: 600,
                      color: "#1C4F6E",
                      borderBottom: "0.1vw solid rgba(28,79,110,0.08)",
                    }}
                  >
                    2nd Year (FY 2027–28)
                    <div
                      style={{
                        fontSize: "1.4vw",
                        fontWeight: 400,
                        color: "#6B7F8E",
                        marginTop: "0.1vh",
                        lineHeight: 1.15,
                      }}
                    >
                      DGQA pilot + 10 Detonex licences + services
                    </div>
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "center",
                      fontSize: "1.9vw",
                      fontWeight: 700,
                      color: "#1C4F6E",
                      borderBottom: "0.1vw solid rgba(28,79,110,0.08)",
                    }}
                  >
                    75%
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "right",
                      fontSize: "1.9vw",
                      fontWeight: 700,
                      color: "#1A2B3C",
                      borderBottom: "0.1vw solid rgba(28,79,110,0.08)",
                    }}
                  >
                    4,00,00,000
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "right",
                      fontSize: "1.9vw",
                      fontWeight: 700,
                      color: "#1C4F6E",
                      borderBottom: "0.1vw solid rgba(28,79,110,0.08)",
                    }}
                  >
                    40,00,000
                  </td>
                </tr>

                {/* Row 3 */}
                <tr style={{ background: "#FFFFFF" }}>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      fontSize: "1.8vw",
                      fontWeight: 600,
                      color: "#1C4F6E",
                      borderBottom: "0.2vw solid rgba(28,79,110,0.15)",
                    }}
                  >
                    3rd Year (FY 2028–29)
                    <div
                      style={{
                        fontSize: "1.4vw",
                        fontWeight: 400,
                        color: "#6B7F8E",
                        marginTop: "0.1vh",
                        lineHeight: 1.15,
                      }}
                    >
                      2 DGQA directorates + 22 Detonex + CBRN beta
                    </div>
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "center",
                      fontSize: "1.9vw",
                      fontWeight: 700,
                      color: "#1C4F6E",
                      borderBottom: "0.2vw solid rgba(28,79,110,0.15)",
                    }}
                  >
                    100%
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "right",
                      fontSize: "1.9vw",
                      fontWeight: 700,
                      color: "#1A2B3C",
                      borderBottom: "0.2vw solid rgba(28,79,110,0.15)",
                    }}
                  >
                    10,00,00,000
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "right",
                      fontSize: "1.9vw",
                      fontWeight: 700,
                      color: "#1C4F6E",
                      borderBottom: "0.2vw solid rgba(28,79,110,0.15)",
                    }}
                  >
                    1,50,00,000
                  </td>
                </tr>

                {/* Total row */}
                <tr style={{ background: "rgba(212,137,10,0.1)" }}>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      fontSize: "1.9vw",
                      fontWeight: 700,
                      color: "#1C4F6E",
                      borderRadius: "0 0 0 0.5vw",
                    }}
                  >
                    TOTAL (3 Years)
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "center",
                      fontSize: "1.8vw",
                      color: "#6B7F8E",
                    }}
                  >
                    —
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "right",
                      fontSize: "2vw",
                      fontWeight: 800,
                      color: "#1C4F6E",
                    }}
                  >
                    15,50,00,000
                  </td>
                  <td
                    style={{
                      padding: "0.55vh 1.2vw",
                      textAlign: "right",
                      fontSize: "2vw",
                      fontWeight: 800,
                      color: "#D4890A",
                      borderRadius: "0 0 0.5vw 0",
                    }}
                  >
                    2,00,00,000
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Right callout */}
          <div className="flex flex-col" style={{ flex: 1, gap: "2vh" }}>
            <div
              style={{
                flex: 1,
                background: "#1C4F6E",
                borderRadius: "0.8vw",
                padding: "1.5vh 1.8vw",
                overflow: "hidden",
                minHeight: 0,
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "0.8vh",
                }}
              >
                Revenue Drivers
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.6vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.75)",
                  lineHeight: 1.25,
                  marginBottom: "0.8vh",
                }}
              >
                Y1 — 5–7 Detonex institutional licences + implementation services
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.6vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.75)",
                  lineHeight: 1.25,
                  marginBottom: "0.8vh",
                }}
              >
                Y2 — DGQA Platform pilot (1 directorate) + 10 Detonex licences
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.6vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.75)",
                  lineHeight: 1.25,
                }}
              >
                Y3 — 2 DGQA directorates + 22 Detonex seats + CBRN beta
              </div>
            </div>

            <div
              style={{
                background: "rgba(212,137,10,0.08)",
                borderRadius: "0.7vw",
                padding: "2vh 2.5vw",
                border: "0.15vw solid rgba(212,137,10,0.2)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  marginBottom: "0.5vh",
                }}
              >
                Margin Expansion
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.6vw",
                  fontWeight: 400,
                  color: "#1A2B3C",
                  lineHeight: 1.25,
                }}
              >
                Net margin expands from 7% (Y1) to 10% (Y2) to 15% (Y3) as fixed costs amortise across a growing licence base
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
