export default function Slide16CompetitiveEdge() {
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
        className="relative h-full flex flex-col"
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "5.5vh", paddingBottom: "4vh" }}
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
              marginBottom: "0.6vh",
            }}
          >
            Competitive Edge
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "4.5vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Valyris versus the fragmented legacy stack
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        {/* Comparison table */}
        <div className="flex flex-col flex-1" style={{ gap: "0" }}>
          {/* Header row */}
          <div
            className="flex"
            style={{
              background: "#1C4F6E",
              borderRadius: "0.6vw 0.6vw 0 0",
              padding: "1.5vh 2vw",
            }}
          >
            <div style={{ flex: 2 }}>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.5vw",
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.6)",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                }}
              >
                Dimension
              </div>
            </div>
            <div style={{ flex: 2 }}>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "2.8vw",
                  fontWeight: 800,
                  color: "#D4890A",
                  letterSpacing: "0.06em",
                }}
              >
                Valyris Platforms
              </div>
            </div>
            <div style={{ flex: 2 }}>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.8vw",
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.55)",
                }}
              >
                Legacy Foreign Stack
              </div>
            </div>
          </div>

          {/* Row 1 */}
          <div
            className="flex"
            style={{ background: "#FFFFFF", borderBottom: "0.1vh solid #E8EEF4", padding: "1.6vh 2vw" }}
          >
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#1C4F6E" }}
            >
              Physics domain coverage
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#1C4F6E" }}
            >
              Full spectrum — all domains
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", color: "#6B7F8E" }}
            >
              Single-domain tools stitched together
            </div>
          </div>

          {/* Row 2 */}
          <div
            className="flex"
            style={{ background: "#F8FAFC", borderBottom: "0.1vh solid #E8EEF4", padding: "1.6vh 2vw" }}
          >
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#1C4F6E" }}
            >
              Export control / availability
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#1C4F6E" }}
            >
              Zero ITAR/EAR exposure
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", color: "#6B7F8E" }}
            >
              EXPLO5/CHEETAH unavailable to India
            </div>
          </div>

          {/* Row 3 */}
          <div
            className="flex"
            style={{ background: "#FFFFFF", borderBottom: "0.1vh solid #E8EEF4", padding: "1.6vh 2vw" }}
          >
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#1C4F6E" }}
            >
              AI-assisted optimisation
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#1C4F6E" }}
            >
              Built-in Bayesian optimiser
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", color: "#6B7F8E" }}
            >
              Not available in any competitor
            </div>
          </div>

          {/* Row 4 */}
          <div
            className="flex"
            style={{ background: "#F8FAFC", borderBottom: "0.1vh solid #E8EEF4", padding: "1.6vh 2vw" }}
          >
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#1C4F6E" }}
            >
              Offline / air-gap capability
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#1C4F6E" }}
            >
              Full feature set offline
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", color: "#6B7F8E" }}
            >
              Cloud-dependent or degraded offline
            </div>
          </div>

          {/* Row 5 */}
          <div
            className="flex"
            style={{ background: "#FFFFFF", borderBottom: "0.1vh solid #E8EEF4", padding: "1.6vh 2vw" }}
          >
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#1C4F6E" }}
            >
              Quality / trials software
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#1C4F6E" }}
            >
              DGQA-native 5-module platform
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", color: "#6B7F8E" }}
            >
              Generic ERP or manual processes
            </div>
          </div>

          {/* Row 6 — highlighted */}
          <div
            className="flex"
            style={{
              background: "rgba(212,137,10,0.07)",
              border: "0.12vw solid rgba(212,137,10,0.2)",
              borderRadius: "0 0 0.6vw 0.6vw",
              padding: "1.6vh 2vw",
            }}
          >
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#D4890A" }}
            >
              GeM / DAP procurement path
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 600, color: "#D4890A" }}
            >
              Make in India · GeM listed
            </div>
            <div
              style={{ flex: 2, fontFamily: "var(--font-body-family)", fontSize: "2.8vw", color: "#6B7F8E" }}
            >
              Foreign, no domestic procurement route
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
