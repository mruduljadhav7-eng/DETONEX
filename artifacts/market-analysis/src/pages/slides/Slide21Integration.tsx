export default function Slide21Integration() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />
      <div className="relative h-full flex flex-col" style={{ paddingLeft: "6vw", paddingRight: "6vw", paddingTop: "4.5vh", paddingBottom: "4vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 5 — Strategic Fit
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1vh" }}>
          Integration &amp; Deployment
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 400, color: "#4A5568", marginBottom: "4vh" }}>
          Three deployment modes — each designed for a different operational environment
        </div>

        <div style={{ display: "flex", gap: "2vw", flex: 1 }}>
          {/* Mode 1 */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ background: "#C8A84B", padding: "2.5vh 2vw", borderRadius: "0.5vw 0.5vw 0 0" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, marginBottom: "0.5vh" }}>Desktop — Air-Gapped</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#1A2332", opacity: 0.75 }}>For classified lab environments</div>
            </div>
            <div style={{ background: "#EDEAE3", padding: "2.5vh 2vw", borderRadius: "0 0 0.5vw 0.5vw", flex: 1, display: "flex", flexDirection: "column", gap: "1.5vh" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Windows / Linux installer with local Python ballistics engine</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>No internet dependency — all computation local</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Suitable for DRDO and OFB air-gapped networks</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Data stays on-premises; no telemetry</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Licence validated offline via hardware token</div>
            </div>
          </div>

          {/* Mode 2 */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ background: "#1A2332", padding: "2.5vh 2vw", borderRadius: "0.5vw 0.5vw 0 0" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.8vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "0.5vh" }}>Private Cloud — On-Prem Server</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "rgba(248,247,244,0.65)" }}>For programme-scale multi-user access</div>
            </div>
            <div style={{ background: "#EDEAE3", padding: "2.5vh 2vw", borderRadius: "0 0 0.5vw 0.5vw", flex: 1, display: "flex", flexDirection: "column", gap: "1.5vh" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Docker-containerised backend on organisation's own server</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Multi-seat concurrent access via internal network</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>LDAP / Active Directory SSO compatible</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Audit logging for compliance programmes</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Valyris-managed updates — no IT burden</div>
            </div>
          </div>

          {/* Mode 3 */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ background: "#C8A84B", padding: "2.5vh 2vw", borderRadius: "0.5vw 0.5vw 0 0" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, marginBottom: "0.5vh" }}>SaaS — India Data Residency</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#1A2332", opacity: 0.75 }}>For academic and private sector users</div>
            </div>
            <div style={{ background: "#EDEAE3", padding: "2.5vh 2vw", borderRadius: "0 0 0.5vw 0.5vw", flex: 1, display: "flex", flexDirection: "column", gap: "1.5vh" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Hosted on AWS Mumbai / Azure India — data never leaves India</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Browser-based access; no install required</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>99.9% uptime SLA with monitoring</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Monthly or annual billing; instant provisioning</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>ISO 27001-aligned security controls</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
