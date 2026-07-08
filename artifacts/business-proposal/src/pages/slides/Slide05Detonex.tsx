export default function Slide05Detonex() {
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
        className="absolute"
        style={{
          right: "-8vw",
          top: "5vh",
          width: "38vw",
          height: "38vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(212,137,10,0.08)",
        }}
      />

      <div
        className="relative h-full flex"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4vh", gap: "4vw" }}
      >
        {/* Left column — hero */}
        <div
          className="flex flex-col justify-between"
          style={{
            width: "34vw",
            background: "#1C4F6E",
            borderRadius: "0.8vw",
            padding: "3.5vh 3vw",
            flexShrink: 0,
            overflow: "hidden",
          }}
        >
          <div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                marginBottom: "1.5vh",
              }}
            >
              Live · Commercial
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "7vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 0.95,
                letterSpacing: "-0.02em",
                marginBottom: "2vh",
              }}
            >
              Detonex
            </div>
            <div
              style={{
                width: "5vw",
                height: "0.35vh",
                background: "#D4890A",
                marginBottom: "2vh",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.75)",
                lineHeight: 1.5,
                textWrap: "pretty",
              }}
            >
              India's only sovereign, air-gap energetics simulation platform.
            </div>
          </div>
          <div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.5)",
                letterSpacing: "0.08em",
              }}
            >
              DRDO · OFB · HAL · ISRO
            </div>
          </div>
        </div>

        {/* Right column — capability grid */}
        <div className="flex flex-col flex-1" style={{ gap: "0.7vh", minHeight: 0 }}>
          <div style={{ marginBottom: "0.3vh" }}>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                marginBottom: "0.5vh",
              }}
            >
              Products &amp; Services
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.5vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.1,
              }}
            >
              Core capabilities
            </div>
          </div>

          {/* Capability rows */}
          <div
            style={{
              background: "#FFFFFF",
              border: "0.12vw solid #E8EEF4",
              borderRadius: "0.5vw",
              padding: "1.3vh 2vw",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 600,
                color: "#1C4F6E",
                lineHeight: 1.2,
                marginBottom: "0.3vh",
              }}
            >
              Energetics Simulation
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.2,
              }}
            >
              BKW EOS · CJ state · Isp
            </div>
          </div>

          <div
            style={{
              background: "#FFFFFF",
              border: "0.12vw solid #E8EEF4",
              borderRadius: "0.5vw",
              padding: "1.3vh 2vw",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 600,
                color: "#1C4F6E",
                lineHeight: 1.2,
                marginBottom: "0.3vh",
              }}
            >
              Ballistics &amp; Propulsion
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.2,
              }}
            >
              Interior/exterior · 7 platforms
            </div>
          </div>

          <div
            style={{
              background: "#FFFFFF",
              border: "0.12vw solid #E8EEF4",
              borderRadius: "0.5vw",
              padding: "1.3vh 2vw",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 600,
                color: "#1C4F6E",
                lineHeight: 1.2,
                marginBottom: "0.3vh",
              }}
            >
              AI Formulation Optimiser
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.2,
              }}
            >
              Bayesian search, 60–70% faster
            </div>
          </div>

          <div
            style={{
              background: "#FFFFFF",
              border: "0.12vw solid #E8EEF4",
              borderRadius: "0.5vw",
              padding: "1.3vh 2vw",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 600,
                color: "#1C4F6E",
                lineHeight: 1.2,
                marginBottom: "0.3vh",
              }}
            >
              Climate Profiling
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.2,
              }}
            >
              4 climate zones + altitude
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
