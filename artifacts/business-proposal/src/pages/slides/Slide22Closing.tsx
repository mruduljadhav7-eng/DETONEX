export default function Slide22Closing() {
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

      {/* Background geometric shapes */}
      <div
        className="absolute"
        style={{
          right: "-8vw",
          top: "-5vh",
          width: "52vw",
          height: "52vw",
          borderRadius: "50%",
          border: "0.3vw solid rgba(28,79,110,0.06)",
        }}
      />
      <div
        className="absolute"
        style={{
          right: "6vw",
          top: "15vh",
          width: "34vw",
          height: "34vw",
          borderRadius: "50%",
          border: "0.2vw solid rgba(212,137,10,0.08)",
        }}
      />
      <div
        className="absolute"
        style={{
          right: "20vw",
          top: "28vh",
          width: "18vw",
          height: "18vw",
          borderRadius: "50%",
          background: "rgba(28,79,110,0.04)",
        }}
      />

      <div
        className="relative h-full flex flex-col justify-between"
        style={{ paddingLeft: "9vw", paddingRight: "8vw", paddingTop: "8vh", paddingBottom: "6vh" }}
      >
        {/* Top company label */}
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

        {/* Centre block */}
        <div>
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.4vw",
              fontWeight: 600,
              color: "#D4890A",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              marginBottom: "2vh",
            }}
          >
            Call to Action
          </div>

          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "7.5vw",
              fontWeight: 800,
              color: "#1C4F6E",
              lineHeight: 0.92,
              letterSpacing: "-0.02em",
              textWrap: "balance",
              marginBottom: "3vh",
            }}
          >
            India's
            <div style={{ color: "#1A2B3C" }}>defence deserves</div>
            <div style={{ color: "#D4890A" }}>sovereign tools.</div>
          </div>

          <div
            style={{ width: "9vw", height: "0.4vh", background: "#D4890A", marginBottom: "3vh" }}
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
            We invite DRDO, DGQA, OFB, HAL, and strategic investors to initiate a pilot engagement, procurement conversation, or partnership discussion.
          </div>
        </div>

        {/* Bottom contact row */}
        <div className="flex items-end justify-between">
          <div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.4vw",
                fontWeight: 600,
                color: "#1C4F6E",
                marginBottom: "0.5vh",
              }}
            >
              valyris.in
            </div>
            <div
              style={{
                fontFamily: "var(--font-body-family)",
                fontSize: "2.4vw",
                fontWeight: 400,
                color: "#6B7F8E",
              }}
            >
              contact@valyris.in
            </div>
          </div>
          <div
            style={{
              fontFamily: "var(--font-body-family)",
              fontSize: "2.2vw",
              fontWeight: 400,
              color: "rgba(107,127,142,0.55)",
              letterSpacing: "0.06em",
            }}
          >
            Confidential — Prepared for authorised recipients only
          </div>
        </div>
      </div>
    </div>
  );
}
