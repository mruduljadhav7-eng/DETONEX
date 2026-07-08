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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "3.5vh", paddingBottom: "2.5vh" }}
      >
        {/* Header */}
        <div style={{ marginBottom: "1.6vh" }}>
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
        <div className="flex flex-1" style={{ gap: "2.5vw", minHeight: 0 }}>
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              minHeight: 0,
              background: "rgba(255,255,255,0.07)",
              border: "0.12vw solid rgba(255,255,255,0.1)",
              borderRadius: "0.8vw",
              padding: "1.8vh 1.8vw",
            }}
          >
            <div
              style={{
                width: "4vw",
                height: "0.4vh",
                background: "#D4890A",
                marginBottom: "1vh",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.8vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "0.8vh",
              }}
            >
              Air-Gap Capable
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.25,
                textWrap: "pretty",
              }}
            >
              No network, telemetry, or call-home — 100% runs on your own hardware
            </div>
            <div
              style={{
                marginTop: "auto",
                paddingTop: "1.4vh",
                borderTop: "0.1vw solid rgba(255,255,255,0.15)",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.3vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  marginBottom: "0.4vh",
                }}
              >
                Deployment
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.6vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.75)",
                  lineHeight: 1.25,
                }}
              >
                On-prem or classified LAN only — zero external calls
              </div>
            </div>
          </div>

          <div
            className="flex flex-col"
            style={{
              flex: 1,
              minHeight: 0,
              background: "rgba(212,137,10,0.12)",
              border: "0.12vw solid rgba(212,137,10,0.25)",
              borderRadius: "0.8vw",
              padding: "1.8vh 1.8vw",
            }}
          >
            <div
              style={{
                width: "4vw",
                height: "0.4vh",
                background: "#D4890A",
                marginBottom: "1vh",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.8vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "0.8vh",
              }}
            >
              Sovereign IP
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.25,
                textWrap: "pretty",
              }}
            >
              Zero US/EU/NATO components. No ITAR/EAR risk. Source code owned by Valyris
            </div>
            <div
              style={{
                marginTop: "auto",
                paddingTop: "1.4vh",
                borderTop: "0.1vw solid rgba(255,255,255,0.2)",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.3vw",
                  fontWeight: 600,
                  color: "#FFFFFF",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  marginBottom: "0.4vh",
                }}
              >
                IP Ownership
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.6vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.75)",
                  lineHeight: 1.25,
                }}
              >
                100% Indian-owned codebase, filed under DSIR SIRO
              </div>
            </div>
          </div>

          <div
            className="flex flex-col"
            style={{
              flex: 1,
              minHeight: 0,
              background: "rgba(255,255,255,0.07)",
              border: "0.12vw solid rgba(255,255,255,0.1)",
              borderRadius: "0.8vw",
              padding: "1.8vh 1.8vw",
            }}
          >
            <div
              style={{
                width: "4vw",
                height: "0.4vh",
                background: "#D4890A",
                marginBottom: "1vh",
              }}
            />
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "2.8vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "0.8vh",
              }}
            >
              DAP &amp; GeM Compliant
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.3vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.7)",
                lineHeight: 1.25,
                textWrap: "pretty",
              }}
            >
              DAP 2020 Make I/II category · GeM-listed under GFR Rule 149
            </div>
            <div
              style={{
                marginTop: "auto",
                paddingTop: "1.4vh",
                borderTop: "0.1vw solid rgba(255,255,255,0.15)",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.3vw",
                  fontWeight: 600,
                  color: "#D4890A",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  marginBottom: "0.4vh",
                }}
              >
                Audit Trail
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "1.6vw",
                  fontWeight: 400,
                  color: "rgba(255,255,255,0.75)",
                  lineHeight: 1.25,
                }}
              >
                Full data residency &amp; access logs for every session
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
