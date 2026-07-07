export default function SlideF_RegulatoryCompliance() {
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
        className="absolute"
        style={{
          right: "-6vw",
          top: "8vh",
          width: "34vw",
          height: "34vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(28,79,110,0.06)",
        }}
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
            Regulatory &amp; Compliance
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
            Built for Indian institutional procurement
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1vh" }}
          />
        </div>

        <div className="flex flex-1" style={{ gap: "2.5vw" }}>
          {/* Left column */}
          <div className="flex flex-col" style={{ flex: 1, gap: "2.5vh" }}>
            {/* Pillar 1 */}
            <div
              style={{
                flex: 1,
                background: "#1C4F6E",
                borderRadius: "0.8vw",
                padding: "2.5vh 2.5vw",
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
                ITAR / EAR Free
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "4.2vw",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  lineHeight: 1.05,
                  marginBottom: "1.2vh",
                }}
              >
                100% Indian IP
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
                Zero US export-control encumbrances on any component — every algorithm, model and dataset is Indian origin
              </div>
            </div>

            {/* Pillar 2 */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                borderRadius: "0.8vw",
                padding: "2.5vh 2.5vw",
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
                Air-Gap Capable
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "4.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.05,
                  marginBottom: "1.2vh",
                }}
              >
                Offline-first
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
                Full functionality without any internet connection — designed for classified lab environments from day one
              </div>
            </div>
          </div>

          {/* Right column */}
          <div className="flex flex-col" style={{ flex: 1, gap: "2.5vh" }}>
            {/* Pillar 3 */}
            <div
              style={{
                flex: 1,
                background: "rgba(212,137,10,0.07)",
                borderRadius: "0.8vw",
                padding: "2.5vh 2.5vw",
                border: "0.15vw solid rgba(212,137,10,0.22)",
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
                DAP 2020 Aligned
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "4.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.05,
                  marginBottom: "1.2vh",
                }}
              >
                Buy Indian First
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
                Procurement pathway structured for DAP 2020 compliance — eligible for Buy (Indian-IDDM) category contracts
              </div>
            </div>

            {/* Pillar 4 */}
            <div
              style={{
                flex: 1,
                background: "#FFFFFF",
                borderRadius: "0.8vw",
                padding: "2.5vh 2.5vw",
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
                GeM Registered
              </div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "4.2vw",
                  fontWeight: 800,
                  color: "#1C4F6E",
                  lineHeight: 1.05,
                  marginBottom: "1.2vh",
                }}
              >
                Direct Purchase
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
                Available on Government e-Marketplace — enabling direct institutional procurement without a tender process
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
