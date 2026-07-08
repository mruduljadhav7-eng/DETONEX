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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "3.5vh", paddingBottom: "2.5vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "1.4vh" }}>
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
              fontSize: "3.4vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Five platforms, defence-first
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "0.8vh" }}
          />
        </div>

        {/* Row 1 — Three defence product cards (majority focus) */}
        <div className="flex" style={{ gap: "2vw", flex: 1.3, minHeight: 0 }}>
          {/* Detonex */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              padding: "1.4vh 2vw",
              position: "relative",
              overflow: "hidden",
              minHeight: 0,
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
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: "0.4vh",
              }}
            >
              Live · Commercial
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.2vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.05,
                letterSpacing: "-0.01em",
                marginBottom: "0.6vh",
              }}
            >
              Detonex
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.75)",
                lineHeight: 1.2,
                textWrap: "pretty",
              }}
            >
              Ballistics, detonation chemistry &amp; AI design.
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
              padding: "1.4vh 2vw",
              position: "relative",
              overflow: "hidden",
              minHeight: 0,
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
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#6B7F8E",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: "0.4vh",
              }}
            >
              Pipeline · 2027
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.2vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.05,
                letterSpacing: "-0.01em",
                marginBottom: "0.6vh",
              }}
            >
              CBRN Platform
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.2,
                textWrap: "pretty",
              }}
            >
              Threat modelling for DRDE Gwalior teams.
            </div>
          </div>

          {/* DGQA Platform */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#D4890A",
              borderRadius: "0.8vw",
              padding: "1.4vh 2vw",
              position: "relative",
              overflow: "hidden",
              minHeight: 0,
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
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.8)",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: "0.4vh",
              }}
            >
              Pipeline · 2026–27
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.2vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.05,
                letterSpacing: "-0.01em",
                marginBottom: "0.6vh",
              }}
            >
              DGQA Platform
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.85)",
                lineHeight: 1.2,
                textWrap: "pretty",
              }}
            >
              Trials &amp; quality intelligence for DGQA.
            </div>
          </div>
        </div>

        {/* Row label — Research software (secondary focus) */}
        <div
          style={{
            fontFamily: "var(--font-body-family)",
            fontSize: "2.2vw",
            fontWeight: 600,
            color: "#6B7F8E",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            margin: "1vh 0 0.7vh 0",
          }}
        >
          Research Software · Secondary Focus
        </div>

        {/* Row 2 — Two research product cards */}
        <div className="flex" style={{ gap: "2vw", flex: 1, minHeight: 0 }}>
          {/* Retrosynthesis */}
          <div
            className="flex flex-col justify-center"
            style={{
              flex: 1,
              background: "#FFFFFF",
              border: "0.12vw dashed rgba(28,79,110,0.25)",
              borderRadius: "0.7vw",
              padding: "1vh 1.8vw",
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.6vw",
                fontWeight: 800,
                color: "#1C4F6E",
                marginBottom: "0.3vh",
              }}
            >
              Retrosynthesis
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.15,
              }}
            >
              AI-assisted route planning for research chemistry teams
            </div>
          </div>

          {/* Virtual Lab */}
          <div
            className="flex flex-col justify-center"
            style={{
              flex: 1,
              background: "#FFFFFF",
              border: "0.12vw dashed rgba(28,79,110,0.25)",
              borderRadius: "0.7vw",
              padding: "1vh 1.8vw",
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.6vw",
                fontWeight: 800,
                color: "#1C4F6E",
                marginBottom: "0.3vh",
              }}
            >
              Virtual Lab
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.15,
              }}
            >
              Browser-based simulated lab for academic &amp; research training
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
