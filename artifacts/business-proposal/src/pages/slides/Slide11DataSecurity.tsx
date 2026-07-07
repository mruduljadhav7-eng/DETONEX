export default function Slide11DataSecurity() {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#1C4F6E" }}
    >
      {/* Top amber rule */}
      <div
        className="absolute top-0 left-0 right-0"
        style={{ height: "0.5vh", background: "#D4890A" }}
      />

      <div
        className="absolute"
        style={{
          left: "-6vw",
          bottom: "-8vh",
          width: "35vw",
          height: "35vw",
          borderRadius: "50%",
          border: "0.25vw solid rgba(255,255,255,0.06)",
        }}
      />
      <div
        className="absolute"
        style={{
          right: "-4vw",
          top: "5vh",
          width: "28vw",
          height: "28vw",
          borderRadius: "50%",
          border: "0.15vw solid rgba(212,137,10,0.15)",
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
            Data Security &amp; Sovereignty
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "5vw",
              fontWeight: 800,
              color: "#FFFFFF",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Zero data leaves India. Ever.
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "1.2vh" }}
          />
        </div>

        {/* Three pillars */}
        <div className="flex flex-1" style={{ gap: "2.5vw" }}>
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "rgba(255,255,255,0.07)",
              border: "0.12vw solid rgba(255,255,255,0.1)",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
            }}
          >
            <div
              style={{
                width: "4vw",
                height: "0.4vh",
                background: "#D4890A",
                marginBottom: "2vh",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.4vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "2vh",
              }}
            >
              Air-Gap Capable
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.9vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.5,
                textWrap: "pretty",
              }}
            >
              Full installation on classified workstations with no network connection required. No telemetry, no call-home, no remote activation. 100% of computation runs on the customer's own hardware.
            </div>
          </div>

          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "rgba(212,137,10,0.12)",
              border: "0.12vw solid rgba(212,137,10,0.25)",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
            }}
          >
            <div
              style={{
                width: "4vw",
                height: "0.4vh",
                background: "#D4890A",
                marginBottom: "2vh",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.4vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "2vh",
              }}
            >
              Sovereign IP
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.9vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.5,
                textWrap: "pretty",
              }}
            >
              Entirely Indian-designed and built. Zero US, EU, or NATO components. No ITAR exposure, no EAR licensing risk. Source code ownership remains with Valyris — no dependency on any foreign-origin software stack.
            </div>
          </div>

          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "rgba(255,255,255,0.07)",
              border: "0.12vw solid rgba(255,255,255,0.1)",
              borderRadius: "0.8vw",
              padding: "3vh 2.5vw",
            }}
          >
            <div
              style={{
                width: "4vw",
                height: "0.4vh",
                background: "#D4890A",
                marginBottom: "2vh",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.4vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "2vh",
              }}
            >
              DAP &amp; GeM Compliant
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.9vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.5,
                textWrap: "pretty",
              }}
            >
              Qualifies under DAP 2020 Make I / Make II domestically designed category. Registered on Government e-Marketplace for direct procurement under GFR Rule 149. Only domestic option in this software category.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
