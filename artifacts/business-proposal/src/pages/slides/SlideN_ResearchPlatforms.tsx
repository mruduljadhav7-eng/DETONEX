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
              marginTop: "1.4vh",
              lineHeight: 1.4,
              maxWidth: "70vw",
            }}
          >
            Alongside our defence programmes — still the majority of our roadmap — Valyris is building two research-focused platforms for India's academic and R&amp;D institutions.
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
              padding: "2.4vh 2.2vw",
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
                marginBottom: "1vh",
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
                marginBottom: "1.6vh",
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
                marginBottom: "1.6vh",
              }}
            >
              AI-assisted synthesis route planning for research chemists — proposes candidate reaction pathways from target molecules using a sovereign, air-gap capable reasoning engine.
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.6)",
                letterSpacing: "0.04em",
              }}
            >
              Target users: university chemistry departments, CSIR labs
            </div>
          </div>

          {/* Virtual Lab */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              borderRadius: "0.7vw",
              padding: "2.4vh 2.2vw",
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
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                marginBottom: "1vh",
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
                marginBottom: "1.6vh",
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
                marginBottom: "1.6vh",
              }}
            >
              Browser-based simulated laboratory for safe, repeatable experiment design and training — no physical reagents or equipment required.
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
                fontWeight: 600,
                color: "#6B7F8E",
                letterSpacing: "0.04em",
              }}
            >
              Target users: academic institutions, student training programmes
            </div>
          </div>
        </div>

        <div
          style={{
            fontFamily: "var(--font-body-family)",
            fontSize: "2.6vw",
            fontWeight: 600,
            color: "#6B7F8E",
            marginTop: "2vh",
            letterSpacing: "0.02em",
          }}
        >
          Same sovereign, air-gap capable approach as our defence platforms — applied to a new, growing customer base
        </div>
      </div>
    </div>
  );
}
