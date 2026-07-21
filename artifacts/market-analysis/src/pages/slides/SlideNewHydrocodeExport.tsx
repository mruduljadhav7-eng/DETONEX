export default function SlideNewHydrocodeExport() {
  const speeds = [
    { op: "BKW thermochemical solve (single compound)", time: "< 2 s" },
    { op: "BKW solve (5-component blend)", time: "< 8 s" },
    { op: "Interior ballistics integration", time: "< 1 s" },
    { op: "JWL curve fitting", time: "< 3 s" },
    { op: "Full workflow — all modules, 5 components", time: "< 15 s" },
    { op: "PDF report generation", time: "< 3 s" },
    { op: "Composition optimiser (150 generations)", time: "30–90 s" },
  ];

  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 5 — Strategic Fit
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1vh" }}>
          Hydrocode-Ready Export &amp; Performance
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 400, color: "#4A5568", marginBottom: "3vh" }}>
          Plug Detonex JWL outputs directly into the simulation codes your warhead teams already run
        </div>

        <div style={{ display: "flex", gap: "2.5vw", flex: 1 }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "1.8vh" }}>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#1A2332", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.5vh" }}>
              Hydrocode Export Formats
            </div>

            <div style={{ background: "#1A2332", borderRadius: "0.5vw", padding: "2.2vh 2vw", display: "flex", alignItems: "center", gap: "1.5vw" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 800, color: "#C8A84B", width: "8vw", flexShrink: 0 }}>LS-DYNA</div>
              <div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.2 }}>*MAT_HIGH_EXPLOSIVE_BURN + *EOS_JWL</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", color: "rgba(248,247,244,0.65)", marginTop: "0.3vh" }}>Ready-to-run .k keyword block</div>
              </div>
            </div>

            <div style={{ background: "#1A2332", borderRadius: "0.5vw", padding: "2.2vh 2vw", display: "flex", alignItems: "center", gap: "1.5vw" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 800, color: "#C8A84B", width: "8vw", flexShrink: 0 }}>AUTODYN</div>
              <div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.2 }}>JWL EOS table CSV</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", color: "rgba(248,247,244,0.65)", marginTop: "0.3vh" }}>Direct import into ANSYS AUTODYN</div>
              </div>
            </div>

            <div style={{ background: "#1A2332", borderRadius: "0.5vw", padding: "2.2vh 2vw", display: "flex", alignItems: "center", gap: "1.5vw" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "3vw", fontWeight: 800, color: "#C8A84B", width: "8vw", flexShrink: 0 }}>ABAQUS</div>
              <div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.2 }}>Material card export</div>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", color: "rgba(248,247,244,0.65)", marginTop: "0.3vh" }}>Dassault Systèmes ABAQUS Explicit</div>
              </div>
            </div>

            <div style={{ borderLeft: "0.3vw solid #C8A84B", paddingLeft: "1.5vw", marginTop: "1vh" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#1A2332", lineHeight: 1.4 }}>
                Eliminates manual re-keying — an engineer currently spends 4–6 hours per formulation change transcribing results into hydrocode inputs.
              </div>
            </div>
          </div>

          <div style={{ width: "0.15vw", background: "#EDEAE3" }} />

          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#1A2332", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "2vh" }}>
              Execution Speed (8-core recommended HW)
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                {speeds.map((s, i) => (
                  <tr key={i} style={{ borderBottom: "0.15vh solid #EDEAE3", background: i % 2 === 0 ? "#FFFFFF" : "#F8F7F4" }}>
                    <td style={{ padding: "1.1vh 1vw", fontFamily: "var(--font-body-family)", fontSize: "2.2vw", color: "#4A5568", lineHeight: 1.3 }}>{s.op}</td>
                    <td style={{ padding: "1.1vh 1vw", fontFamily: "var(--font-display-family)", fontSize: "2.5vw", fontWeight: 800, color: "#C8A84B", textAlign: "right", whiteSpace: "nowrap" }}>{s.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "1.8vh 1.5vw", marginTop: "2vh", borderLeft: "0.4vw solid #C8A84B" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#1A2332", lineHeight: 1.4 }}>
                Full compound-to-hydrocode workflow in under 15 seconds — vs. hours using disconnected legacy tools.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
