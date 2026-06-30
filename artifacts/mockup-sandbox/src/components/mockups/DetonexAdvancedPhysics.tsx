export default function DetonexAdvancedPhysics() {
  return (
    <div style={{ width: 620, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px" }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 13, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ marginLeft: 16, color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>/ Advanced Physics Settings</span>
        <span style={{ marginLeft: "auto", color: "#7a8ba8", fontSize: 10, background: "#1e2535", padding: "2px 8px", borderRadius: 3 }}>Advanced Mode</span>
      </div>
      <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ color: "#4a5568", fontSize: 10, textTransform: "uppercase", letterSpacing: 2 }}>ADVANCED PHYSICS SETTINGS — Step 7 (Optional)</div>
        <div style={{ background: "#141820", border: "1px solid #C8A84B55", borderRadius: 6, overflow: "hidden" }}>
          <div style={{ padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #1e2535" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ color: "#C8A84B", fontSize: 13 }}>▾</span>
              <span style={{ color: "#9aaccc", fontSize: 12, fontWeight: 600 }}>Advanced Physics Settings</span>
            </div>
          </div>
          <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 14 }}>
            {/* Burn rate law */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>Burn Rate Law (Vieille)  r = a · Pⁿ</label>
              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ color: "#4a5568", fontSize: 10, marginBottom: 4 }}>Coefficient a</div>
                  <div style={{ background: "#0f1117", border: "1px solid #1e2535", borderRadius: 5, padding: "7px 10px", color: "#9aaccc", fontSize: 12, fontFamily: "monospace" }}>0.0340</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ color: "#4a5568", fontSize: 10, marginBottom: 4 }}>Exponent n</div>
                  <div style={{ background: "#0f1117", border: "1px solid #1e2535", borderRadius: 5, padding: "7px 10px", color: "#9aaccc", fontSize: 12, fontFamily: "monospace" }}>0.850</div>
                </div>
              </div>
            </div>
            {/* Chamber geometry */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>Chamber Geometry</label>
              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ color: "#4a5568", fontSize: 10, marginBottom: 4 }}>Bore diameter (mm)</div>
                  <div style={{ background: "#0f1117", border: "1px solid #1e2535", borderRadius: 5, padding: "7px 10px", color: "#9aaccc", fontSize: 12, fontFamily: "monospace" }}>7.62</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ color: "#4a5568", fontSize: 10, marginBottom: 4 }}>Case volume (cm³)</div>
                  <div style={{ background: "#0f1117", border: "1px solid #1e2535", borderRadius: 5, padding: "7px 10px", color: "#9aaccc", fontSize: 12, fontFamily: "monospace" }}>3.36</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ color: "#4a5568", fontSize: 10, marginBottom: 4 }}>Projectile mass (g)</div>
                  <div style={{ background: "#0f1117", border: "1px solid #1e2535", borderRadius: 5, padding: "7px 10px", color: "#9aaccc", fontSize: 12, fontFamily: "monospace" }}>9.5</div>
                </div>
              </div>
            </div>
            {/* Initial conditions */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ color: "#6b7a99", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>Initial Conditions</label>
              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ color: "#4a5568", fontSize: 10, marginBottom: 4 }}>Temperature (°C)</div>
                  <div style={{ background: "#0f1117", border: "1px solid #1e2535", borderRadius: 5, padding: "7px 10px", color: "#9aaccc", fontSize: 12, fontFamily: "monospace" }}>21</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ color: "#4a5568", fontSize: 10, marginBottom: 4 }}>Ambient pressure (kPa)</div>
                  <div style={{ background: "#0f1117", border: "1px solid #1e2535", borderRadius: 5, padding: "7px 10px", color: "#9aaccc", fontSize: 12, fontFamily: "monospace" }}>101.3</div>
                </div>
              </div>
            </div>
            {/* BKW EOS - Expert only */}
            <div style={{ background: "#0f1117", border: "1px solid #C8A84B33", borderRadius: 6, padding: "10px 12px", display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ color: "#C8A84B", fontSize: 12 }}>🔒</span>
              <div>
                <div style={{ color: "#C8A84B", fontSize: 11, fontWeight: 600 }}>BKW EOS Calibration — Expert mode only</div>
                <div style={{ color: "#4a5568", fontSize: 10, marginTop: 2 }}>Alpha, beta, kappa, theta coefficients unlock in Expert mode.</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
