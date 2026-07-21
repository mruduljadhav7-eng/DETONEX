export default function Slide15Reliability() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "7vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 3 — Head-to-Head Comparison
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "3.5vh" }}>
          Reliability &amp; Validation
        </div>

        {/* Accuracy metric cards */}
        <div style={{ display: "flex", gap: "2vw", marginBottom: "2.5vh" }}>
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "2vh 2vw", textAlign: "center" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "5.5vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "0.5vh" }}>±2%</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.3 }}>Isp accuracy vs. CEA reference</div>
          </div>
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "2vh 2vw", textAlign: "center" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "5.5vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "0.5vh" }}>±3%</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.3 }}>VoD accuracy vs. experimental data</div>
          </div>
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "2vh 2vw", textAlign: "center" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "5.5vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "0.5vh" }}>±5%</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.3 }}>Burn time uncertainty bound</div>
          </div>
        </div>

        {/* Speed callouts */}
        <div style={{ display: "flex", gap: "1.5vw", marginBottom: "2.5vh" }}>
          {[
            { label: "< 2 s", desc: "BKW single compound" },
            { label: "< 15 s", desc: "Full workflow, 5 components" },
            { label: "< 3 s", desc: "PDF report generated" },
          ].map((s) => (
            <div key={s.label} style={{ flex: 1, background: "#EDEAE3", borderRadius: "0.5vw", padding: "1.2vh 1.5vw", display: "flex", alignItems: "center", gap: "1.2vw", borderLeft: "0.4vw solid #C8A84B" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3.5vw", fontWeight: 800, color: "#C8A84B" }}>{s.label}</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", color: "#1A2332", fontWeight: 600 }}>{s.desc}</div>
            </div>
          ))}
        </div>

        {/* Validation source comparison */}
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#EDEAE3" }}>
              <th style={{ textAlign: "left", padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#1A2332", width: "20vw" }}>Platform</th>
              <th style={{ textAlign: "left", padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#1A2332" }}>Physics Foundation</th>
              <th style={{ textAlign: "left", padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#1A2332" }}>Validation Basis</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ background: "#f0fdf4", borderBottom: "0.15vh solid #EDEAE3" }}>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 700, color: "#16a34a" }}>Detonex</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332" }}>NASA CEA, Noble-Abel EOS, Arrhenius DSC, Vieille Law</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332" }}>Peer-reviewed sources + experimental cross-checks</td>
            </tr>
            <tr style={{ borderBottom: "0.15vh solid #EDEAE3" }}>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 600, color: "#4A5568" }}>EXPLO5</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568" }}>BKW EOS, thermochem equilibrium</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568" }}>NATO experimental database, EU partner labs</td>
            </tr>
            <tr style={{ background: "#FAFAF8", borderBottom: "0.15vh solid #EDEAE3" }}>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 600, color: "#4A5568" }}>CHEETAH</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568" }}>BKWC EOS variants, thermochem</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568" }}>LLNL classified experimental data (not public)</td>
            </tr>
            <tr style={{ borderBottom: "0.15vh solid #EDEAE3" }}>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 600, color: "#4A5568" }}>ProPEP</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568" }}>Chemical equilibrium (simplified)</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568" }}>Community-validated; no official SLA</td>
            </tr>
            <tr>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 600, color: "#4A5568" }}>BurnSim / ROCSIM</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568" }}>Empirical grain models only</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568" }}>Hobbyist test data; no published uncertainty bounds</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
