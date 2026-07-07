export default function Slide04ProductsOverview() {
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
          right: "-6vw",
          bottom: "-10vh",
          width: "36vw",
          height: "36vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(28,79,110,0.06)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "6vh", paddingBottom: "5vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "4vh" }}>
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
            Products &amp; Services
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
            Three integrated platforms
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        {/* Three product cards */}
        <div className="flex flex-1" style={{ gap: "2vw" }}>
          {/* Detonex */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: "0",
                right: "-2vw",
                width: "14vw",
                height: "14vw",
                borderRadius: "50%",
                background: "rgba(255,255,255,0.04)",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: "1vh",
              }}
            >
              Live · Commercial
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "4.2vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.05,
                letterSpacing: "-0.01em",
                marginBottom: "1.5vh",
              }}
            >
              Detonex
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.75)",
                marginBottom: "2vh",
              }}
            >
              Energetics Simulation Platform
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.8vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.45,
                textWrap: "pretty",
              }}
            >
              Full-spectrum ballistics, detonation thermochemistry, and AI-assisted formulation design for explosives and propellants.
            </div>
          </div>

          {/* CBRN Platform */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              border: "0.15vw solid #E8EEF4",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                bottom: "-2vh",
                right: "-2vw",
                width: "14vw",
                height: "14vw",
                borderRadius: "50%",
                background: "rgba(28,79,110,0.04)",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2vw",
                fontWeight: 600,
                color: "#6B7F8E",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: "1vh",
              }}
            >
              Pipeline · 2027
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "4.2vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.05,
                letterSpacing: "-0.01em",
                marginBottom: "1.5vh",
              }}
            >
              CBRN Platform
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
                fontWeight: 600,
                color: "#6B7F8E",
                marginBottom: "2vh",
              }}
            >
              Threat Modelling &amp; Response
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.8vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.45,
                textWrap: "pretty",
              }}
            >
              Chemical, Biological, Radiological, and Nuclear threat modelling platform for DRDE Gwalior and strategic response teams.
            </div>
          </div>

          {/* DGQA Platform */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#D4890A",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: "-1vh",
                left: "-2vw",
                width: "14vw",
                height: "14vw",
                borderRadius: "50%",
                background: "rgba(255,255,255,0.06)",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.8)",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: "1vh",
              }}
            >
              Pipeline · 2026–27
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "4.2vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.05,
                letterSpacing: "-0.01em",
                marginBottom: "1.5vh",
              }}
            >
              DGQA Platform
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.6vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.8)",
                marginBottom: "2vh",
              }}
            >
              Quality &amp; Trials Intelligence
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.8vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.82)",
                lineHeight: 1.45,
                textWrap: "pretty",
              }}
            >
              Five-module digital transformation of DGQA's trials orchestration, vendor quality management, and lifecycle intelligence.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
