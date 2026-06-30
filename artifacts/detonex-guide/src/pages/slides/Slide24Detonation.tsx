export default function Slide24Detonation() {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[6vw] right-[6vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 4 of 6</p>
        <h2 className="font-display font-800 text-[5.5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#F8F7F4" }}>Detonation Tab</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="flex-1 flex flex-col gap-[1.8vh]">
            <p className="font-body text-[2.2vw]" style={{ color: "rgba(248,247,244,0.7)" }}>Detonation properties computed via the BKW equation of state.</p>
            <div className="grid gap-[1.5vh]" style={{ gridTemplateColumns: "1fr 1fr" }}>
              {[
                ["VoD","Detonation velocity (m/s)","Brisance indicator"],
                ["PCJ","CJ pressure (GPa)","Detonation strength"],
                ["Qdet","Heat of detonation (kJ/kg)","Energy release"],
                ["Gurney","(2E)^0.5 (m/s)","Fragmentation model input"],
              ].map(([k,d,sub]) => (
                <div key={k} className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
                  <p className="font-display font-800 text-[2.8vw] mb-[0.3vh]" style={{ color: "#C8A84B" }}>{k}</p>
                  <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>{d}</p>
                  <p className="font-body text-[1.8vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.45)" }}>{sub}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="w-[34vw] flex-shrink-0 flex flex-col gap-[1.5vh]">
            <div className="rounded-[0.6vw] overflow-hidden" style={{ border: "1px solid #e2e8f0", background: "#f5f7fa", fontSize: "1.5vw" }}>
              <div style={{ background: "#eef1f5", borderBottom: "1px solid #e2e8f0", padding: "0.8vh 1.2vw", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#2563be", fontWeight: 700 }}>Detonation</span>
                <span style={{ color: "#94a3b8", fontSize: "1.2vw" }}>Candidate A</span>
              </div>
              <div style={{ padding: "0.8vh 1.2vw", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.7vw" }}>
                {[["VoD","7 820 m/s","Detonation velocity"],["PCJ","27.4 GPa","CJ pressure"],["Qdet","5 540 kJ/kg","Heat of detonation"],["Gurney","2 810 m/s","(2E)^0.5 fragment vel."],["TNT eq.","1.32","Mass equivalent"],["OB%","−21.5 %","Oxygen balance"]].map(([k,v,d]) => (
                  <div key={k} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "0.4vw", padding: "0.7vh 0.8vw" }}>
                    <p style={{ color: "#94a3b8", fontSize: "1.1vw" }}>{d}</p>
                    <p style={{ color: "#1a2332", fontWeight: 700, fontSize: "1.5vw" }}>{k}</p>
                    <p style={{ color: "#5b8cc8", fontWeight: 700, fontSize: "1.4vw" }}>{v}</p>
                  </div>
                ))}
              </div>
            </div>
            <p className="font-body text-[1.7vw] text-center" style={{ color: "rgba(200,168,75,0.6)" }}>VoD · PCJ · Qdet · Gurney · TNT equivalent</p>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#243044" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#C8A84B" }}>EOS model</p>
              <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.75)" }}>Becker-Kistiakowsky-Wilson (BKW) — calibrated for common secondary explosives.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
