export default function SlideK_FundingAsk() {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#1C4F6E" }}
    >
      <div
        className="absolute top-0 left-0 right-0"
        style={{ height: "0.5vh", background: "#D4890A" }}
      />
      {/* Left primary bar */}
      <div
        className="absolute top-0 left-0 bottom-0"
        style={{ width: "0.6vw", background: "rgba(212,137,10,0.5)" }}
      />

      {/* Background geometric circles */}
      <div
        className="absolute"
        style={{
          right: "-10vw",
          top: "-5vh",
          width: "55vw",
          height: "55vw",
          borderRadius: "50%",
          border: "0.25vw solid rgba(255,255,255,0.06)",
        }}
      />
      <div
        className="absolute"
        style={{
          right: "5vw",
          bottom: "-10vh",
          width: "35vw",
          height: "35vw",
          borderRadius: "50%",
          border: "0.15vw solid rgba(212,137,10,0.12)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4vh" }}
      >
        {/* Header */}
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
            Investment Opportunity
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "4.6vw",
              fontWeight: 800,
              color: "#FFFFFF",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Seeking strategic investment
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.5vh" }}
          />
        </div>

        {/* Raise amount — To be disclosed */}
        <div
          className="flex items-center"
          style={{
            marginBottom: "3vh",
            gap: "2.5vw",
          }}
        >
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 600,
              color: "rgba(255,255,255,0.5)",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              flexShrink: 0,
            }}
          >
            Raise
          </div>
          <div
            style={{
              height: "0.15vw",
              width: "2vw",
              background: "rgba(212,137,10,0.4)",
              flexShrink: 0,
            }}
          />
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "5vw",
              fontWeight: 800,
              color: "#D4890A",
              lineHeight: 1,
            }}
          >
            To be disclosed
          </div>
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "3vw",
              color: "rgba(255,255,255,0.45)",
              lineHeight: 1.3,
            }}
          >
            Discussed with qualified investors in confidence
          </div>
        </div>

        {/* Three stat boxes */}
        <div className="flex" style={{ gap: "3vw", marginBottom: "4vh" }}>
          {/* Box 1 */}
          <div
            style={{
              flex: 1,
              background: "rgba(255,255,255,0.07)",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
              border: "0.15vw solid rgba(255,255,255,0.12)",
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
                marginBottom: "1vh",
              }}
            >
              Round
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "5vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1,
                marginBottom: "0.8vh",
              }}
            >
              Seed
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.6)",
                lineHeight: 1.35,
              }}
            >
              Pre-Series A · equity or SAFE instrument
            </div>
          </div>

          {/* Box 2 */}
          <div
            style={{
              flex: 1,
              background: "rgba(212,137,10,0.15)",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
              border: "0.15vw solid rgba(212,137,10,0.3)",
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
                marginBottom: "1vh",
              }}
            >
              Runway
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "5vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1,
                marginBottom: "0.8vh",
              }}
            >
              18 months
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.6)",
                lineHeight: 1.35,
              }}
            >
              Through to Series A metrics and DGQA pilot close
            </div>
          </div>

          {/* Box 3 */}
          <div
            style={{
              flex: 1,
              background: "rgba(255,255,255,0.07)",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
              border: "0.15vw solid rgba(255,255,255,0.12)",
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
                marginBottom: "1vh",
              }}
            >
              Primary Use
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "5vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1,
                marginBottom: "0.8vh",
              }}
            >
              Product · Sales · Team
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.6)",
                lineHeight: 1.35,
              }}
            >
              DGQA build-out, BD team hire, regulatory certifications
            </div>
          </div>
        </div>

        {/* Note */}
        <div
          style={{
            background: "rgba(255,255,255,0.06)",
            borderRadius: "0.7vw",
            padding: "2vh 2.5vw",
            border: "0.1vw solid rgba(255,255,255,0.1)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "3vw",
              fontWeight: 400,
              color: "rgba(255,255,255,0.65)",
              lineHeight: 1.4,
            }}
          >
            Specific round size and valuation to be discussed with qualified investors. iDEX DISC grant eligibility being pursued concurrently as a non-dilutive complement. Valyris is DSIR SIRO registration eligible.
          </div>
        </div>
      </div>
    </div>
  );
}
