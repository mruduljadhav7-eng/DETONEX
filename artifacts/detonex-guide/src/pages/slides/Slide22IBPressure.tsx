export default function Slide22IBPressure() {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[6vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.6vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 3 of 6</p>
        <h2 className="font-display font-800 text-[4.5vw] leading-none tracking-tight mb-[0.6vh]" style={{ color: "#1A2332" }}>Interior Ballistics — Chamber Pressure</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[2.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="flex-1">
            <div className="rounded-[0.6vw] overflow-hidden" style={{ border: "1px solid #e2e8f0", background: "#f5f7fa", fontSize: "1.5vw" }}>
              <div style={{ background: "#eef1f5", borderBottom: "1px solid #e2e8f0", padding: "0.8vh 1.2vw", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#2563be", fontWeight: 700 }}>Interior Ballistics</span>
                <span style={{ color: "#94a3b8", fontSize: "1.2vw" }}>Candidate A</span>
              </div>
              <div style={{ padding: "0.8vh 1.2vw" }}>
                <p style={{ color: "#64748b", fontSize: "1.1vw", marginBottom: "0.4vh" }}>Chamber Pressure vs Time</p>
                <svg viewBox="0 0 280 72" style={{ width: "100%", display: "block", background: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.4vw", marginBottom: "0.6vh" }}>
                  <line x1="20" y1="5" x2="20" y2="62" stroke="#e2e8f0" strokeWidth="1"/>
                  <line x1="20" y1="62" x2="270" y2="62" stroke="#e2e8f0" strokeWidth="1"/>
                  {[1,2,3].map(i => <line key={i} x1="20" y1={62-i*17} x2="270" y2={62-i*17} stroke="#f0f4f8" strokeWidth="1"/>)}
                  <polyline points="20,60 38,56 56,38 74,9 90,13 115,30 150,48 185,57 220,60 255,61" fill="none" stroke="#5b8cc8" strokeWidth="2.5" strokeLinejoin="round"/>
                  <line x1="74" y1="9" x2="74" y2="62" stroke="#ef4444" strokeWidth="1" strokeDasharray="3,2"/>
                  <text x="72" y="7" fontSize="6" fill="#ef4444" textAnchor="middle">Pmax</text>
                  <text x="22" y="70" fontSize="6" fill="#94a3b8">0 ms</text>
                  <text x="238" y="70" fontSize="6" fill="#94a3b8">3 ms</text>
                </svg>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.6vw" }}>
                  {[["Pmax","340 MPa"],["Muzzle vel.","910 m/s"],["Burn time","2.6 ms"]].map(([k,v]) => (
                    <div key={k} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.4vw", padding: "0.6vh 0.8vw" }}>
                      <p style={{ color: "#94a3b8", fontSize: "1.1vw" }}>{k}</p>
                      <p style={{ color: "#0f172a", fontWeight: 700, fontSize: "1.5vw" }}>{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <p className="font-body text-[1.7vw] mt-[0.8vh] text-center" style={{ color: "#4A5568" }}>Chamber pressure (top) · Projectile velocity (bottom)</p>
          </div>

          <div className="w-[30vw] flex flex-col gap-[2vh]">
            <p className="font-body text-[2.3vw] leading-snug" style={{ color: "#1A2332" }}>Available for gun platforms: Small Arms, Artillery, Mortar.</p>
            <div className="flex flex-col gap-[1.3vh]">
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <p className="font-display font-700 text-[2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>Ignition phase</p>
                <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Initial slow rise as primer ignites the propellant</p>
              </div>
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <p className="font-display font-700 text-[2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>Deflagration rise</p>
                <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Rapid pressure build as propellant burns</p>
              </div>
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw] border-l-[0.4vw]" style={{ background: "#EDEAE3", borderColor: "#C8A84B" }}>
                <p className="font-display font-700 text-[2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>Peak Pmax — labelled on chart</p>
                <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>NATO EPVAT limit overlaid if applicable</p>
              </div>
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <p className="font-display font-700 text-[2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>Burnout and decay</p>
                <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Pressure falls as propellant is exhausted</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
