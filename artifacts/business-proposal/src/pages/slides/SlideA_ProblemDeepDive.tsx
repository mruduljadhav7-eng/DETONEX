export default function SlideA_ProblemDeepDive() {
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
            The Problem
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
            India's defence software gap
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "2.5vw", minHeight: 0 }}>
          {/* Card 1 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              minHeight: 0,
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              padding: "2.5vh 2.2vw",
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
                marginBottom: "1.4vh",
              }}
            >
              01 · Security Gap
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.1vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.15,
                marginBottom: "1.4vh",
              }}
            >
              ITAR/EAR export exposure
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.72)",
                lineHeight: 1.25,
              }}
            >
              US-origin tools risk export-control violations, with no compliant domestic substitute.
            </div>
          </div>

          {/* Card 2 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              minHeight: 0,
              background: "#FFFFFF",
              borderRadius: "0.8vw",
              padding: "2.5vh 2.2vw",
              border: "0.15vw solid rgba(28,79,110,0.12)",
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
                marginBottom: "1.4vh",
              }}
            >
              02 · Data Sovereignty
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.1vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.15,
                marginBottom: "1.4vh",
              }}
            >
              Classified data on offshore servers
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.25,
              }}
            >
              Foreign cloud tools offer no data localisation — a permanent sovereignty risk for every lab.
            </div>
          </div>

          {/* Card 3 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              minHeight: 0,
              background: "rgba(212,137,10,0.07)",
              borderRadius: "0.8vw",
              padding: "2.5vh 2.2vw",
              border: "0.15vw solid rgba(212,137,10,0.22)",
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
                marginBottom: "1.4vh",
              }}
            >
              03 · Zero Alternatives
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.1vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.15,
                marginBottom: "1.4vh",
              }}
            >
              No domestic platform exists
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.25,
              }}
            >
              Scientists face full vendor lock-in, zero negotiating power, and no fallback option.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
