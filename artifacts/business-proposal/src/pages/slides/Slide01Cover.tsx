export default function Slide01Cover() {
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

      {/* Left primary vertical bar */}
      <div
        className="absolute top-0 left-0 bottom-0"
        style={{ width: "0.6vw", background: "#1C4F6E" }}
      />

      {/* Background geometric circles */}
      <div
        className="absolute"
        style={{
          right: "-8vw",
          top: "5vh",
          width: "55vw",
          height: "55vw",
          borderRadius: "50%",
          border: "0.25vw solid rgba(28,79,110,0.08)",
        }}
      />
      <div
        className="absolute"
        style={{
          right: "5vw",
          top: "18vh",
          width: "38vw",
          height: "38vw",
          borderRadius: "50%",
          border: "0.15vw solid rgba(28,79,110,0.06)",
        }}
      />
      <div
        className="absolute"
        style={{
          right: "18vw",
          top: "30vh",
          width: "22vw",
          height: "22vw",
          borderRadius: "50%",
          border: "0.1vw solid rgba(212,137,10,0.12)",
        }}
      />

      {/* Large filled arc accent bottom-right */}
      <div
        className="absolute"
        style={{
          right: "-5vw",
          bottom: "-8vh",
          width: "28vw",
          height: "28vw",
          borderRadius: "50%",
          background: "rgba(28,79,110,0.05)",
        }}
      />

      {/* Main content */}
      <div
        className="relative h-full flex flex-col justify-between"
        style={{ paddingLeft: "9vw", paddingRight: "8vw", paddingTop: "8vh", paddingBottom: "6vh" }}
      >
        {/* Top label row */}
        <div className="flex items-center" style={{ gap: "2vw" }}>
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 600,
              color: "#1C4F6E",
              letterSpacing: "0.22em",
              textTransform: "uppercase",
            }}
          >
            Valyris Systems
          </div>
          <div
            style={{ width: "3vw", height: "0.15vh", background: "#D4890A", opacity: 0.7 }}
          />
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 400,
              color: "#6B7F8E",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
            }}
          >
            Confidential — 2026
          </div>
        </div>

        {/* Centre hero block */}
        <div>
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "3vw",
              fontWeight: 600,
              color: "#D4890A",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              marginBottom: "2.5vh",
            }}
          >
            Defence &amp; Research Intelligence Software
          </div>

          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "9.5vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 0.9,
              letterSpacing: "-0.02em",
              textWrap: "balance",
              marginBottom: "3vh",
            }}
          >
            Business
            <div style={{ color: "#1A2B3C" }}>Proposal</div>
          </div>

          {/* Amber divider */}
          <div
            style={{
              width: "9vw",
              height: "0.4vh",
              background: "#D4890A",
              marginBottom: "3vh",
            }}
          />

          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "3vw",
              fontWeight: 400,
              color: "#6B7F8E",
              lineHeight: 1.5,
              maxWidth: "52vw",
              textWrap: "balance",
            }}
          >
            Sovereign energetics simulation, quality intelligence and defence
            testing platforms — plus retrosynthesis and virtual lab tools for
            research — designed and built in India.
          </div>
        </div>

        {/* Bottom row */}
        <div className="flex items-end justify-between">
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "3vw",
              fontWeight: 600,
              color: "#1C4F6E",
            }}
          >
            Indian Defence &amp; Aerospace · DRDO · OFB · DGQA · ISRO
          </div>
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 400,
              color: "rgba(107,127,142,0.6)",
              letterSpacing: "0.06em",
            }}
          >
            Prepared for authorised recipients only
          </div>
        </div>
      </div>
    </div>
  );
}
