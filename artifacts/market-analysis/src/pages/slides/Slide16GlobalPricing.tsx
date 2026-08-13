export default function Slide16GlobalPricing() {
  const maxUSD = 9000;

  function PriceBar({ tool, usd, label, note, unavailable }: { tool: string; usd: number; label: string; note?: string; unavailable?: boolean }) {
    const pct = unavailable ? 0 : (usd / maxUSD) * 100;
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "1.5vw" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 600, color: "#1A2332", width: "12vw", flexShrink: 0, lineHeight: 1.1 }}>{tool}</div>
        <div style={{ flex: 1, height: "3.8vh", background: "#EDEAE3", borderRadius: "0.25vw", position: "relative", overflow: "hidden" }}>
          {unavailable ? (
            <div style={{ position: "absolute", inset: 0, background: "#fef2f2", display: "flex", alignItems: "center", paddingLeft: "1vw" }}>
              <span style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#dc2626" }}>Not available to India (US controlled)</span>
            </div>
          ) : (
            <>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: pct + "%", background: pct > 50 ? "#1A2332" : "#C8A84B", borderRadius: "0.25vw", opacity: 0.8 }} />
              <div style={{ position: "absolute", left: "1vw", top: "50%", transform: "translateY(-50%)", fontFamily: "var(--font-display-family)", fontSize: "2.3vw", fontWeight: 800, color: pct > 50 ? "#F8F7F4" : "#1A2332" }}>
                {label}
              </div>
            </>
          )}
        </div>
        {note && (
          <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", color: "#4A5568", width: "16vw", flexShrink: 0, lineHeight: 1.15 }}>{note}</div>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "7vw", paddingTop: "3.5vh", paddingBottom: "3vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.6vh", lineHeight: 1.1 }}>
          Section 4 — Pricing &amp; Commercial Model
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1vh" }}>
          Global Pricing Landscape
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.9vw", fontWeight: 400, color: "#4A5568", marginBottom: "1.3vh", lineHeight: 1.1 }}>
          Per-seat acquisition cost in USD — none covers the full physics scope that Detonex does
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.9vh" }}>
          <PriceBar tool="EXPLO5" usd={9000} label="~$9,000" note="One-off + annual maintenance" />
          <PriceBar tool="CHEETAH" usd={0} label="N/A" unavailable />
          <PriceBar tool="ICT" usd={6000} label="~$6,000" note="Academic; industry opaque" />
          <PriceBar tool="BurnSim" usd={49} label="$49" note="One-time; hobbyist only" />
          <PriceBar tool="ROCSIM" usd={125} label="$125/yr" note="No energetics coverage" />
          <PriceBar tool="ProPEP" usd={0} label="Free" note="No GUI, no support" />
          <PriceBar tool="NASA CEA" usd={0} label="Free" note="Rocket thermochem only, no GUI" />
        </div>

        <div style={{ display: "flex", gap: "2vw", marginTop: "1.2vh" }}>
          <div style={{ flex: 2, borderLeft: "0.3vw solid #C8A84B", paddingLeft: "1.5vw" }}>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.7vw", fontWeight: 600, color: "#1A2332", lineHeight: 1.2 }}>
              The only tools with serious coverage cost $6k–$9k per seat and are inaccessible to India. Tools India can access cover at most 2/8 physics domains.
            </div>
          </div>
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "0.9vh 1.8vw" }}>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.4vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.3vh" }}>Licensing model matters</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.5vw", color: "rgba(248,247,244,0.85)", lineHeight: 1.2 }}>
              EXPLO5: <strong style={{ color: "#ef4444" }}>annual subscription</strong> — budget re-approval every year.<br />
              Detonex: <strong style={{ color: "#C8A84B" }}>perpetual licence + annual maintenance</strong> — approved once, owned permanently.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
