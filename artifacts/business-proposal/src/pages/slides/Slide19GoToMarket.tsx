export default function Slide19GoToMarket() {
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
          bottom: "-8vh",
          width: "32vw",
          height: "32vw",
          borderRadius: "50%",
          border: "0.18vw solid rgba(212,137,10,0.1)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "3.5vh", paddingBottom: "2.5vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "1.4vh" }}>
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
            Go-to-Market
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
            Three routes to procurement
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "2.5vw", minHeight: 0 }}>
          {/* Route 1 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              padding: "1.6vh 1.8vw",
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
                marginBottom: "1.2vh",
              }}
            >
              Route 1
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.6vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "0.8vh",
              }}
            >
              Direct Institutional Sales
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.1vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.2,
              }}
            >
              Direct engagement with DRDO labs, HAL divisions and OFB — pilots leading to multi-year licences
            </div>
            <div
              style={{
                marginTop: "auto",
                paddingTop: "1vh",
                fontFamily: "var(--font-body-family)",
                fontSize: "2.1vw",
                fontWeight: 600,
                color: "#D4890A",
              }}
            >
              Target: FY 2026–27
            </div>
          </div>

          {/* Route 2 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              border: "0.15vw solid #E8EEF4",
              borderRadius: "0.8vw",
              padding: "1.6vh 1.8vw",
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
                marginBottom: "1.2vh",
              }}
            >
              Route 2
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.6vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.1,
                marginBottom: "0.8vh",
              }}
            >
              GeM Procurement
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.1vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.2,
              }}
            >
              Listed on GeM under GFR Rule 149 — direct buying without tender, fastest path to revenue
            </div>
            <div
              style={{
                marginTop: "auto",
                paddingTop: "1vh",
                fontFamily: "var(--font-body-family)",
                fontSize: "2.1vw",
                fontWeight: 600,
                color: "#1C4F6E",
              }}
            >
              Target: Q1 2027
            </div>
          </div>

          {/* Route 3 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#D4890A",
              borderRadius: "0.8vw",
              padding: "1.6vh 1.8vw",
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
                marginBottom: "1.2vh",
              }}
            >
              Route 3
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.6vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "0.8vh",
              }}
            >
              Strategic Partnerships
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.1vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.82)",
                lineHeight: 1.2,
              }}
            >
              Co-development with DRDO and DGQA under Make I/II, plus academic research licencing
            </div>
            <div
              style={{
                marginTop: "auto",
                paddingTop: "1vh",
                fontFamily: "var(--font-body-family)",
                fontSize: "2.1vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.85)",
              }}
            >
              Target: Ongoing
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
