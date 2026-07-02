export default function Slide02MarketLandscape() {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#F8F7F4" }}
    >
      {/* Gold top bar */}
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />

      {/* Left navy sidebar accent */}
      <div className="absolute top-0 left-0 bottom-0" style={{ width: "0.4vw", background: "#1A2332" }} />

      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "6vw", paddingTop: "5.5vh", paddingBottom: "5vh" }}>
        {/* Section label */}
        <div
          style={{
            fontFamily: "var(--font-body-family)",
            fontSize: "2vw",
            fontWeight: 700,
            color: "#C8A84B",
            letterSpacing: "0.15em",
            textTransform: "uppercase",
            marginBottom: "1.2vh",
          }}
        >
          Section 1 — Executive Frame
        </div>

        {/* Title */}
        <div
          style={{
            fontFamily: "var(--font-display-family)",
            fontSize: "5.2vw",
            fontWeight: 800,
            color: "#1A2332",
            lineHeight: 1,
            letterSpacing: "-0.01em",
            marginBottom: "4.5vh",
          }}
        >
          Global Market Landscape
        </div>

        {/* 4 stat cards */}
        <div className="flex" style={{ gap: "2vw", marginBottom: "4vh" }}>
          {/* Card 1 */}
          <div
            className="flex-1 flex flex-col"
            style={{
              background: "#1A2332",
              borderRadius: "0.4vw",
              padding: "3vh 2vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "6.5vw",
                fontWeight: 800,
                color: "#C8A84B",
                lineHeight: 1,
                marginBottom: "0.8vh",
              }}
            >
              $320M
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.4vw",
                fontWeight: 600,
                color: "#F8F7F4",
                lineHeight: 1.3,
              }}
            >
              Global energetics simulation software market
            </div>
          </div>

          {/* Card 2 */}
          <div
            className="flex-1 flex flex-col"
            style={{
              background: "#EDEAE3",
              borderRadius: "0.4vw",
              padding: "3vh 2vw",
              borderLeft: "0.4vw solid #C8A84B",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "6.5vw",
                fontWeight: 800,
                color: "#1A2332",
                lineHeight: 1,
                marginBottom: "0.8vh",
              }}
            >
              8–12%
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.4vw",
                fontWeight: 600,
                color: "#4A5568",
                lineHeight: 1.3,
              }}
            >
              CAGR through 2030 driven by defence modernisation
            </div>
          </div>

          {/* Card 3 */}
          <div
            className="flex-1 flex flex-col"
            style={{
              background: "#EDEAE3",
              borderRadius: "0.4vw",
              padding: "3vh 2vw",
              borderLeft: "0.4vw solid #C8A84B",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "6.5vw",
                fontWeight: 800,
                color: "#1A2332",
                lineHeight: 1,
                marginBottom: "0.8vh",
              }}
            >
              &#8377;6.21L Cr
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.4vw",
                fontWeight: 600,
                color: "#4A5568",
                lineHeight: 1.3,
              }}
            >
              India defence budget FY 2024–25
            </div>
          </div>

          {/* Card 4 */}
          <div
            className="flex-1 flex flex-col"
            style={{
              background: "#1A2332",
              borderRadius: "0.4vw",
              padding: "3vh 2vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "6.5vw",
                fontWeight: 800,
                color: "#C8A84B",
                lineHeight: 1,
                marginBottom: "0.8vh",
              }}
            >
              100%
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.4vw",
                fontWeight: 600,
                color: "#F8F7F4",
                lineHeight: 1.3,
              }}
            >
              Of India's energetics simulation tools currently imported
            </div>
          </div>
        </div>

        {/* Bottom insight */}
        <div
          style={{
            borderLeft: "0.3vw solid #C8A84B",
            paddingLeft: "2vw",
          }}
        >
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "3vw",
              fontWeight: 600,
              color: "#1A2332",
              lineHeight: 1.4,
              textWrap: "pretty",
            }}
          >
            India has zero domestically developed, export-compliant energetics modelling platforms — every active tool originates in the US, EU, or is freely available hobbyist software with no defence applicability.
          </div>
        </div>
      </div>
    </div>
  );
}
