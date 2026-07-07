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
            Five capabilities that exist nowhere else
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        {/* 2x2 grid + 1 full-width */}
        <div className="flex flex-col flex-1" style={{ gap: "2vh" }}>
          <div className="flex" style={{ gap: "2.5vw", flex: 1 }}>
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
                  fontSize: "2.8vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.72)",
                  lineHeight: 1.4,
                  textWrap: "pretty",
                }}
              >
                Bayesian search against user-defined performance targets. 60–70% reduction in iteration cycles compared to manual formulation design.
              </div>
            </div>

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
                  fontSize: "2.8vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.4,
                  textWrap: "pretty",
                }}
              >
                Independently validated equation-of-state at ±2% against LLNL reference data. No foreign EOS dependency — entirely sovereign physics engine.
              </div>
            </div>
          </div>

          <div className="flex" style={{ gap: "2.5vw", flex: 1 }}>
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
                7-Platform Simultaneous Analysis
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 400,
                  color: "#6B7F8E",
                  lineHeight: 1.4,
                  textWrap: "pretty",
                }}
              >
                One formulation, seven weapons platforms evaluated in parallel. Cross-programme synergies surfaced automatically within a single audit-trailed session.
              </div>
            </div>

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
                Ageing &amp; Shelf-Life Modelling
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.82)",
                  lineHeight: 1.4,
                  textWrap: "pretty",
                }}
              >
                Thermal and chemical degradation modelled over configurable storage timelines — critical for stockpile management and shelf-life certification.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
