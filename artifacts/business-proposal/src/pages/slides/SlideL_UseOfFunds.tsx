export default function SlideL_UseOfFunds() {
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
        <div style={{ marginBottom: "1.4vh" }}>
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
            Use of Funds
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
            18-month operational allocation
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        {/* Bars */}
        <div className="flex flex-col flex-1" style={{ gap: "1.1vh", justifyContent: "center", minHeight: 0 }}>
          {/* Bar 1 — 40% */}
          <div>
            <div
              className="flex items-baseline justify-between"
              style={{ marginBottom: "0.4vh" }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                }}
              >
                Product Development &amp; R&amp;D
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  marginLeft: "2vw",
                  flexShrink: 0,
                }}
              >
                40%
              </div>
            </div>
            <div
              style={{
                height: "3vh",
                background: "rgba(28,79,110,0.1)",
                borderRadius: "0.4vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: "40%",
                  background: "#1C4F6E",
                  borderRadius: "0.4vw",
                  display: "flex",
                  alignItems: "center",
                  paddingLeft: "1vw",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    fontWeight: 600,
                    color: "rgba(255,255,255,0.85)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  DGQA build · CBRN R&amp;D
                </div>
              </div>
            </div>
          </div>

          {/* Bar 2 — 25% */}
          <div>
            <div
              className="flex items-baseline justify-between"
              style={{ marginBottom: "0.4vh" }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                }}
              >
                Business Development &amp; Sales
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  marginLeft: "2vw",
                  flexShrink: 0,
                }}
              >
                25%
              </div>
            </div>
            <div
              style={{
                height: "3vh",
                background: "rgba(212,137,10,0.1)",
                borderRadius: "0.4vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: "25%",
                  background: "#D4890A",
                  borderRadius: "0.4vw",
                  display: "flex",
                  alignItems: "center",
                  paddingLeft: "1vw",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    fontWeight: 600,
                    color: "rgba(255,255,255,0.9)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  Govt BD · pilot programmes
                </div>
              </div>
            </div>
          </div>

          {/* Bar 3 — 20% */}
          <div>
            <div
              className="flex items-baseline justify-between"
              style={{ marginBottom: "0.4vh" }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                }}
              >
                Team Expansion (Hire 8)
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  marginLeft: "2vw",
                  flexShrink: 0,
                }}
              >
                20%
              </div>
            </div>
            <div
              style={{
                height: "3vh",
                background: "rgba(28,79,110,0.1)",
                borderRadius: "0.4vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: "20%",
                  background: "rgba(28,79,110,0.6)",
                  borderRadius: "0.4vw",
                  display: "flex",
                  alignItems: "center",
                  paddingLeft: "1vw",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "1.3vw",
                    fontWeight: 600,
                    color: "rgba(255,255,255,0.85)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  Engineers · domain experts
                </div>
              </div>
            </div>
          </div>

          {/* Bar 4 — 10% */}
          <div>
            <div
              className="flex items-baseline justify-between"
              style={{ marginBottom: "0.4vh" }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                }}
              >
                Regulatory, IP &amp; Compliance
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  marginLeft: "2vw",
                  flexShrink: 0,
                }}
              >
                10%
              </div>
            </div>
            <div
              style={{
                height: "3vh",
                background: "rgba(212,137,10,0.1)",
                borderRadius: "0.4vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: "10%",
                  background: "rgba(212,137,10,0.55)",
                  borderRadius: "0.4vw",
                }}
              />
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.4vw",
                color: "#6B7F8E",
                marginTop: "0.2vh",
              }}
            >
              IP filings, DSIR SIRO, security certifications, GeM compliance
            </div>
          </div>

          {/* Bar 5 — 5% */}
          <div>
            <div
              className="flex items-baseline justify-between"
              style={{ marginBottom: "0.4vh" }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 600,
                  color: "#1C4F6E",
                }}
              >
                Working Capital Reserve
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  marginLeft: "2vw",
                  flexShrink: 0,
                }}
              >
                5%
              </div>
            </div>
            <div
              style={{
                height: "3vh",
                background: "rgba(28,79,110,0.07)",
                borderRadius: "0.4vw",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: "5%",
                  background: "rgba(28,79,110,0.35)",
                  borderRadius: "0.4vw",
                }}
              />
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: "1vh",
            fontFamily: "var(--font-body-family)",
            fontSize: "1.4vw",
            color: "#6B7F8E",
            lineHeight: 1.2,
          }}
        >
          Allocation based on 18-month operational plan to reach DGQA pilot close and Series A fundraise milestones.
        </div>
      </div>
    </div>
  );
}
