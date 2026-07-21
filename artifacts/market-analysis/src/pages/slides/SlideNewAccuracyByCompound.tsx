export default function SlideNewAccuracyByCompound() {
  const rows = [
    { compound: "TNT", formula: "C₇H₅N₃O₆", dcj: "< 0.5%", pcj: "< 1.0%", tier: "primary" },
    { compound: "RDX", formula: "C₃H₆N₆O₆", dcj: "< 0.8%", pcj: "< 1.5%", tier: "primary" },
    { compound: "HMX", formula: "C₄H₈N₈O₈", dcj: "< 0.6%", pcj: "< 1.2%", tier: "primary" },
    { compound: "PETN", formula: "C₅H₈N₄O₁₂", dcj: "< 0.7%", pcj: "< 1.3%", tier: "primary" },
    { compound: "TATB", formula: "C₆H₆N₆O₆", dcj: "< 1.0%", pcj: "< 2.0%", tier: "insensitive" },
    { compound: "CL-20", formula: "C₆H₆N₁₂O₁₂", dcj: "< 1.2%", pcj: "< 2.5%", tier: "advanced" },
  ];

  const tierColour: Record<string, string> = {
    primary: "#16a34a",
    insensitive: "#2563eb",
    advanced: "#7c3aed",
  };
  const tierLabel: Record<string, string> = {
    primary: "Primary HE",
    insensitive: "Insensitive HE",
    advanced: "Advanced HE",
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 3 — Head-to-Head Comparison
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1vh" }}>
          Verification-Grade Accuracy — By Compound
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 400, color: "#4A5568", marginBottom: "3vh" }}>
          BKW EOS calibrated to EXPLO5 V6 and validated against LLNL experimental data (Dobratz &amp; Crawford)
        </div>

        <div style={{ display: "flex", gap: "3vw", flex: 1 }}>
          <div style={{ flex: 2 }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#1A2332" }}>
                  <th style={{ textAlign: "left", padding: "1.5vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#C8A84B" }}>Compound</th>
                  <th style={{ textAlign: "left", padding: "1.5vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#F8F7F4" }}>Formula</th>
                  <th style={{ textAlign: "center", padding: "1.5vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#F8F7F4" }}>D_CJ error</th>
                  <th style={{ textAlign: "center", padding: "1.5vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#F8F7F4" }}>P_CJ error</th>
                  <th style={{ textAlign: "center", padding: "1.5vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#F8F7F4" }}>Category</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.compound} style={{ background: i % 2 === 0 ? "#FFFFFF" : "#F8F7F4", borderBottom: "0.15vh solid #EDEAE3" }}>
                    <td style={{ padding: "1.5vh 1.2vw", fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#1A2332" }}>{r.compound}</td>
                    <td style={{ padding: "1.5vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#4A5568" }}>{r.formula}</td>
                    <td style={{ padding: "1.5vh 1.2vw", fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#16a34a", textAlign: "center" }}>{r.dcj}</td>
                    <td style={{ padding: "1.5vh 1.2vw", fontFamily: "var(--font-display-family)", fontSize: "2.6vw", fontWeight: 800, color: "#16a34a", textAlign: "center" }}>{r.pcj}</td>
                    <td style={{ padding: "1.5vh 1.2vw", textAlign: "center" }}>
                      <span style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: tierColour[r.tier], background: tierColour[r.tier] + "18", padding: "0.3vh 0.8vw", borderRadius: "0.3vw" }}>
                        {tierLabel[r.tier]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "2vh", justifyContent: "center" }}>
            <div style={{ background: "#1A2332", borderRadius: "0.5vw", padding: "2.5vh 2vw" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.8vh" }}>Validation sources</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "rgba(248,247,244,0.85)", lineHeight: 1.5 }}>EXPLO5 V6 (OZM Research)</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "rgba(248,247,244,0.85)", lineHeight: 1.5 }}>Dobratz &amp; Crawford (LLNL Handbook)</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "rgba(248,247,244,0.85)", lineHeight: 1.5 }}>JANAF Thermochemical Tables, 4th ed.</div>
            </div>
            <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.5vh 2vw", borderLeft: "0.4vw solid #C8A84B" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#1A2332", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.8vh" }}>CI test suite</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#4A5568", lineHeight: 1.5 }}>18 CJ output fields validated per compound on every code release — accuracy regressions block deployment</div>
            </div>
            <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "2.5vh 2vw", borderLeft: "0.4vw solid #C8A84B" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#1A2332", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.8vh" }}>No competitor publishes this</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#4A5568", lineHeight: 1.5 }}>Per-compound accuracy tables are a Detonex-exclusive procurement data point</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
