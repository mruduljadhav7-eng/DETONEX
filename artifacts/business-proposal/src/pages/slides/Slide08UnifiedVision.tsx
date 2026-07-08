export default function Slide08UnifiedVision() {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#1C4F6E" }}
    >
      {/* Top amber rule */}
      <div
        className="absolute top-0 left-0 right-0"
        style={{ height: "0.5vh", background: "#D4890A" }}
      />

      {/* Background circles */}
      <div
        className="absolute"
        style={{
          left: "-8vw",
          top: "-10vh",
          width: "50vw",
          height: "50vw",
          borderRadius: "50%",
          border: "0.3vw solid rgba(255,255,255,0.05)",
        }}
      />
      <div
        className="absolute"
        style={{
          right: "-10vw",
          bottom: "-12vh",
          width: "45vw",
          height: "45vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(212,137,10,0.15)",
        }}
      />

      <div
        className="relative h-full flex flex-col items-center justify-center"
        style={{ paddingLeft: "8vw", paddingRight: "8vw", paddingTop: "5vh", paddingBottom: "4vh", textAlign: "center" }}
      >
        <div
          style={{
            fontFamily: "var(--font-body-family)",
            fontSize: "2.2vw",
            fontWeight: 600,
            color: "#D4890A",
            letterSpacing: "0.2em",
            textTransform: "uppercase",
            marginBottom: "2vh",
          }}
        >
          The Valyris Intelligence Ecosystem
        </div>

        <div
          style={{
            fontFamily: "var(--font-display-family)",
            fontSize: "6vw",
            fontWeight: 800,
            color: "#FFFFFF",
            lineHeight: 1.05,
            letterSpacing: "-0.02em",
            marginBottom: "1.5vh",
            textWrap: "balance",
          }}
        >
          One sovereign platform.
          <div style={{ color: "#D4890A" }}>End-to-end.</div>
        </div>

        <div
          style={{ width: "8vw", height: "0.4vh", background: "#D4890A", marginBottom: "4vh" }}
        />

        {/* Three pillars */}
        <div className="flex" style={{ gap: "3vw", width: "100%" }}>
          <div
            className="flex flex-col items-center"
            style={{
              flex: 1,
              background: "rgba(255,255,255,0.08)",
              border: "0.12vw solid rgba(255,255,255,0.12)",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
            }}
          >
            <div
              style={{
                width: "5vw",
                height: "0.4vh",
                background: "#D4890A",
                marginBottom: "2vh",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.2vw",
                fontWeight: 800,
                color: "#FFFFFF",
                marginBottom: "1.2vh",
                textAlign: "center",
              }}
            >
              Design &amp; Simulate
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.65)",
                lineHeight: 1.4,
                textAlign: "center",
                textWrap: "balance",
              }}
            >
              Detonex handles formulation, ballistics, and AI-assisted compound design
            </div>
          </div>

          <div
            className="flex flex-col items-center"
            style={{
              flex: 1,
              background: "rgba(212,137,10,0.15)",
              border: "0.12vw solid rgba(212,137,10,0.3)",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
            }}
          >
            <div
              style={{
                width: "5vw",
                height: "0.4vh",
                background: "#D4890A",
                marginBottom: "2vh",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.2vw",
                fontWeight: 800,
                color: "#FFFFFF",
                marginBottom: "1.2vh",
                textAlign: "center",
              }}
            >
              Test &amp; Qualify
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.65)",
                lineHeight: 1.4,
                textAlign: "center",
                textWrap: "balance",
              }}
            >
              DGQA Platform orchestrates trials, proof-range firings, and qualification documentation
            </div>
          </div>

          <div
            className="flex flex-col items-center"
            style={{
              flex: 1,
              background: "rgba(255,255,255,0.08)",
              border: "0.12vw solid rgba(255,255,255,0.12)",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
            }}
          >
            <div
              style={{
                width: "5vw",
                height: "0.4vh",
                background: "#D4890A",
                marginBottom: "2vh",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.2vw",
                fontWeight: 800,
                color: "#FFFFFF",
                marginBottom: "1.2vh",
                textAlign: "center",
              }}
            >
              Detect &amp; Model
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.65)",
                lineHeight: 1.4,
                textAlign: "center",
                textWrap: "balance",
              }}
            >
              CBRN Platform addresses threat characterisation, dispersion, and response planning
            </div>
          </div>
        </div>

        <div
          style={{
            fontFamily: "var(--font-body-family)",
            fontSize: "3vw",
            fontWeight: 400,
            color: "rgba(255,255,255,0.6)",
            marginTop: "3vh",
            letterSpacing: "0.02em",
          }}
        >
          Plus Valyris Research — retrosynthesis &amp; virtual lab platforms for academic and R&amp;D institutions
        </div>

        <div
          style={{
            fontFamily: "var(--font-body-family)",
            fontSize: "3vw",
            fontWeight: 400,
            color: "rgba(255,255,255,0.45)",
            marginTop: "1.5vh",
            letterSpacing: "0.06em",
          }}
        >
          All platforms: air-gap capable · sovereign IP · no ITAR/EAR exposure · GeM procurement eligible
        </div>
      </div>
    </div>
  );
}
