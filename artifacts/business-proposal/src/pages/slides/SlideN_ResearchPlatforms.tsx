function RetroVisual() {
  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        background: "rgba(255,255,255,0.06)",
        border: "0.1vw solid rgba(255,255,255,0.14)",
        borderRadius: "0.5vw",
        overflow: "hidden",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* window chrome */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5vw",
          padding: "0.6vh 0.9vw",
          background: "rgba(0,0,0,0.18)",
          borderBottom: "0.08vw solid rgba(255,255,255,0.1)",
          flexShrink: 0,
        }}
      >
        {["#E5533D", "#D4890A", "#3FA35C"].map((c) => (
          <div key={c} style={{ width: "0.6vw", height: "0.6vw", borderRadius: "50%", background: c, opacity: 0.85 }} />
        ))}
        <div
          style={{
            marginLeft: "0.6vw",
            flex: 1,
            height: "1.4vh",
            borderRadius: "0.3vw",
            background: "rgba(255,255,255,0.1)",
          }}
        />
      </div>

      {/* retrosynthesis tree */}
      <div style={{ flex: 1, minHeight: 0, padding: "0.6vh 1.2vw", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "0.5vh", overflow: "hidden" }}>
        <div
          style={{
            padding: "0.3vh 1vw",
            borderRadius: "999px",
            background: "#D4890A",
            fontFamily: "var(--font-body-family)",
            fontSize: "1.7vw",
            fontWeight: 700,
            color: "#1C4F6E",
            whiteSpace: "nowrap",
          }}
        >
          Target Compound
        </div>
        <svg viewBox="0 0 100 14" style={{ width: "55%", height: "1.8vh" }} preserveAspectRatio="none">
          <line x1="50" y1="0" x2="18" y2="14" stroke="rgba(255,255,255,0.4)" strokeWidth="2" />
          <line x1="50" y1="0" x2="82" y2="14" stroke="rgba(255,255,255,0.4)" strokeWidth="2" />
        </svg>
        <div style={{ display: "flex", gap: "1vw" }}>
          {["Precursor A", "Precursor B"].map((label) => (
            <div
              key={label}
              style={{
                padding: "0.3vh 0.8vw",
                borderRadius: "0.4vw",
                background: "rgba(255,255,255,0.12)",
                border: "0.08vw solid rgba(255,255,255,0.25)",
                fontFamily: "var(--font-body-family)",
                fontSize: "1.5vw",
                fontWeight: 600,
                color: "#FFFFFF",
                whiteSpace: "nowrap",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function LabVisual() {
  const points = "0,32 12,26 24,29 36,14 48,20 60,6 72,15 84,9 96,17";
  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        background: "rgba(28,79,110,0.045)",
        border: "0.1vw solid rgba(28,79,110,0.14)",
        borderRadius: "0.5vw",
        overflow: "hidden",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* window chrome */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5vw",
          padding: "0.6vh 0.9vw",
          background: "rgba(28,79,110,0.08)",
          borderBottom: "0.08vw solid rgba(28,79,110,0.12)",
          flexShrink: 0,
        }}
      >
        {["#E5533D", "#D4890A", "#3FA35C"].map((c) => (
          <div key={c} style={{ width: "0.6vw", height: "0.6vw", borderRadius: "50%", background: c, opacity: 0.85 }} />
        ))}
        <div
          style={{
            marginLeft: "0.6vw",
            flex: 1,
            height: "1.4vh",
            borderRadius: "0.3vw",
            background: "rgba(28,79,110,0.08)",
          }}
        />
      </div>

      {/* flask + live reaction trace */}
      <div style={{ flex: 1, minHeight: 0, padding: "0.6vh 1.2vw", display: "flex", alignItems: "center", gap: "1.2vw", overflow: "hidden" }}>
        <svg viewBox="0 0 40 40" style={{ width: "4.6vw", height: "4.6vw", flexShrink: 0 }}>
          <path
            d="M16 4 H24 V14 L32 33 A3 3 0 0 1 29 37 H11 A3 3 0 0 1 8 33 L16 14 Z"
            fill="rgba(0,150,255,0.08)"
            stroke="#1C9CE0"
            strokeWidth="1.6"
          />
          <path d="M11.5 26 H28.5 L29 33 A3 3 0 0 1 26 37 H14 A3 3 0 0 1 11 33 Z" fill="#1C9CE0" fillOpacity="0.55" />
          <circle cx="17" cy="30" r="1" fill="#FFFFFF" fillOpacity="0.8" />
          <circle cx="22" cy="32" r="1.3" fill="#FFFFFF" fillOpacity="0.8" />
          <circle cx="20" cy="28" r="0.8" fill="#FFFFFF" fillOpacity="0.6" />
        </svg>
        <div style={{ flex: 1, minWidth: 0 }}>
          <svg viewBox="0 0 96 34" style={{ width: "100%", height: "2.6vh" }} preserveAspectRatio="none">
            <polyline points={points} fill="none" stroke="#1C9CE0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div
            style={{
              marginTop: "0.4vh",
              fontFamily: "var(--font-body-family)",
              fontSize: "1.6vw",
              fontWeight: 600,
              color: "#1C4F6E",
              letterSpacing: "0.02em",
              whiteSpace: "nowrap",
            }}
          >
            Live concentration trace
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SlideN_ResearchPlatforms() {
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
        style={{ paddingLeft: "8vw", paddingRight: "7vw", paddingTop: "4vh", paddingBottom: "3vh" }}
      >
        <div style={{ marginBottom: "0.8vh" }}>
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
            Valyris Research · Secondary Focus
          </div>
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "4.4vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 1.05,
              letterSpacing: "-0.01em",
            }}
          >
            Extending sovereign tools to research labs
          </div>
          <div
            style={{ width: "6vw", height: "0.3vh", background: "#D4890A", marginTop: "0.6vh" }}
          />
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "3vw",
              fontWeight: 400,
              color: "#6B7F8E",
              marginTop: "0.6vh",
              lineHeight: 1.3,
              maxWidth: "80vw",
            }}
          >
            Two platforms for India's academic &amp; R&amp;D institutions.
          </div>
        </div>

        <div className="flex flex-1" style={{ gap: "2.5vw", minHeight: 0 }}>
          {/* Retrosynthesis */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#1C4F6E",
              borderRadius: "0.7vw",
              padding: "1.3vh 2.2vw",
              minHeight: 0,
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
                marginBottom: "0.6vh",
              }}
            >
              Platform
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.6vw",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.1,
                marginBottom: "0.6vh",
              }}
            >
              Retrosynthesis
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.4vw",
                fontWeight: 400,
                color: "rgba(255,255,255,0.75)",
                lineHeight: 1.4,
                marginBottom: "0.5vh",
              }}
            >
              Sovereign, air-gap capable AI route planning.
            </div>

            <RetroVisual />

            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "rgba(255,255,255,0.6)",
                letterSpacing: "0.04em",
                marginTop: "0.6vh",
              }}
            >
              Users: universities, CSIR
            </div>
          </div>

          {/* Virtual Lab */}
          <div
            className="flex flex-col"
            style={{
              flex: 1,
              background: "#FFFFFF",
              borderRadius: "0.7vw",
              padding: "1.3vh 2.2vw",
              border: "0.15vw solid rgba(28,79,110,0.12)",
              minHeight: 0,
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
                marginBottom: "0.6vh",
              }}
            >
              Platform
            </div>
            <div
              style={{
                fontFamily: "var(--font-display-family)",
                fontSize: "3.6vw",
                fontWeight: 800,
                color: "#1C4F6E",
                lineHeight: 1.1,
                marginBottom: "0.6vh",
              }}
            >
              Virtual Lab
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.4vw",
                fontWeight: 400,
                color: "#1A2B3C",
                lineHeight: 1.4,
                marginBottom: "0.5vh",
              }}
            >
              Browser-based, safe experiment simulation.
            </div>

            <LabVisual />

            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.2vw",
                fontWeight: 600,
                color: "#6B7F8E",
                letterSpacing: "0.04em",
                marginTop: "0.6vh",
              }}
            >
              Users: academia, students
            </div>
          </div>
        </div>

        <div
          style={{
            fontFamily: "var(--font-body-family)",
            fontSize: "2.4vw",
            fontWeight: 600,
            color: "#6B7F8E",
            marginTop: "0.7vh",
            letterSpacing: "0.02em",
          }}
        >
          Same sovereign approach as our defence platforms — for a new customer base.
        </div>
      </div>
    </div>
  );
}
