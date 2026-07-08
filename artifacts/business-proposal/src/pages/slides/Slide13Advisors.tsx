export default function Slide13Advisors() {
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
          bottom: "-10vh",
          width: "40vw",
          height: "40vw",
          borderRadius: "50%",
          border: "0.18vw solid rgba(28,79,110,0.06)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "3.5vh", paddingBottom: "2.5vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "1.2vh" }}>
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
            Advisory Board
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
            Domain expertise across the defence value chain
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        {/* Advisor rows */}
        <div className="flex flex-col flex-1" style={{ gap: "0.9vh", minHeight: 0 }}>
          <div className="flex" style={{ gap: "2.5vw" }}>
            {/* Advisor 1 */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #1C4F6E",
                borderRadius: "0.6vw",
                padding: "1vh 1.6vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  marginBottom: "0.3vh",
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
                  marginBottom: "0.3vh",
                }}
              >
                Former Sr. Scientist, DRDO
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.2,
                }}
              >
                Energetics chemistry · HE formulation · HEMRL leadership
              </div>
            </div>

            {/* Advisor 2 */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #1C4F6E",
                borderRadius: "0.6vw",
                padding: "1vh 1.6vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  marginBottom: "0.3vh",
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
                  marginBottom: "0.3vh",
                }}
              >
                Retd. Controller, DGQA
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.2,
                }}
              >
                Quality assurance · proof range operations · procurement
              </div>
            </div>
          </div>

          <div className="flex" style={{ gap: "2.5vw" }}>
            {/* Advisor 3 */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #D4890A",
                borderRadius: "0.6vw",
                padding: "1vh 1.6vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  marginBottom: "0.3vh",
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
                  marginBottom: "0.3vh",
                }}
              >
                Industry Partner, Private Sector Munitions
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.2,
                }}
              >
                Commercial manufacturing · private sector cycles
              </div>
            </div>

            {/* Advisor 4 */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderLeft: "0.4vw solid #D4890A",
                borderRadius: "0.6vw",
                padding: "1vh 1.6vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  marginBottom: "0.3vh",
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
                  marginBottom: "0.3vh",
                }}
              >
                AI &amp; Software Architecture Lead
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.7vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.2,
                }}
              >
                ML for physical sciences · secure system design
              </div>
            </div>
          </div>

          <div
            style={{
              background: "rgba(28,79,110,0.05)",
              border: "0.12vw solid rgba(28,79,110,0.1)",
              borderRadius: "0.5vw",
              padding: "0.7vh 2vw",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "1.7vw",
                fontWeight: 400,
                color: "#6B7F8E",
                fontStyle: "italic",
              }}
            >
              Advisor profiles are placeholders — to be confirmed in the final proposal.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
