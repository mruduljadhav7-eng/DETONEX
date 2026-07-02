export default function Slide25BackMatter() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      {/* Gold vertical bar */}
      <div className="absolute top-0 left-0 bottom-0" style={{ width: "0.6vw", background: "#C8A84B" }} />

      {/* Gold top bar */}
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.4vh", background: "#C8A84B", opacity: 0.6 }} />

      {/* Gold bottom bar */}
      <div className="absolute bottom-0 left-0 right-0" style={{ height: "0.4vh", background: "#C8A84B", opacity: 0.4 }} />

      {/* Decorative circles */}
      <div
        className="absolute"
        style={{ right: "-6vw", top: "-6vh", width: "38vw", height: "38vw", borderRadius: "50%", border: "0.3vw solid rgba(200,168,75,0.1)" }}
      />
      <div
        className="absolute"
        style={{ right: "0vw", bottom: "-4vh", width: "22vw", height: "22vw", borderRadius: "50%", border: "0.2vw solid rgba(200,168,75,0.07)" }}
      />

      <div className="relative h-full flex flex-col justify-between" style={{ paddingLeft: "8vw", paddingRight: "8vw", paddingTop: "8vh", paddingBottom: "7vh" }}>
        {/* Top — Valyris brand mark */}
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.18em", textTransform: "uppercase" }}>
          Valyris Systems
        </div>

        {/* Centre block */}
        <div>
          {/* Thank you */}
          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "7.5vw",
              fontWeight: 800,
              color: "#F8F7F4",
              lineHeight: 0.9,
              letterSpacing: "-0.02em",
              marginBottom: "3vh",
            }}
          >
            Detonex.
          </div>

          <div style={{ width: "8vw", height: "0.35vh", background: "#C8A84B", marginBottom: "3vh" }} />

          <div
            style={{
              fontFamily: "var(--font-display-family)",
              fontSize: "3.5vw",
              fontWeight: 600,
              color: "rgba(248,247,244,0.65)",
              lineHeight: 1.2,
              marginBottom: "5vh",
            }}
          >
            The only energetics simulation platform<br />
            built for Indian defence.
          </div>

          {/* Contact details */}
          <div style={{ display: "flex", gap: "4vw" }}>
            <div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.8vh" }}>Contact</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 400, color: "rgba(248,247,244,0.8)", lineHeight: 1.6 }}>
                enquiries@valyris.in
              </div>
            </div>
            <div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.8vh" }}>Website</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 400, color: "rgba(248,247,244,0.8)", lineHeight: 1.6 }}>
                valyris.in/detonex
              </div>
            </div>
            <div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.8vh" }}>Pilot Enquiries</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.8vw", fontWeight: 400, color: "rgba(248,247,244,0.8)", lineHeight: 1.6 }}>
                pilot@valyris.in
              </div>
            </div>
          </div>
        </div>

        {/* Bottom — classification footer */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 400, color: "rgba(248,247,244,0.35)", letterSpacing: "0.06em" }}>
            Prepared for authorised recipients only — not for distribution
          </div>
          <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 400, color: "rgba(248,247,244,0.35)" }}>
            Valyris Systems Pvt. Ltd. · Pune, India · 2026
          </div>
        </div>
      </div>
    </div>
  );
}
