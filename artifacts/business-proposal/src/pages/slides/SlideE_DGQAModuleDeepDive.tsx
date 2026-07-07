export default function SlideE_DGQAModuleDeepDive() {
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
            DGQA Platform · Module Detail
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
            Five integrated quality modules
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        {/* Top row — 3 cards */}
        <div className="flex" style={{ gap: "2vw", marginBottom: "2vh", flex: 1 }}>
          {/* Module A */}
          <div
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.7vw",
              padding: "2.2vh 2vw",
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
                marginBottom: "1vh",
              }}
            >
              Module A
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.2vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "1.2vh",
              }}
            >
              Trials &amp; QA Orchestrator
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.4,
              }}
            >
              Schedule, assign, track and close proof-trial events with digital sign-off and full audit trail
            </div>
          </div>

          {/* Module B */}
          <div
            style={{
              flex: 1,
              background: "#FFFFFF",
              borderRadius: "0.7vw",
              padding: "2.2vh 2vw",
              border: "0.15vw solid rgba(28,79,110,0.12)",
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
                marginBottom: "1vh",
              }}
            >
              Module B
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.2vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.1,
                marginBottom: "1.2vh",
              }}
            >
              Range &amp; Ballistics Workbench
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.4,
              }}
            >
              Import firing-table data, compute proof statistics and conformance against acceptance criteria
            </div>
          </div>

          {/* Module C */}
          <div
            style={{
              flex: 1,
              background: "rgba(212,137,10,0.07)",
              borderRadius: "0.7vw",
              padding: "2.2vh 2vw",
              border: "0.15vw solid rgba(212,137,10,0.2)",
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
                marginBottom: "1vh",
              }}
            >
              Module C
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.2vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.1,
                marginBottom: "1.2vh",
              }}
            >
              Vendor Quality Engine
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.4,
              }}
            >
              Vendor scorecards, NCR tracking, CAPA workflow and supplier grading across procurement categories
            </div>
          </div>
        </div>

        {/* Bottom row — 2 cards */}
        <div className="flex" style={{ gap: "2vw", flex: 1 }}>
          {/* Module D */}
          <div
            style={{
              flex: 1,
              background: "#FFFFFF",
              borderRadius: "0.7vw",
              padding: "2.2vh 2vw",
              border: "0.15vw solid rgba(28,79,110,0.12)",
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
                marginBottom: "1vh",
              }}
            >
              Module D
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.2vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.1,
                marginBottom: "1.2vh",
              }}
            >
              Lifecycle Quality Intelligence
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "#6B7F8E",
                lineHeight: 1.4,
              }}
            >
              Fleet-level ageing analytics and shelf-life forecasting for ammunition lots across storage conditions
            </div>
          </div>

          {/* Module E */}
          <div
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.7vw",
              padding: "2.2vh 2vw",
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
                marginBottom: "1vh",
              }}
            >
              Module E
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.2vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "1.2vh",
              }}
            >
              Defence Testing Portal Pro
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.4,
              }}
            >
              iDEX/DTEP-aligned vendor self-submission portal for test requests, certification status and MoD interface
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
