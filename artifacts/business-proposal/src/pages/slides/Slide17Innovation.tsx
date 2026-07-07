export default function Slide17Innovation() {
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
          width: "38vw",
          height: "38vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(212,137,10,0.08)",
        }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "2.5vh" }}>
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
            Innovation Highlights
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
            Four capabilities that exist nowhere else in India
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        {/* 2x2 grid */}
        <div className="flex flex-col flex-1" style={{ gap: "2vh" }}>
          <div className="flex" style={{ gap: "2.5vw", flex: 1 }}>
            {/* Card 1 — AI Optimiser */}
            <div
              style={{
                flex: 1,
                background: "#1C4F6E",
                borderRadius: "0.7vw",
                padding: "2.8vh 2.5vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.2vw",
                  fontWeight: 800,
                  color: "#D4890A",
                  marginBottom: "1.2vh",
                }}
              >
                AI Formulation Optimiser
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.72)",
                  lineHeight: 1.4,
                  textWrap: "pretty",
                }}
              >
                Bayesian search against user-defined performance targets — 60–70% fewer iteration cycles than manual formulation design.
              </div>
            </div>

            {/* Card 2 — BKW EOS */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderRadius: "0.7vw",
                padding: "2.8vh 2.5vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  marginBottom: "1.2vh",
                }}
              >
                BKW EOS Solver
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.4,
                  textWrap: "pretty",
                }}
              >
                Independently validated equation-of-state at ±2% against LLNL reference data — entirely sovereign physics engine with zero foreign EOS dependency.
              </div>
            </div>
          </div>

          <div className="flex" style={{ gap: "2.5vw", flex: 1 }}>
            {/* Card 3 — Air-Gap Deployment */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                border: "0.12vw solid #E8EEF4",
                borderRadius: "0.7vw",
                padding: "2.8vh 2.5vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  marginBottom: "1.2vh",
                }}
              >
                Air-Gap Deployment
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.4,
                  textWrap: "pretty",
                }}
              >
                Full offline / classified-network operation — no internet dependency, no cloud telemetry, deployable inside any secure facility or SCIF-equivalent environment.
              </div>
            </div>

            {/* Card 4 — Sovereign IP */}
            <div
              style={{
                flex: 1,
                background: "#D4890A",
                borderRadius: "0.7vw",
                padding: "2.8vh 2.5vw",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.2vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  marginBottom: "1.2vh",
                }}
              >
                Sovereign IP
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "3vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.85)",
                  lineHeight: 1.4,
                  textWrap: "pretty",
                }}
              >
                Zero ITAR / EAR encumbrance — wholly Indian-owned IP, no foreign licence obligations, DAP-compliant, and fully transferable under Make in India frameworks.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
