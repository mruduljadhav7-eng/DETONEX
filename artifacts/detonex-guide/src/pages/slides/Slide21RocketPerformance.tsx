export default function Slide21RocketPerformance() {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 2 of 6</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Rocket Performance Tab</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="flex-1">
            <p className="font-body text-[2.3vw] mb-[2.5vh]" style={{ color: "#4A5568" }}>For Rocket Motor and Missile platforms. Outputs the full propulsive performance envelope.</p>
            <div className="flex flex-col gap-[1.5vh]">
              {[
                "Specific impulse (Isp) vs chamber pressure — chart",
                "Thrust coefficient (Cf) curve over burn time",
                "Characteristic velocity C* (m/s)",
                "Delivered total impulse (N·s)",
                "Burn time (s) and mass flow rate (kg/s)",
              ].map((t) => (
                <div key={t} className="flex items-center gap-[1.5vw] p-[1.5vh_1.8vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                  <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                  <p className="font-body text-[2.3vw]" style={{ color: "#1A2332" }}>{t}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="w-[34vw] flex-shrink-0 flex flex-col gap-[1vh]">
            <div className="rounded-[0.6vw] overflow-hidden" style={{ border: "1px solid #e2e8f0", background: "#f5f7fa", fontSize: "1.5vw" }}>
              <div style={{ background: "#eef1f5", borderBottom: "1px solid #e2e8f0", padding: "0.8vh 1.2vw", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#2563be", fontWeight: 700 }}>Rocket Performance</span>
                <span style={{ color: "#94a3b8", fontSize: "1.2vw" }}>Candidate A</span>
              </div>
              <div style={{ padding: "1vh 1.2vw" }}>
                <p style={{ color: "#64748b", fontSize: "1.1vw", marginBottom: "0.5vh" }}>Isp vs Chamber Pressure</p>
                <svg viewBox="0 0 280 80" style={{ width: "100%", display: "block", background: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.4vw", marginBottom: "0.8vh" }}>
                  <line x1="22" y1="5" x2="22" y2="68" stroke="#e2e8f0" strokeWidth="1"/>
                  <line x1="22" y1="68" x2="272" y2="68" stroke="#e2e8f0" strokeWidth="1"/>
                  {[1,2,3].map(i => <line key={i} x1="22" y1={68-i*18} x2="272" y2={68-i*18} stroke="#f0f4f8" strokeWidth="1"/>)}
                  <polyline points="22,66 60,53 100,40 140,29 180,21 220,16 260,13" fill="none" stroke="#5b8cc8" strokeWidth="2.5" strokeLinejoin="round"/>
                  <text x="24" y="77" fontSize="7" fill="#94a3b8">0 MPa</text>
                  <text x="235" y="77" fontSize="7" fill="#94a3b8">20 MPa</text>
                  <text x="4" y="40" fontSize="7" fill="#94a3b8" transform="rotate(-90 10 40)">Isp (s)</text>
                </svg>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6vw" }}>
                  {[["Isp","265 s"],["C*","1 580 m/s"],["Total Impulse","12.4 kN·s"],["Burn Time","2.8 s"]].map(([k,v]) => (
                    <div key={k} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.4vw", padding: "0.6vh 0.8vw" }}>
                      <p style={{ color: "#94a3b8", fontSize: "1.1vw" }}>{k}</p>
                      <p style={{ color: "#0f172a", fontWeight: 700, fontSize: "1.5vw" }}>{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <p className="font-body text-[1.7vw] text-center" style={{ color: "#4A5568" }}>Isp vs pressure chart · Total impulse · Burn time · C*</p>
          </div>
        </div>
      </div>
    </div>
  );
}
