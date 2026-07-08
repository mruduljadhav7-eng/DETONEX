export default function SlideJ_CostStructure() {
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
            Cost Structure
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
            Operating costs &amp; burn profile
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "4vw", minHeight: 0 }}>
          {/* Left — cost breakdown bars */}
          <div
            className="flex flex-col"
            style={{
              flex: 1.3,
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              padding: "1.4vh 1.8vw",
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
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: "1.1vh",
              }}
            >
              Operating Cost Allocation
            </div>

            {/* Bar 1 */}
            <div style={{ marginBottom: "1vh" }}>
              <div
                className="flex justify-between"
                style={{ marginBottom: "0.6vh" }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#FFFFFF",
                  }}
                >
                  Team &amp; Salaries
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "3.2vw",
                    fontWeight: 800,
                    color: "#D4890A",
                  }}
                >
                  45%
                </div>
              </div>
              <div
                style={{
                  height: "0.9vh",
                  background: "rgba(255,255,255,0.12)",
                  borderRadius: "0.4vw",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: "45%",
                    background: "#D4890A",
                    borderRadius: "0.4vw",
                  }}
                />
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  color: "rgba(255,255,255,0.5)",
                  marginTop: "0.2vh",
                }}
              >
                Engineering, science and BD talent
              </div>
            </div>

            {/* Bar 2 */}
            <div style={{ marginBottom: "1vh" }}>
              <div
                className="flex justify-between"
                style={{ marginBottom: "0.6vh" }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#FFFFFF",
                  }}
                >
                  R&amp;D &amp; Infrastructure
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "3.2vw",
                    fontWeight: 800,
                    color: "#D4890A",
                  }}
                >
                  25%
                </div>
              </div>
              <div
                style={{
                  height: "0.9vh",
                  background: "rgba(255,255,255,0.12)",
                  borderRadius: "0.4vw",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: "25%",
                    background: "rgba(212,137,10,0.7)",
                    borderRadius: "0.4vw",
                  }}
                />
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  color: "rgba(255,255,255,0.5)",
                  marginTop: "0.2vh",
                }}
              >
                Cloud compute, compute servers, toolchain
              </div>
            </div>

            {/* Bar 3 */}
            <div style={{ marginBottom: "1vh" }}>
              <div
                className="flex justify-between"
                style={{ marginBottom: "0.6vh" }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#FFFFFF",
                  }}
                >
                  Sales &amp; Business Development
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "3.2vw",
                    fontWeight: 800,
                    color: "#D4890A",
                  }}
                >
                  20%
                </div>
              </div>
              <div
                style={{
                  height: "0.9vh",
                  background: "rgba(255,255,255,0.12)",
                  borderRadius: "0.4vw",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: "20%",
                    background: "rgba(212,137,10,0.5)",
                    borderRadius: "0.4vw",
                  }}
                />
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  color: "rgba(255,255,255,0.5)",
                  marginTop: "0.2vh",
                }}
              >
                Government BD, conferences, pilot support
              </div>
            </div>

            {/* Bar 4 */}
            <div>
              <div
                className="flex justify-between"
                style={{ marginBottom: "0.6vh" }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-body-family)",
                    fontSize: "3vw",
                    fontWeight: 600,
                    color: "#FFFFFF",
                  }}
                >
                  G&amp;A / Legal / Compliance
                </div>
                <div
                  style={{
                    fontFamily: "var(--font-display-family)",
                    fontSize: "3.2vw",
                    fontWeight: 800,
                    color: "#D4890A",
                  }}
                >
                  10%
                </div>
              </div>
              <div
                style={{
                  height: "0.9vh",
                  background: "rgba(255,255,255,0.12)",
                  borderRadius: "0.4vw",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: "10%",
                    background: "rgba(212,137,10,0.35)",
                    borderRadius: "0.4vw",
                  }}
                />
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  color: "rgba(255,255,255,0.5)",
                  marginTop: "0.2vh",
                }}
              >
                IP, certifications, DSIR registration, admin
              </div>
            </div>
          </div>

          {/* Right — burn phases */}
          <div className="flex flex-col" style={{ flex: 1, gap: "2vh" }}>
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                borderRadius: "0.7vw",
                padding: "1.8vh 2vw",
                border: "0.15vw solid rgba(28,79,110,0.1)",
                borderLeft: "0.5vw solid #1C4F6E",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  fontWeight: 600,
                  color: "#6B7F8E",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "0.3vh",
                }}
              >
                Months 1–6 · Seed Ops
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.1vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                  marginBottom: "0.4vh",
                }}
              >
                8-person team
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  color: "#6B7F8E",
                  lineHeight: 1.2,
                }}
              >
                Product hardening, first DRDO pilots, GeM listing, DSIR SIRO registration
              </div>
            </div>

            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                borderRadius: "0.7vw",
                padding: "1.8vh 2vw",
                border: "0.15vw solid rgba(28,79,110,0.1)",
                borderLeft: "0.5vw solid #D4890A",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  fontWeight: 600,
                  color: "#6B7F8E",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "0.3vh",
                }}
              >
                Months 7–18 · DGQA Build
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.1vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                  marginBottom: "0.4vh",
                }}
              >
                12-person team
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  color: "#6B7F8E",
                  lineHeight: 1.2,
                }}
              >
                DGQA Platform development, pilot contract close, iDEX DISC grant execution
              </div>
            </div>

            <div
              style={{
                flex: 1,
                background: "rgba(212,137,10,0.07)",
                borderRadius: "0.7vw",
                padding: "1.8vh 2vw",
                border: "0.15vw solid rgba(212,137,10,0.2)",
                borderLeft: "0.5vw solid #D4890A",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  fontWeight: 600,
                  color: "#6B7F8E",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "0.3vh",
                }}
              >
                Months 19–36 · Scale
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.1vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                  marginBottom: "0.4vh",
                }}
              >
                20-person team
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.5vw",
                  color: "#1A2B3C",
                  lineHeight: 1.2,
                }}
              >
                Multi-product deployment, CBRN beta, private sector expansion, Series A preparation
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
