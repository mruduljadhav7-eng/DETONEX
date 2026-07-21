export default function SlideNewDatabaseDepth() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 3 — Head-to-Head Comparison
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1vh" }}>
          Database Depth: No Rival Matches It
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 400, color: "#4A5568", marginBottom: "3.5vh" }}>
          All data bundled at install — no internet, no update servers, no data leaving the facility
        </div>

        <div style={{ display: "flex", gap: "2vw", marginBottom: "3.5vh" }}>
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "2.5vh 2vw", textAlign: "center" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "6vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "0.8vh" }}>2,100+</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.3 }}>Compounds in bundled database</div>
          </div>
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "2.5vh 2vw", textAlign: "center" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "6vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "0.8vh" }}>64</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.3 }}>Elements supported vs. EXPLO5's 52</div>
          </div>
          <div style={{ flex: 1, background: "#1A2332", borderRadius: "0.5vw", padding: "2.5vh 2vw", textAlign: "center" }}>
            <div style={{ fontFamily: "var(--font-display-family)", fontSize: "6vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "0.8vh" }}>1,500+</div>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 600, color: "#F8F7F4", lineHeight: 1.3 }}>NASA-7 thermodynamic gas-phase species</div>
          </div>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#EDEAE3" }}>
              <th style={{ textAlign: "left", padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#1A2332" }}>Platform</th>
              <th style={{ textAlign: "center", padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#1A2332" }}>Compound DB</th>
              <th style={{ textAlign: "center", padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#1A2332" }}>Elements</th>
              <th style={{ textAlign: "center", padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#1A2332" }}>Offline-Bundled</th>
              <th style={{ textAlign: "center", padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 700, color: "#1A2332" }}>Thermo Species</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ background: "#f0fdf4", borderBottom: "0.15vh solid #EDEAE3" }}>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 700, color: "#16a34a" }}>Detonex</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 700, color: "#16a34a", textAlign: "center" }}>2,100+</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 700, color: "#16a34a", textAlign: "center" }}>64</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 700, color: "#16a34a", textAlign: "center" }}>✓ Fully bundled</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 700, color: "#16a34a", textAlign: "center" }}>1,500+</td>
            </tr>
            <tr style={{ borderBottom: "0.15vh solid #EDEAE3" }}>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 600, color: "#4A5568" }}>EXPLO5</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568", textAlign: "center" }}>~600</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568", textAlign: "center" }}>52</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568", textAlign: "center" }}>Partial</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568", textAlign: "center" }}>~500</td>
            </tr>
            <tr style={{ background: "#FAFAF8", borderBottom: "0.15vh solid #EDEAE3" }}>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 600, color: "#4A5568" }}>CHEETAH</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568", textAlign: "center" }}>~400</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568", textAlign: "center" }}>~30</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#dc2626", textAlign: "center" }}>✗ Export controlled</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568", textAlign: "center" }}>~300</td>
            </tr>
            <tr>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 600, color: "#4A5568" }}>ProPEP / BurnSim</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568", textAlign: "center" }}>~100</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568", textAlign: "center" }}>~20</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568", textAlign: "center" }}>CLI / limited</td>
              <td style={{ padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#4A5568", textAlign: "center" }}>~100</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
