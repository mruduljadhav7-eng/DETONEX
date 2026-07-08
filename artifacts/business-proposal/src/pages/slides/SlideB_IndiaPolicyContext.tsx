export default function SlideB_IndiaPolicyContext() {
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
        className="absolute"
        style={{
          right: "-6vw",
          top: "5vh",
          width: "35vw",
          height: "35vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(28,79,110,0.07)",
        }}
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
            Policy Context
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
            Why now — India's policy tailwinds
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "2.5vw", minHeight: 0 }}>
          {/* Left column */}
          <div className="flex flex-col" style={{ flex: 1, gap: "2vh", minHeight: 0 }}>
            {/* Card 1 */}
            <div
              className="flex flex-col"
              style={{
                flex: 1,
                minHeight: 0,
                background: "#1C4F6E",
                borderRadius: "0.8vw",
                padding: "2vh 2.2vw",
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
                Atmanirbhar Bharat
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1,
                  marginBottom: "0.6vh",
                }}
              >
                ₹6.21L Cr
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.68)",
                  lineHeight: 1.25,
                }}
              >
                Defence budget — 68% earmarked for domestic procurement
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
                padding: "2vh 2.2vw",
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
                  marginBottom: "0.6vh",
                }}
              >
                DAP 2020
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                  marginBottom: "0.6vh",
                }}
              >
                Buy Indian
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.25,
                }}
              >
                Preference for Indian-origin vendors, all software categories
              </div>
            </div>
          </div>

          {/* Right column */}
          <div className="flex flex-col" style={{ flex: 1, gap: "2vh", minHeight: 0 }}>
            {/* Card 3 */}
            <div
              className="flex flex-col"
              style={{
                flex: 1,
                minHeight: 0,
                background: "rgba(212,137,10,0.07)",
                borderRadius: "0.8vw",
                padding: "2vh 2.2vw",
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
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "0.6vh",
                }}
              >
                iDEX &amp; DISC
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                  marginBottom: "0.6vh",
                }}
              >
                ₹498 Cr
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "#1A2B3C",
                  lineHeight: 1.25,
                }}
              >
                Committed to deep-tech defence startups via iDEX
              </div>
            </div>

            {/* Card 4 */}
            <div
              className="flex flex-col"
              style={{
                flex: 1,
                minHeight: 0,
                background: "#FFFFFF",
                borderRadius: "0.8vw",
                padding: "2vh 2.2vw",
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
                  marginBottom: "0.6vh",
                }}
              >
                Make in India Defence
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1,
                  marginBottom: "0.6vh",
                }}
              >
                Open Access
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.25,
                }}
              >
                FDI reforms extend to all ordnance and defence software
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
