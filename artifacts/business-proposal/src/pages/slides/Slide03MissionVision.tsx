export default function Slide03MissionVision() {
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

      {/* Background geometric accent */}
      <div
        className="absolute"
        style={{
          left: "48vw",
          top: 0,
          bottom: 0,
          width: "0.08vw",
          background: "rgba(28,79,110,0.12)",
        }}
      />
      <div
        className="absolute"
        style={{
          right: "-12vw",
          top: "10vh",
          width: "42vw",
          height: "42vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(212,137,10,0.08)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "7vh", paddingBottom: "5vh" }}
      >
        {/* Title row */}
        <div style={{ marginBottom: "5vh" }}>
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 600,
              color: "#D4890A",
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              marginBottom: "1vh",
            }}
          >
            Company
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "5.2vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Mission &amp; Vision
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.5vh" }}
          />
        </div>

        {/* Two-column layout */}
        <div className="flex flex-1" style={{ gap: "4vw" }}>
          {/* Mission */}
          <div
            className="flex-1 flex flex-col"
            style={{
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              padding: "3.5vh 3vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                marginBottom: "2vh",
              }}
            >
              Our Mission
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.8vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.15,
                letterSpacing: "-0.01em",
                marginBottom: "2.5vh",
                textWrap: "balance",
              }}
            >
              Give India's defence scientists tools that match their ambition.
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.8)",
                lineHeight: 1.5,
                textWrap: "pretty",
              }}
            >
              To design and deliver sovereign simulation and intelligence software that eliminates India's dependency on export-controlled foreign tools — enabling faster development cycles, stronger programme security, and full data sovereignty.
            </div>
          </div>

          {/* Vision */}
          <div
            className="flex-1 flex flex-col"
            style={{
              background: "#FFFFFF",
              border: "0.15vw solid #E8EEF4",
              borderRadius: "0.8vw",
              padding: "3.5vh 3vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                marginBottom: "2vh",
              }}
            >
              Our Vision
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.8vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.15,
                letterSpacing: "-0.01em",
                marginBottom: "2.5vh",
                textWrap: "balance",
              }}
            >
              The default platform for Indian defence programme intelligence.
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.5,
                textWrap: "pretty",
              }}
            >
              To build the integrated intelligence layer across energetics, ballistics, quality assurance and trials management — becoming the essential digital backbone of India's defence R&amp;D and production ecosystem within this decade.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
