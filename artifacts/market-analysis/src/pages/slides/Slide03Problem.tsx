export default function Slide03Problem() {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: "#1A2332" }}
    >
      {/* Gold top bar */}
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />

      {/* Subtle geometric accent */}
      <div
        className="absolute"
        style={{
          right: "-8vw",
          bottom: "-8vh",
          width: "40vw",
          height: "40vw",
          borderRadius: "50%",
          border: "0.3vw solid rgba(200,168,75,0.08)",
        }}
      />

      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "7vw", paddingTop: "5.5vh", paddingBottom: "5vh" }}>
        {/* Section label */}
        <div
          style={{
            fontFamily: "var(--font-body-family)",
            fontSize: "2vw",
            fontWeight: 700,
            color: "#C8A84B",
            letterSpacing: "0.15em",
            textTransform: "uppercase",
            marginBottom: "1.2vh",
          }}
        >
          Section 1 — Executive Frame
        </div>

        {/* Title */}
        <div
          style={{
            fontFamily: "var(--font-display-family)",
            fontSize: "5.2vw",
            fontWeight: 800,
            color: "#F8F7F4",
            lineHeight: 1,
            letterSpacing: "-0.01em",
            marginBottom: "5vh",
          }}
        >
          The Problem with Existing Tools
        </div>

        {/* 2×2 pain-point grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gridTemplateRows: "1fr 1fr",
            gap: "2.5vh 2vw",
            flex: 1,
          }}
        >
          {/* Card 1 — ITAR */}
          <div
            style={{
              background: "rgba(248,247,244,0.06)",
              border: "0.15vw solid rgba(200,168,75,0.35)",
              borderRadius: "0.5vw",
              padding: "3vh 2.5vw",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.5vw",
                fontWeight: 800,
                color: "#C8A84B",
                marginBottom: "1.5vh",
                lineHeight: 1,
              }}
            >
              01
            </div>
            <div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.2vw",
                  fontWeight: 700,
                  color: "#F8F7F4",
                  marginBottom: "1.2vh",
                  lineHeight: 1.1,
                }}
              >
                Export-Controlled &amp; Inaccessible
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  fontWeight: 400,
                  color: "rgba(248,247,244,0.65)",
                  lineHeight: 1.4,
                }}
              >
                CHEETAH is US-government restricted and completely unavailable to India. EXPLO5 requires case-by-case Austrian export approval — select DRDO labs hold individual commercial licences, but programme-wide deployment across sites requires separate negotiation and is routinely denied.
              </div>
            </div>
          </div>

          {/* Card 2 — Siloed */}
          <div
            style={{
              background: "rgba(248,247,244,0.06)",
              border: "0.15vw solid rgba(200,168,75,0.35)",
              borderRadius: "0.5vw",
              padding: "3vh 2.5vw",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.5vw",
                fontWeight: 800,
                color: "#C8A84B",
                marginBottom: "1.5vh",
                lineHeight: 1,
              }}
            >
              02
            </div>
            <div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.2vw",
                  fontWeight: 700,
                  color: "#F8F7F4",
                  marginBottom: "1.2vh",
                  lineHeight: 1.1,
                }}
              >
                Single-Domain Silos
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  fontWeight: 400,
                  color: "rgba(248,247,244,0.65)",
                  lineHeight: 1.4,
                }}
              >
                Every available tool covers at most 2–3 physics domains. Programmes must operate 3–5 disconnected tools, each with its own data format, and manually reconcile outputs.
              </div>
            </div>
          </div>

          {/* Card 3 — No AI */}
          <div
            style={{
              background: "rgba(248,247,244,0.06)",
              border: "0.15vw solid rgba(200,168,75,0.35)",
              borderRadius: "0.5vw",
              padding: "3vh 2.5vw",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.5vw",
                fontWeight: 800,
                color: "#C8A84B",
                marginBottom: "1.5vh",
                lineHeight: 1,
              }}
            >
              03
            </div>
            <div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.2vw",
                  fontWeight: 700,
                  color: "#F8F7F4",
                  marginBottom: "1.2vh",
                  lineHeight: 1.1,
                }}
              >
                No AI Formulation Optimiser
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  fontWeight: 400,
                  color: "rgba(248,247,244,0.65)",
                  lineHeight: 1.4,
                }}
              >
                No existing competitor offers automated multi-objective formulation search. Optimisation is done entirely by human trial-and-error, consuming weeks per design iteration.
              </div>
            </div>
          </div>

          {/* Card 4 — UX */}
          <div
            style={{
              background: "rgba(248,247,244,0.06)",
              border: "0.15vw solid rgba(200,168,75,0.35)",
              borderRadius: "0.5vw",
              padding: "3vh 2.5vw",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.5vw",
                fontWeight: 800,
                color: "#C8A84B",
                marginBottom: "1.5vh",
                lineHeight: 1,
              }}
            >
              04
            </div>
            <div>
              <div
                style={{
                  fontFamily: "var(--font-display-family)",
                  fontSize: "3.2vw",
                  fontWeight: 700,
                  color: "#F8F7F4",
                  marginBottom: "1.2vh",
                  lineHeight: 1.1,
                }}
              >
                No Offline-Capable Modern UX
              </div>
              <div
                style={{
                  fontFamily: "var(--font-body-family)",
                  fontSize: "2.6vw",
                  fontWeight: 400,
                  color: "rgba(248,247,244,0.65)",
                  lineHeight: 1.4,
                }}
              >
                Legacy tools require legacy operating systems, cloud connectivity, or command-line input. None are designed for air-gapped lab networks or modern structured workflows.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
