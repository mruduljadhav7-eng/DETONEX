export default function Slide02ExecutiveSummary() {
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

      {/* Background subtle circle */}
      <div
        className="absolute"
        style={{
          right: "-10vw",
          bottom: "-15vh",
          width: "40vw",
          height: "40vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(28,79,110,0.07)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4vh" }}
      >
        {/* Slide header */}
        <div style={{ marginBottom: "3vh" }}>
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
            Executive Summary
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "5vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
              textWrap: "balance",
            }}
          >
            A sovereign software platform for India's defence R&amp;D
          </div>
          <div
            style={{ width: "7vw", height: "0.3vh", background: "#D4890A", marginTop: "1.5vh" }}
          />
        </div>

        {/* Three stat cards */}
        <div className="flex" style={{ gap: "2vw", marginBottom: "3.5vh" }}>
          {/* Card 1 */}
          <div
            className="flex-1"
            style={{
              background: "#1C4F6E",
              borderRadius: "0.6vw",
              padding: "2.8vh 2vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "6.5vw",
                fontWeight: 800,
                color: "#D4890A",
                lineHeight: 1,
                marginBottom: "1vh",
              }}
            >
              ₹6.21L Cr
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.9)",
                lineHeight: 1.3,
                textWrap: "balance",
              }}
            >
              India defence budget FY 2024–25
            </div>
          </div>

          {/* Card 2 */}
          <div
            className="flex-1"
            style={{
              background: "#FFFFFF",
              border: "0.15vw solid #E8EEF4",
              borderRadius: "0.6vw",
              padding: "2.8vh 2vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "6.5vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1,
                marginBottom: "1vh",
              }}
            >
              100%
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 600,
                color: "#1A2B3C",
                lineHeight: 1.3,
                textWrap: "balance",
              }}
            >
              Import dependency for energetics simulation software
            </div>
          </div>

          {/* Card 3 */}
          <div
            className="flex-1"
            style={{
              background: "#D4890A",
              borderRadius: "0.6vw",
              padding: "2.8vh 2vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "6.5vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1,
                marginBottom: "1vh",
              }}
            >
              Zero
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.92)",
                lineHeight: 1.3,
                textWrap: "balance",
              }}
            >
              Domestic competitors in this category today
            </div>
          </div>
        </div>

        {/* Narrative */}
        <div
          style={{
            fontFamily: "var(--font-body-family)",
            fontSize: "3vw",
            fontWeight: 400,
            color: "#1A2B3C",
            lineHeight: 1.55,
            maxWidth: "78vw",
            textWrap: "pretty",
          }}
        >
          Valyris Systems builds sovereign intelligence software for India — from ballistics, energetics modelling and quality assurance for defence programmes, our primary focus, to retrosynthesis and virtual lab platforms that extend the same sovereign, air-gap capable approach to India's broader research community.
        </div>
      </div>
    </div>
  );
}
