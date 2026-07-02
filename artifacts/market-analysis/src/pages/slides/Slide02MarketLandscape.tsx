export default function Slide02MarketLandscape() {
  const donut = [
    { label: "North America", pct: 45, color: "#1A2332" },
    { label: "Europe", pct: 28, color: "#C8A84B" },
    { label: "Asia-Pacific", pct: 20, color: "#4A7FA5" },
    { label: "Rest of World", pct: 7, color: "#9CA3AF" },
  ];

  const r = 34;
  const cx = 50;
  const cy = 50;
  const circ = 2 * Math.PI * r;
  let cumPct = 0;

  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="absolute top-0 left-0 bottom-0" style={{ width: "0.4vw", background: "#1A2332" }} />

      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "6vw", paddingTop: "5vh", paddingBottom: "4.5vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "1vh" }}>
          Section 1 — Executive Frame
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "5.2vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "3.5vh" }}>
          Global Market Landscape
        </div>

        <div style={{ display: "flex", flex: 1, gap: "3vw" }}>
          {/* Left: 4 stat cards */}
          <div style={{ flex: "0 0 54vw", display: "flex", flexDirection: "column", gap: "2vh" }}>
            <div style={{ display: "flex", gap: "2vw" }}>
              {/* Card 1 */}
              <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.4vw", padding: "2.5vh 1.8vw" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "6vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "0.6vh" }}>$320M</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.3 }}>Global energetics simulation software market</div>
              </div>
              {/* Card 2 */}
              <div style={{ flex: 1, background: "#EDEAE3", borderRadius: "0.4vw", padding: "2.5vh 1.8vw", borderLeft: "0.4vw solid #C8A84B" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "6vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, marginBottom: "0.6vh" }}>8–12%</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#4A5568", lineHeight: 1.3 }}>CAGR through 2030 driven by defence modernisation</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: "2vw" }}>
              {/* Card 3 */}
              <div style={{ flex: 1, background: "#EDEAE3", borderRadius: "0.4vw", padding: "2.5vh 1.8vw", borderLeft: "0.4vw solid #C8A84B" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "6vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, marginBottom: "0.6vh" }}>&#8377;6.21L Cr</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#4A5568", lineHeight: 1.3 }}>India defence budget FY 2024–25</div>
              </div>
              {/* Card 4 */}
              <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.4vw", padding: "2.5vh 1.8vw" }}>
                <div style={{ fontFamily: "var(--font-display-family)", fontSize: "6vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "0.6vh" }}>100%</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.3 }}>Of India's energetics simulation tools currently imported</div>
              </div>
            </div>
          </div>

          {/* Right: Donut chart */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "1.5vh", textAlign: "center" }}>
              Market by Region
            </div>
            <svg viewBox="0 0 100 100" style={{ width: "20vw", height: "20vw" }}>
              {donut.map((seg) => {
                const dash = (seg.pct / 100) * circ;
                const gap = circ - dash;
                const rotation = (cumPct / 100) * 360 - 90;
                cumPct += seg.pct;
                return (
                  <circle
                    key={seg.label}
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={14}
                    strokeDasharray={`${dash} ${gap}`}
                    style={{ transform: `rotate(${rotation}deg)`, transformOrigin: "50px 50px" }}
                  />
                );
              })}
              <text x={cx} y={cy - 3} textAnchor="middle" fontSize="7" fontWeight="800" fill="#1A2332" fontFamily="var(--font-display-family)">APAC</text>
              <text x={cx} y={cy + 7} textAnchor="middle" fontSize="5.5" fontWeight="600" fill="#4A7FA5" fontFamily="var(--font-body-family)">fastest growth</text>
            </svg>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.8vh", width: "100%" }}>
              {donut.map((seg) => (
                <div key={seg.label} style={{ display: "flex", alignItems: "center", gap: "0.6vw" }}>
                  <div style={{ width: "1vw", height: "1vw", background: seg.color, borderRadius: "0.1vw", flexShrink: 0 }} />
                  <span style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#1A2332", flex: 1 }}>{seg.label}</span>
                  <span style={{ fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#1A2332" }}>{seg.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
