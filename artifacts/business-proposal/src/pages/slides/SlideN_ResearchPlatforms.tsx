export default function SlideN_ResearchPlatforms() {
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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "4vh", paddingBottom: "3vh" }}
      >
        <div style={{ marginBottom: "1.5vh" }}>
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
            Valyris Research · Secondary Focus
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "4.4vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Extending sovereign tools to research labs
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "3vw",
              fontWeight: 400,
              color: "#6B7F8E",
              marginTop: "1vh",
              lineHeight: 1.3,
              maxWidth: "80vw",
            }}
          >
            Two platforms for India's academic &amp; R&amp;D institutions.
          </div>
        </div>

        <div className="flex flex-1" style={{ gap: "2.5vw", minHeight: 0 }}>
          {/* Retrosynthesis */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.7vw",
              padding: "1.8vh 2.2vw",
              minHeight: 0,
              overflow: "hidden",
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
                marginBottom: "0.6vh",
              }}
            >
              Platform
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.6vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "1vh",
              }}
            >
              Retrosynthesis
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.75)",
                lineHeight: 1.5,
                marginBottom: "1vh",
              }}
            >
              Sovereign, air-gap capable AI route planning.
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.6)",
                letterSpacing: "0.04em",
              }}
            >
              Users: universities, CSIR
            </div>
          </div>

          {/* Virtual Lab */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              borderRadius: "0.7vw",
              padding: "1.8vh 2.2vw",
              border: "0.15vw solid rgba(28,79,110,0.12)",
              minHeight: 0,
              overflow: "hidden",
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
                marginBottom: "0.6vh",
              }}
            >
              Platform
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.6vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.1,
                marginBottom: "1vh",
              }}
            >
              Virtual Lab
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.5,
                marginBottom: "1vh",
              }}
            >
              Browser-based, safe experiment simulation.
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 600,
                color: "#6B7F8E",
                letterSpacing: "0.04em",
              }}
            >
              Users: academia, students
            </div>
          </div>
        </div>

        <div
          style={{
            fontFamily: "var(--font-body-family)",
            fontSize: "3vw",
            fontWeight: 600,
            color: "#6B7F8E",
            marginTop: "1.2vh",
            letterSpacing: "0.02em",
          }}
        >
          Same sovereign approach as our defence platforms — for a new customer base.
        </div>
      </div>
    </div>
  );
}
