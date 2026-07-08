export default function Slide12Team() {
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
          right: "-5vw",
          top: "5vh",
          width: "30vw",
          height: "30vw",
          borderRadius: "50%",
          border: "0.15vw solid rgba(28,79,110,0.07)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "3.5vh", paddingBottom: "2.5vh" }}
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
              marginBottom: "0.8vh",
            }}
          >
            Leadership Team
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "4vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Deep domain expertise at the core
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        {/* Four placeholder profile cards */}
        <div className="flex flex-1" style={{ gap: "1.5vw", minHeight: 0 }}>
          {/* Card 1 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              border: "0.15vw solid #E8EEF4",
              borderRadius: "0.8vw",
              padding: "1.3vh 1.6vw",
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: "3.4vw",
                height: "3.4vw",
                borderRadius: "50%",
                background: "rgba(28,79,110,0.1)",
                border: "0.2vw solid rgba(28,79,110,0.2)",
                marginBottom: "0.6vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  opacity: 0.4,
                }}
              >
                ?
              </div>
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.3vw",
                fontWeight: 800,
                color: "#1C4F6E",
                marginBottom: "0.2vh",
              }}
            >
              Name TBD
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.9vw",
                fontWeight: 600,
                color: "#D4890A",
                marginBottom: "0.5vh",
              }}
            >
              Chief Executive Officer
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.7vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.25,
              }}
            >
              Defence programme management, strategic partnerships, Indian defence ecosystem
            </div>
          </div>

          {/* Card 2 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              border: "0.15vw solid #E8EEF4",
              borderRadius: "0.8vw",
              padding: "1.3vh 1.6vw",
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: "3.4vw",
                height: "3.4vw",
                borderRadius: "50%",
                background: "rgba(212,137,10,0.1)",
                border: "0.2vw solid rgba(212,137,10,0.2)",
                marginBottom: "0.6vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#D4890A",
                  opacity: 0.4,
                }}
              >
                ?
              </div>
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.3vw",
                fontWeight: 800,
                color: "#1C4F6E",
                marginBottom: "0.2vh",
              }}
            >
              Name TBD
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.9vw",
                fontWeight: 600,
                color: "#D4890A",
                marginBottom: "0.5vh",
              }}
            >
              Chief Technology Officer
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.7vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.25,
              }}
            >
              Computational physics, energetics modelling, software architecture, R&amp;D
            </div>
          </div>

          {/* Card 3 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              border: "0.15vw solid #E8EEF4",
              borderRadius: "0.8vw",
              padding: "1.3vh 1.6vw",
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: "3.4vw",
                height: "3.4vw",
                borderRadius: "50%",
                background: "rgba(28,79,110,0.1)",
                border: "0.2vw solid rgba(28,79,110,0.2)",
                marginBottom: "0.6vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  opacity: 0.4,
                }}
              >
                ?
              </div>
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.3vw",
                fontWeight: 800,
                color: "#1C4F6E",
                marginBottom: "0.2vh",
              }}
            >
              Name TBD
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.9vw",
                fontWeight: 600,
                color: "#D4890A",
                marginBottom: "0.5vh",
              }}
            >
              Chief Business Officer
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.7vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.25,
              }}
            >
              Defence procurement, MoD relationships, GeM and DAP pathways
            </div>
          </div>

          {/* Card 4 */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.8vw",
              padding: "1.3vh 1.6vw",
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: "3.4vw",
                height: "3.4vw",
                borderRadius: "50%",
                background: "rgba(255,255,255,0.1)",
                border: "0.2vw solid rgba(255,255,255,0.2)",
                marginBottom: "0.6vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "rgba(255,255,255,0.4)",
                }}
              >
                ?
              </div>
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.3vw",
                fontWeight: 800,
                color: "#FFFFFF",
                marginBottom: "0.2vh",
              }}
            >
              Name TBD
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.9vw",
                fontWeight: 600,
                color: "#D4890A",
                marginBottom: "0.5vh",
              }}
            >
              Head of Science
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.7vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.65)",
                lineHeight: 1.25,
              }}
            >
              Ballistics and energetics science, DRDO research, experimental validation
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
