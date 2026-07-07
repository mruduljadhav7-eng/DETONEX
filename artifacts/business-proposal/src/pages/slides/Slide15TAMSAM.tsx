export default function Slide15TAMSAM() {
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
            Market Sizing · Indicative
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
            Addressable opportunity — TAM / SAM / SOM
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        {/* Three market rings — horizontal layout */}
        <div className="flex flex-1 items-center" style={{ gap: "3vw" }}>
          {/* TAM */}
          <div
            className="flex flex-col items-center"
            style={{
              flex: 1,
              background: "rgba(28,79,110,0.06)",
              border: "0.2vw solid rgba(28,79,110,0.15)",
              borderRadius: "0.8vw",
              padding: "4vh 2.5vw",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#1C4F6E",
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                marginBottom: "1.5vh",
              }}
            >
              TAM
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "7.5vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1,
                marginBottom: "1.5vh",
              }}
            >
              $320M
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.8vw",
                fontWeight: 600,
                color: "#1A2B3C",
                marginBottom: "1vh",
              }}
            >
              Total Addressable Market
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.4,
                textWrap: "balance",
              }}
            >
              Global energetics simulation and defence testing intelligence software
            </div>
          </div>

          {/* SAM */}
          <div
            className="flex flex-col items-center"
            style={{
              flex: 1,
              background: "rgba(212,137,10,0.07)",
              border: "0.2vw solid rgba(212,137,10,0.2)",
              borderRadius: "0.8vw",
              padding: "4vh 2.5vw",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                marginBottom: "1.5vh",
              }}
            >
              SAM
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "7.5vw",
                fontWeight: 800,
                color: "#D4890A",
                lineHeight: 1,
                marginBottom: "1.5vh",
              }}
            >
              ~$40M
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.8vw",
                fontWeight: 600,
                color: "#1A2B3C",
                marginBottom: "1vh",
              }}
            >
              Serviceable Addressable Market
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.4,
                textWrap: "balance",
              }}
            >
              Indian defence R&amp;D, DGQA, OFB, DPSUs and private sector — indicative [unverified]
            </div>
          </div>

          {/* SOM */}
          <div
            className="flex flex-col items-center"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              padding: "4vh 2.5vw",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                marginBottom: "1.5vh",
              }}
            >
              SOM
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "7.5vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1,
                marginBottom: "1.5vh",
              }}
            >
              ~$8M
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.8vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.9)",
                marginBottom: "1vh",
              }}
            >
              Serviceable Obtainable Market
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.6)",
                lineHeight: 1.4,
                textWrap: "balance",
              }}
            >
              3-year realistic capture across Detonex, DGQA Platform and early CBRN contracts — indicative [unverified]
            </div>
          </div>
        </div>

        <div
          style={{
            fontFamily: "var(--font-body-family)",
            fontSize: "2.4vw",
            fontWeight: 400,
            color: "rgba(107,127,142,0.7)",
            marginTop: "2vh",
            textAlign: "center",
            fontStyle: "italic",
          }}
        >
          All figures are indicative estimates for illustrative purposes only and are not audited projections.
        </div>
      </div>
    </div>
  );
}
