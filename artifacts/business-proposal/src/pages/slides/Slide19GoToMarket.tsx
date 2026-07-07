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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "6vh", paddingBottom: "5vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "3.5vh" }}>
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

        <div className="flex flex-1" style={{ gap: "2.5vw" }}>
          {/* Route 1 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2vw",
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
                fontSize: "3.4vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "2vh",
              }}
            >
              Direct Institutional Sales
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.8vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.45,
              }}
            >
              Direct engagement with DRDO programme labs, HAL divisions, and OFB. Pilot agreements leading to multi-year programme licences.
            </div>
            <div
              style={{
                marginTop: "auto",
                paddingTop: "2vh",
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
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
              padding: "3vh 2.5vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2vw",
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
                fontSize: "3.4vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.1,
                marginBottom: "2vh",
              }}
            >
              GeM Procurement
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.8vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.45,
              }}
            >
              Listed on Government e-Marketplace under GFR Rule 149. Enables procurement officers to buy directly without tender. Fastest path to initial government revenue.
            </div>
            <div
              style={{
                marginTop: "auto",
                paddingTop: "2vh",
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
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
              padding: "3vh 2.5vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2vw",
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
                fontSize: "3.4vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "2vh",
              }}
            >
              Strategic Partnerships
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.8vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.82)",
                lineHeight: 1.45,
              }}
            >
              Co-development agreements with DRDO and DGQA under Make I / II. Collaboration with academic institutions for research licencing and platform validation.
            </div>
            <div
              style={{
                marginTop: "auto",
                paddingTop: "2vh",
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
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
