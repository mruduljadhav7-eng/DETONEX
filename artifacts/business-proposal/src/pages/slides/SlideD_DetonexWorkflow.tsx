export default function SlideD_DetonexWorkflow() {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#F4F7FA" }}
    >
      <div
        className="absolute top-0 left-0 right-0"
        style={{ height: "0.5vh", background: "#D4890A" }}
      />
      <div
        className="absolute top-0 left-0 bottom-0"
        style={{ width: "0.6vw", background: "#1C4F6E" }}
      />

      <div
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5vh", paddingBottom: "4vh" }}
      >
        <div style={{ marginBottom: "2.5vh" }}>
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 600,
              color: "#D4890A",
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              marginBottom: "0.6vh",
            }}
          >
            Detonex · Workflow
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "4.6vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            From compound to certified report
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        {/* 4-step flow */}
        <div className="flex" style={{ gap: "0", marginBottom: "2.5vh" }}>
          {/* Step 1 */}
          <div
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.7vw 0 0 0.7vw",
              padding: "2.5vh 2vw",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "5vw",
                fontWeight: 800,
                color: "rgba(255,255,255,0.15)",
                lineHeight: 1,
                marginBottom: "0.5vh",
              }}
            >
              01
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: "0.8vh",
              }}
            >
              Define Compound
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.35,
              }}
            >
              Select ingredients from 300+ compound library, set proportions and density
            </div>
          </div>

          {/* Arrow */}
          <div
            className="flex items-center justify-center"
            style={{ width: "2.5vw", background: "rgba(28,79,110,0.08)", flexShrink: 0 }}
          >
            <div
              style={{
                width: 0,
                height: 0,
                borderTop: "1.2vh solid transparent",
                borderBottom: "1.2vh solid transparent",
                borderLeft: "1.2vw solid #1C4F6E",
              }}
            />
          </div>

          {/* Step 2 */}
          <div
            style={{
              flex: 1,
              background: "rgba(28,79,110,0.08)",
              padding: "2.5vh 2vw",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "5vw",
                fontWeight: 800,
                color: "rgba(28,79,110,0.12)",
                lineHeight: 1,
                marginBottom: "0.5vh",
              }}
            >
              02
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: "0.8vh",
              }}
            >
              Run Simulation
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.35,
              }}
            >
              BKW EOS solver computes detonation parameters across all climate zones in seconds
            </div>
          </div>

          {/* Arrow */}
          <div
            className="flex items-center justify-center"
            style={{ width: "2.5vw", background: "rgba(28,79,110,0.08)", flexShrink: 0 }}
          >
            <div
              style={{
                width: 0,
                height: 0,
                borderTop: "1.2vh solid transparent",
                borderBottom: "1.2vh solid transparent",
                borderLeft: "1.2vw solid rgba(28,79,110,0.35)",
              }}
            />
          </div>

          {/* Step 3 */}
          <div
            style={{
              flex: 1,
              background: "rgba(212,137,10,0.07)",
              padding: "2.5vh 2vw",
              border: "0.15vw solid rgba(212,137,10,0.2)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "5vw",
                fontWeight: 800,
                color: "rgba(212,137,10,0.15)",
                lineHeight: 1,
                marginBottom: "0.5vh",
              }}
            >
              03
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: "0.8vh",
              }}
            >
              Validate Results
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.35,
              }}
            >
              Cross-check against STANAG 4489, NASA CEA and LLNL reference datasets automatically
            </div>
          </div>

          {/* Arrow */}
          <div
            className="flex items-center justify-center"
            style={{ width: "2.5vw", background: "rgba(212,137,10,0.07)", flexShrink: 0 }}
          >
            <div
              style={{
                width: 0,
                height: 0,
                borderTop: "1.2vh solid transparent",
                borderBottom: "1.2vh solid transparent",
                borderLeft: "1.2vw solid rgba(212,137,10,0.4)",
              }}
            />
          </div>

          {/* Step 4 */}
          <div
            style={{
              flex: 1,
              background: "#D4890A",
              borderRadius: "0 0.7vw 0.7vw 0",
              padding: "2.5vh 2vw",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "5vw",
                fontWeight: 800,
                color: "rgba(255,255,255,0.2)",
                lineHeight: 1,
                marginBottom: "0.5vh",
              }}
            >
              04
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#FFFFFF",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: "0.8vh",
              }}
            >
              Generate Report
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.85)",
                lineHeight: 1.35,
              }}
            >
              Signed PDF/XML report with full parameter set, ready for institutional submission
            </div>
          </div>
        </div>

        {/* Use case callouts */}
        <div className="flex" style={{ gap: "2.5vw" }}>
          <div
            style={{
              flex: 1,
              background: "#FFFFFF",
              borderRadius: "0.7vw",
              padding: "2vh 2.5vw",
              borderLeft: "0.4vw solid #1C4F6E",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#1C4F6E",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                marginBottom: "0.5vh",
              }}
            >
              Use Case · DRDO HEMRL
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.35,
              }}
            >
              Propellant optimisation for gun propellants — 70% reduction in lab iteration cycles with validated simulation matching live firing data
            </div>
          </div>
          <div
            style={{
              flex: 1,
              background: "#FFFFFF",
              borderRadius: "0.7vw",
              padding: "2vh 2.5vw",
              borderLeft: "0.4vw solid #D4890A",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#D4890A",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                marginBottom: "0.5vh",
              }}
            >
              Use Case · ARDE
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.35,
              }}
            >
              Warhead characterisation for shaped-charge design — CJ parameters validated against STANAG 4489 with full audit trail
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
