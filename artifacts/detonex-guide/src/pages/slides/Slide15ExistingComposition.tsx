const base = import.meta.env.BASE_URL;

export default function Slide15ExistingComposition() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[6vh] left-[5vw] right-[5vw]">
        <div className="flex items-center gap-[1.5vw] mb-[0.6vh]">
          <div className="w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>6</div>
          <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Step 6 — Optional</p>
        </div>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Existing Composition</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1">
            <div className="rounded-[0.6vw] overflow-hidden mb-[2vh]" style={{ border: "1px solid #e2e8f0", background: "#f5f7fa", fontSize: "1.6vw" }}>
              <div style={{ background: "#eef1f5", borderBottom: "1px solid #e2e8f0", padding: "1.2vh 1.5vw", display: "flex", alignItems: "center", gap: "0.8vw" }}>
                <span style={{ color: "#0f172a", display: "inline-block", transform: "rotate(90deg)", lineHeight: 1 }}>›</span>
                <span style={{ color: "#64748b", fontFamily: "monospace" }}>⚙</span>
                <span style={{ color: "#0f172a", fontWeight: 600 }}>Existing Composition</span>
                <span style={{ color: "#94a3b8", fontSize: "1.3vw" }}>(optional — enables physics computation)</span>
              </div>
              <div style={{ padding: "1.2vh 1.5vw" }}>
                <div style={{ display: "flex", gap: "1vw", paddingBottom: "0.8vh", borderBottom: "1px solid #e2e8f0", color: "#94a3b8", fontSize: "1.3vw" }}>
                  <span style={{ flex: 1 }}>Ingredient</span><span style={{ width: "8vw" }}>Mass %</span><span style={{ width: "3vw" }}></span>
                </div>
                {[["RDX","76.0"],["Paraffin Wax","5.0"],["Polystyrene","12.0"],["DOA Plasticizer","7.0"]].map(([n, p]) => (
                  <div key={n} style={{ display: "flex", alignItems: "center", gap: "1vw", padding: "0.9vh 0", borderBottom: "1px solid #f0f4f8" }}>
                    <span style={{ flex: 1, color: "#0f172a" }}>{n}</span>
                    <span style={{ width: "8vw", color: "#0f172a", fontFamily: "monospace" }}>{p}</span>
                    <span style={{ width: "3vw", color: "#ef4444", fontSize: "1.3vw" }}>✕</span>
                  </div>
                ))}
                <div style={{ paddingTop: "1.2vh", color: "#5b8cc8", cursor: "pointer" }}>+ Add ingredient</div>
              </div>
            </div>
            <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Click to expand the accordion. Enter ingredient names and mass fractions (%) for your baseline formulation.</p>
            </div>
          </div>

          <div className="w-[38vw] flex flex-col gap-[2vh]">
            <div className="flex items-start gap-[1.5vw]">
              <div className="flex-shrink-0 w-[2.8vw] h-[2.8vw] rounded-full flex items-center justify-center font-display font-700 text-[1.5vw]" style={{ background: "#1A2332", color: "#C8A84B" }}>1</div>
              <p className="font-body text-[2.3vw] pt-[0.3vw]" style={{ color: "#1A2332" }}>Enables physics computation on your given composition — see real outputs for a known formulation</p>
            </div>
            <div className="flex items-start gap-[1.5vw]">
              <div className="flex-shrink-0 w-[2.8vw] h-[2.8vw] rounded-full flex items-center justify-center font-display font-700 text-[1.5vw]" style={{ background: "#1A2332", color: "#C8A84B" }}>2</div>
              <p className="font-body text-[2.3vw] pt-[0.3vw]" style={{ color: "#1A2332" }}>AI engine uses it as a reference point — new candidates are generated as improvements or alternatives</p>
            </div>
            <div className="flex items-start gap-[1.5vw]">
              <div className="flex-shrink-0 w-[2.8vw] h-[2.8vw] rounded-full flex items-center justify-center font-display font-700 text-[1.5vw]" style={{ background: "#4A5568", color: "#F8F7F4" }}>—</div>
              <p className="font-body text-[2.3vw] pt-[0.3vw]" style={{ color: "#4A5568" }}>Leave blank to allow an unconstrained search across all compatible formulations</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
