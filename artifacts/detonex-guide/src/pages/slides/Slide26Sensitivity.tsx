export default function Slide26Sensitivity() {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 6 of 6</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Sensitivity Tab</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1">
            <p className="font-body text-[2.2vw] mb-[2.5vh]" style={{ color: "#4A5568" }}>Mechanical and electrostatic sensitivity ratings for handling, transport, and storage classification.</p>
            <div className="grid gap-[1.5vh]" style={{ gridTemplateColumns: "1fr 1fr" }}>
              {[
                ["Impact","Drop-hammer impact sensitivity (J)"],
                ["Friction","BAM friction sensitivity (N)"],
                ["ESD","Electrostatic discharge threshold (mJ)"],
                ["UN Class","Recommended UN transport classification"],
              ].map(([k,d]) => (
                <div key={k} className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
                  <p className="font-display font-700 text-[2.2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>{k}</p>
                  <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>{d}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="w-[34vw] flex-shrink-0 flex flex-col gap-[1vh]">
            <div className="rounded-[0.6vw] overflow-hidden" style={{ border: "1px solid #e2e8f0", background: "#f5f7fa", fontSize: "1.5vw" }}>
              <div style={{ background: "#eef1f5", borderBottom: "1px solid #e2e8f0", padding: "0.8vh 1.2vw", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#2563be", fontWeight: 700 }}>Sensitivity</span>
                <span style={{ color: "#94a3b8", fontSize: "1.2vw" }}>Candidate A</span>
              </div>
              <div style={{ padding: "0.8vh 1.2vw" }}>
                {[["Impact","≥ 7 J","BAM drop-hammer","#f97316",60],["Friction","≥ 80 N","BAM friction plate","#eab308",72],["ESD","≥ 0.1 mJ","ESD spark gap","#f97316",38],["UN Class","1.1D","Transport hazard class","#64748b",0]].map(([k,v,d,clr,pct]) => (
                  <div key={String(k)} style={{ display: "flex", alignItems: "center", gap: "1vw", padding: "0.8vh 0.8vw", marginBottom: "0.5vh", background: "#fff", borderRadius: "0.4vw", border: "1px solid #e2e8f0" }}>
                    <div style={{ width: "5vw", flexShrink: 0 }}>
                      <p style={{ color: "#94a3b8", fontSize: "1.1vw" }}>{String(k)}</p>
                      <p style={{ color: clr as string, fontWeight: 700, fontSize: "1.5vw", lineHeight: 1.1 }}>{String(v)}</p>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ height: "0.8vh", background: "#f0f4f8", borderRadius: "0.5vw", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${pct}%`, background: clr as string, borderRadius: "0.5vw" }}></div>
                      </div>
                    </div>
                    <span style={{ color: "#64748b", fontSize: "1.1vw", width: "9vw", textAlign: "right" }}>{String(d)}</span>
                  </div>
                ))}
              </div>
            </div>
            <p className="font-body text-[1.7vw] text-center" style={{ color: "#4A5568" }}>Impact · Friction · ESD · UN Class · comparative ratings</p>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Results cross-referenced to BAM Federal Institute test standards for regulatory filings.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
