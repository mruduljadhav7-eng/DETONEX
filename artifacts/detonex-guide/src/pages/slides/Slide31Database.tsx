export default function Slide31Database() {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Tool Reference</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Database — Material Library</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 flex flex-col gap-[1.5vh]">
            <div className="rounded-[0.6vw] overflow-hidden" style={{ border: "1px solid #e2e8f0", background: "#fff", fontSize: "1.3vw" }}>
              <div style={{ background: "#1a2332", padding: "0.7vh 1.2vw", display: "flex", alignItems: "center", gap: "0.8vw" }}>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: "1.2vw" }}>DETONEX</span>
                <span style={{ color: "#64748b" }}>›</span>
                <span style={{ color: "#6b97cc", fontSize: "1.2vw" }}>Reactant Database</span>
              </div>
              <div style={{ background: "#f8fafc", padding: "0.6vh 1.2vw", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", gap: "0.8vw" }}>
                <span style={{ color: "#0f172a", fontWeight: 700 }}>Reactant Database</span>
                <span style={{ color: "#94a3b8", fontSize: "1.1vw" }}>2,000 entries</span>
                <div style={{ marginLeft: "auto", display: "flex", gap: "0.5vw" }}>
                  <div style={{ border: "1px solid #e2e8f0", borderRadius: "0.3vw", padding: "0.2vh 0.7vw", color: "#94a3b8", fontSize: "1.1vw" }}>🔍 Search…</div>
                  <div style={{ border: "1px solid #e2e8f0", borderRadius: "0.3vw", padding: "0.2vh 0.7vw", color: "#64748b", fontSize: "1.1vw" }}>All classes ▾</div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "0.5fr 3.5fr 2fr 1.5fr 1.5fr 1.5fr", padding: "0.4vh 1.2vw", background: "#f8fafc", borderBottom: "1px solid #e2e8f0", color: "#94a3b8", fontSize: "1.1vw", gap: "0.5vw" }}>
                <span>#</span><span>Name</span><span>Class</span><span>Formula</span><span>CAS</span><span>Hf (kJ/mol)</span>
              </div>
              {[
                ["1","1-Amino-3-nitroguanidine (ANGu)","HE Secondary","CH5N5O2","CAS-mix","+55.0","#ef4444"],
                ["2","1-Methyl-2-undecylimidazolium chloride","Curing Agent","C15H29ClN2","CAS-mix","—","#3b82f6"],
                ["3","1-Methyl-4,5-dinitroimidazole (MDNI)","HE Secondary","C4H4N4O4","CAS-mix","−20.0","#ef4444"],
                ["4","1-Nitropropane","Specialty","C3H7NO2","108-03-2","−163.0","#6b7280"],
                ["5","1,2-Dichloroethane","Specialty","C2H4Cl2","107-06-2","−167.0","#6b7280"],
                ["6","1,2,4-Butanetriol","Curing Agent","C4H10O3","42890-76-6","—","#3b82f6"],
              ].map(([num,name,cls,formula,cas,hf,clr]) => (
                <div key={num as string} style={{ display: "grid", gridTemplateColumns: "0.5fr 3.5fr 2fr 1.5fr 1.5fr 1.5fr", padding: "0.4vh 1.2vw", borderBottom: "1px solid #f0f4f8", alignItems: "center", gap: "0.5vw" }}>
                  <span style={{ color: "#94a3b8" }}>{num}</span>
                  <span style={{ color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name as string}</span>
                  <span><span style={{ background: (clr as string) + "20", color: clr as string, border: `1px solid ${clr as string}40`, borderRadius: "0.25vw", padding: "0.1vh 0.4vw", fontSize: "1.1vw", whiteSpace: "nowrap" }}>{cls as string}</span></span>
                  <span style={{ color: "#0f172a", fontFamily: "monospace", fontSize: "1.1vw" }}>{formula}</span>
                  <span style={{ color: "#64748b", fontSize: "1.1vw" }}>{cas as string}</span>
                  <span style={{ color: (hf as string).startsWith("+") ? "#ef4444" : (hf as string).startsWith("−") ? "#3b82f6" : "#94a3b8", fontWeight: 600, fontSize: "1.1vw" }}>{hf as string}</span>
                </div>
              ))}
            </div>
            <p className="font-body text-[1.7vw] text-center" style={{ color: "#4A5568" }}>2,001 ingredients · CAS · ΔHf° · density · OB% · UN class</p>
          </div>

          <div className="w-[30vw] flex flex-col gap-[2vh] justify-center">
            <div className="flex gap-[2vw] mb-[0.5vh]">
              <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#1A2332" }}>
                <p className="font-display font-800 text-[4.5vw] leading-none" style={{ color: "#C8A84B" }}>2,001</p>
                <p className="font-body text-[1.9vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.7)" }}>Ingredients</p>
              </div>
              <div className="flex-1 p-[2.5vh_2vw] rounded-[0.8vw] text-center" style={{ background: "#1A2332" }}>
                <p className="font-display font-800 text-[4.5vw] leading-none" style={{ color: "#C8A84B" }}>525</p>
                <p className="font-body text-[1.9vw] mt-[0.5vh]" style={{ color: "rgba(248,247,244,0.7)" }}>Reactions</p>
              </div>
            </div>
            {[
              "CEA engine reference data for combustion products",
              "Search by ingredient name, CAS number, or UN hazard class",
              "Use as reference when entering the Existing Composition field",
            ].map((t) => (
              <div key={t} className="flex items-center gap-[1.5vw] p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
                <div className="w-[0.5vw] h-[3vh] rounded flex-shrink-0" style={{ background: "#C8A84B" }} />
                <p className="font-body text-[2.1vw]" style={{ color: "#1A2332" }}>{t}</p>
              </div>
            ))}
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Access</p>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Database button in the toolbar. Opens as a panel alongside the main designer.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
