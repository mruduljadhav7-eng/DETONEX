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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "1.5vh" }}>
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
              fontSize: "3.9vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Defence-led, with a growing research base
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "1.8vw", minHeight: 0 }}>
          {/* Segment 1: DRDO */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.7vw",
              padding: "1.5vh 1.8vw",
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: "0.3vh",
              }}
            >
              Primary
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.8vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.05,
                marginBottom: "0.5vh",
                overflowWrap: "anywhere",
              }}
            >
              DRDO
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
              }}
            >
              HEMRL
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
              }}
            >
              ARDE
            </div>
          </div>

          {/* Segment 2: DPSUs */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              border: "0.15vw solid #E8EEF4",
              borderRadius: "0.7vw",
              padding: "1.5vh 1.8vw",
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#6B7F8E",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: "0.3vh",
              }}
            >
              Sector 2
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.8vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.05,
                marginBottom: "0.5vh",
                overflowWrap: "anywhere",
              }}
            >
              DPSUs
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
              }}
            >
              MIL
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
              }}
            >
              HAL
            </div>
          </div>

          {/* Segment 3: DGQA */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#D4890A",
              borderRadius: "0.7vw",
              padding: "1.5vh 1.8vw",
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.75)",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: "0.3vh",
              }}
            >
              Sector 3
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.8vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.05,
                marginBottom: "0.5vh",
                overflowWrap: "anywhere",
              }}
            >
              DGQA
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.82)",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
              }}
            >
              CQAs
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.82)",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
              }}
            >
              Ranges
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
              padding: "1.5vh 1.8vw",
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#6B7F8E",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: "0.3vh",
              }}
            >
              Sector 4
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.8vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.05,
                marginBottom: "0.5vh",
                overflowWrap: "anywhere",
              }}
            >
              Private
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
              }}
            >
              Solar
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
              }}
            >
              Premier
            </div>
          </div>

          {/* Segment 5: Academic & Research */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              border: "0.15vw solid #E8EEF4",
              borderLeft: "0.4vw solid #D4890A",
              borderRadius: "0.7vw",
              padding: "1.5vh 1.8vw",
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: "0.3vh",
              }}
            >
              Sector 5
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.8vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.05,
                marginBottom: "0.5vh",
                overflowWrap: "anywhere",
              }}
            >
              Labs
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
              }}
            >
              IITs
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
              }}
            >
              CSIR
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
