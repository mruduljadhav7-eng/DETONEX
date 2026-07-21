export default function SlideNewEnterpriseSecurity() {
  const roles = [
    { role: "Viewer", perms: "Read-only access to saved simulations and reports" },
    { role: "Engineer", perms: "Run simulations, save formulations, export reports" },
    { role: "Senior Engineer", perms: "All above + delete formulations, add custom ingredients, upload custom JWL" },
    { role: "Administrator", perms: "All above + user management, database backup, unlock restricted compounds" },
  ];

  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 5 — Strategic Fit
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1vh" }}>
          Enterprise Security &amp; Compliance Built-In
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 400, color: "#4A5568", marginBottom: "3vh" }}>
          Designed from day one for SCIF-grade deployment — not retrofitted
        </div>

        <div style={{ display: "flex", gap: "2.5vw", flex: 1 }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "1.6vh" }}>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#1A2332", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "0.5vh" }}>
              Data Security
            </div>
            {[
              { icon: "🔒", text: "AES-256 at-rest encryption at OS level" },
              { icon: "🔑", text: "bcrypt password hashing; JWT in HTTP-only cookies" },
              { icon: "📋", text: "Complete audit log of all simulation runs and database modifications" },
              { icon: "🚫", text: "No hardcoded credentials — admin seeded from environment variable at first launch" },
              { icon: "📵", text: "No external API calls, no update checks, no telemetry at runtime" },
            ].map((item, i) => (
              <div key={i} style={{ display: "flex", gap: "1vw", alignItems: "flex-start" }}>
                <span style={{ fontSize: "2.5vw", flexShrink: 0 }}>{item.icon}</span>
                <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", color: "#1A2332", lineHeight: 1.4 }}>{item.text}</div>
              </div>
            ))}

            <div style={{ background: "#1A2332", borderRadius: "0.5vw", padding: "2vh 1.8vw", marginTop: "1vh" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "1vh" }}>Regulatory Flags (India-specific)</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.6vh" }}>
                {[
                  "CWC Schedule 1 flags — administrator-gated access restriction",
                  "SCOMET dual-use category flags for restricted compounds",
                  "REACH / Indian CWC Act restricted precursor warnings",
                  "ITAR-adjacent export warning on formulations with controlled compounds",
                ].map((t, i) => (
                  <div key={i} style={{ fontFamily: "var(--font-body-family)", fontSize: "2.1vw", color: "rgba(248,247,244,0.85)", lineHeight: 1.4 }}>• {t}</div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ width: "0.15vw", background: "#EDEAE3" }} />

          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#1A2332", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: "2vh" }}>
              4-Tier Role-Based Access Control
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#1A2332" }}>
                  <th style={{ textAlign: "left", padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#C8A84B", width: "30%" }}>Role</th>
                  <th style={{ textAlign: "left", padding: "1.2vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.2vw", fontWeight: 700, color: "#F8F7F4" }}>Permissions</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((r, i) => (
                  <tr key={r.role} style={{ borderBottom: "0.15vh solid #EDEAE3", background: i % 2 === 0 ? "#FFFFFF" : "#F8F7F4" }}>
                    <td style={{ padding: "1.5vh 1.2vw", fontFamily: "var(--font-display-family)", fontSize: "2.4vw", fontWeight: 800, color: "#1A2332", verticalAlign: "top" }}>{r.role}</td>
                    <td style={{ padding: "1.5vh 1.2vw", fontFamily: "var(--font-body-family)", fontSize: "2.2vw", color: "#4A5568", lineHeight: 1.4 }}>{r.perms}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ background: "#EDEAE3", borderRadius: "0.5vw", padding: "1.8vh 1.5vw", marginTop: "2.5vh", borderLeft: "0.4vw solid #C8A84B" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.4vw", fontWeight: 600, color: "#1A2332", lineHeight: 1.4 }}>
                Fully documented in the System Administration Guide — meets DRDO programme office audit and sign-off requirements without additional configuration.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
