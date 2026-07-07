export default function Slide09Customers() {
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
          top: "8vh",
          width: "38vw",
          height: "38vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(28,79,110,0.07)",
        }}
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
            Customers &amp; Target Segments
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
            India's defence R&amp;D and production ecosystem
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "2.5vw" }}>
          {/* Segment 1: DRDO */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.7vw",
              padding: "2.5vh 2.2vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: "1.2vh",
              }}
            >
              Primary · Research
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.5vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.05,
                marginBottom: "1.5vh",
              }}
            >
              DRDO
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.4,
              }}
            >
              HEMRL — High-energy materials
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.4,
              }}
            >
              ARDE — Armament systems
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.4,
              }}
            >
              DRDL — Missile propulsion
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.4,
              }}
            >
              DRDE — CBRN &amp; materials
            </div>
          </div>

          {/* Segment 2: Public Industry */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              border: "0.15vw solid #E8EEF4",
              borderRadius: "0.7vw",
              padding: "2.5vh 2.2vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2vw",
                fontWeight: 600,
                color: "#6B7F8E",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: "1.2vh",
              }}
            >
              Sector 2 · DPSUs
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.5vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.05,
                marginBottom: "1.5vh",
              }}
            >
              Public Industry
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.4,
              }}
            >
              OFB / Munitions India Ltd
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.4,
              }}
            >
              HAL — Propulsion divisions
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.4,
              }}
            >
              ISRO — Propellant labs
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.4,
              }}
            >
              BDL — Missile warheads
            </div>
          </div>

          {/* Segment 3: DGQA */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#D4890A",
              borderRadius: "0.7vw",
              padding: "2.5vh 2.2vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.75)",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: "1.2vh",
              }}
            >
              Sector 3 · Assurance
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.5vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.05,
                marginBottom: "1.5vh",
              }}
            >
              DGQA
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.82)",
                lineHeight: 1.4,
              }}
            >
              CQAs &amp; SQAEs
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.82)",
                lineHeight: 1.4,
              }}
            >
              Proof ranges &amp; ballistics labs
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.82)",
                lineHeight: 1.4,
              }}
            >
              DTEP — Defence Testing &amp; Eval.
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.82)",
                lineHeight: 1.4,
              }}
            >
              Vendor registration cells
            </div>
          </div>

          {/* Segment 4: Private */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              border: "0.15vw solid #E8EEF4",
              borderLeft: "0.4vw solid #1C4F6E",
              borderRadius: "0.7vw",
              padding: "2.5vh 2.2vw",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2vw",
                fontWeight: 600,
                color: "#6B7F8E",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: "1.2vh",
              }}
            >
              Sector 4 · Private
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.5vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.05,
                marginBottom: "1.5vh",
              }}
            >
              Private Sector
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.4,
              }}
            >
              Solar Industries &amp; subsidiaries
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.4,
              }}
            >
              Premier Explosives Ltd
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.4,
              }}
            >
              Adani Defence — ammunition
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.7vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.4,
              }}
            >
              Academic research institutes
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
