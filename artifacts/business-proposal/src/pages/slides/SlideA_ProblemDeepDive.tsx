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

        <div className="flex flex-1" style={{ gap: "2.5vw" }}>
          {/* Card 1 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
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
                marginBottom: "1.8vh",
              }}
            >
              01 · Security Gap
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "4vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "2vh",
              }}
            >
              ITAR/EAR exposure on every run
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.72)",
                lineHeight: 1.45,
              }}
            >
              India's defence scientists rely on US-origin simulation tools. Each use risks export-control violation and institutional liability — with no compliant domestic substitute available.
            </div>
          </div>

          {/* Card 2 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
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
                marginBottom: "1.8vh",
              }}
            >
              02 · Data Sovereignty
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "4vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.1,
                marginBottom: "2vh",
              }}
            >
              Classified data on offshore servers
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.45,
              }}
            >
              Energetics formulations are classified by nature. Foreign cloud-based tools offer no data localisation guarantees — creating a permanent sovereignty and security risk for every lab.
            </div>
          </div>

          {/* Card 3 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "rgba(212,137,10,0.07)",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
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
                marginBottom: "1.8vh",
              }}
            >
              03 · Zero Alternatives
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "4vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.1,
                marginBottom: "2vh",
              }}
            >
              No domestic platform exists
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.45,
              }}
            >
              Not a single domestically developed energetics simulation platform is available in India. Scientists face full vendor lock-in, zero negotiating power, and no fallback option.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
