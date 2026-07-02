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
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", fontWeight: 400, color: "#4A5568", marginBottom: "3.5vh" }}>
          Three deployment modes — each engineered for a different operational environment
        </div>

        <div style={{ display: "flex", gap: "2vw", flex: 1 }}>
          {/* Mode 1 — On-Premise Air-Gapped */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ background: "#C8A84B", padding: "2.5vh 2vw", borderRadius: "0.5vw 0.5vw 0 0" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, marginBottom: "0.5vh" }}>On-Premise — Air-Gapped</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#1A2332", opacity: 0.75 }}>For classified lab environments</div>
            </div>
            <div style={{ background: "#EDEAE3", padding: "2.5vh 2vw", borderRadius: "0 0 0.5vw 0.5vw", flex: 1, display: "flex", flexDirection: "column", gap: "1.5vh" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Windows / Linux installer; local Python ballistics engine</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>No internet dependency — all computation on-site</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Suitable for DRDO and OFB air-gapped networks</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Data never leaves the facility; no telemetry</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Licence validated offline via hardware token</div>
            </div>
          </div>

          {/* Mode 2 — Private Cloud NIC/MeitY */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ background: "#1A2332", padding: "2.5vh 2vw", borderRadius: "0.5vw 0.5vw 0 0" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.8vw", fontWeight: 800, color: "#C8A84B", lineHeight: 1, marginBottom: "0.5vh" }}>Private Cloud — NIC / MeitY</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "rgba(248,247,244,0.65)" }}>For programme-scale multi-seat access</div>
            </div>
            <div style={{ background: "#EDEAE3", padding: "2.5vh 2vw", borderRadius: "0 0 0.5vw 0.5vw", flex: 1, display: "flex", flexDirection: "column", gap: "1.5vh" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Hosted on NIC Cloud or MeitY-empanelled vendor (data stays in India)</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Multi-seat concurrent access over VPN or internal network</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>LDAP / Active Directory SSO compatible</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Full audit log for DPSU compliance programmes</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Valyris-managed updates — zero IT burden on customer</div>
            </div>
          </div>

          {/* Mode 3 — Hybrid Flex */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ background: "#C8A84B", padding: "2.5vh 2vw", borderRadius: "0.5vw 0.5vw 0 0" }}>
              <div style={{ fontFamily: "var(--font-display-family)", fontSize: "2.8vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, marginBottom: "0.5vh" }}>Hybrid — Flex Deployment</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.3vw", fontWeight: 600, color: "#1A2332", opacity: 0.75 }}>For academic and private sector orgs</div>
            </div>
            <div style={{ background: "#EDEAE3", padding: "2.5vh 2vw", borderRadius: "0 0 0.5vw 0.5vw", flex: 1, display: "flex", flexDirection: "column", gap: "1.5vh" }}>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Core compute on-premise; collaboration layer in cloud</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Works offline; auto-syncs results when connected</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Browser-based UI — no desktop install for review users</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>Configurable data residency — India regions only</div>
              <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2.5vw", color: "#1A2332", lineHeight: 1.4 }}>ISO 27001-aligned security controls throughout</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
