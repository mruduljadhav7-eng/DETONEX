export default function DetonexResultsIB() {
  const pressurePts = [[0,0.1],[0.5,85],[1,280],[1.5,380],[2,340],[2.8,200],[3.5,100],[4.5,30],[6,5]];
  const velPts = [[0,0],[1,180],[2,560],[3,720],[4,780],[4.5,795],[6,800]];
  const pw = 400, ph = 130;
  const pXmax = 6, pYmax = 420;
  const px = (x: number) => 40 + (x / pXmax) * (pw - 60);
  const py = (y: number) => ph - 14 - (y / pYmax) * (ph - 28);
  const pdPath = pressurePts.map(([x,y],i)=>`${i===0?'M':'L'}${px(x)},${py(y)}`).join(' ');
  const vdPath = velPts.map(([x,y],i)=>`${i===0?'M':'L'}${px(x)},${py(y * pYmax/820)}`).join(' ');
  return (
    <div style={{ width: 700, background: "#0f1117", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ height: 40, background: "#141820", borderBottom: "1px solid #1e2535", display: "flex", alignItems: "center", padding: "0 16px", gap: 8 }}>
        <span style={{ color: "#C8A84B", fontWeight: 700, fontSize: 12, letterSpacing: 1 }}>DETONEX</span>
        <span style={{ color: "#4a5568", fontSize: 11 }}>Results / Interior Ballistics / Candidate A</span>
      </div>
      <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
        {/* Chamber Pressure chart */}
        <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "10px 12px" }}>
          <div style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>Chamber Pressure vs Time</div>
          <svg width={pw} height={ph} style={{ display: "block" }}>
            {[100,200,300,400].map(v=>(
              <g key={v}>
                <line x1={40} y1={py(v)} x2={pw-20} y2={py(v)} stroke="#1e2535" strokeWidth={1}/>
                <text x={34} y={py(v)+4} textAnchor="end" fill="#4a5568" fontSize={9}>{v}</text>
              </g>
            ))}
            {[0,2,4,6].map(v=>(
              <text key={v} x={px(v)} y={ph-1} textAnchor="middle" fill="#4a5568" fontSize={9}>{v}ms</text>
            ))}
            <text x={10} y={ph/2} textAnchor="middle" fill="#4a5568" fontSize={9} transform={`rotate(-90,10,${ph/2})`}>MPa</text>
            <path d={`${pdPath} L${px(6)},${py(0)} L${px(0)},${py(0)} Z`} fill="#C8A84B22"/>
            <path d={pdPath} fill="none" stroke="#C8A84B" strokeWidth={2}/>
            <line x1={px(1.5)} y1={py(0)} x2={px(1.5)} y2={py(380)} stroke="#C8A84B55" strokeDasharray="3,3" strokeWidth={1}/>
            <text x={px(1.5)+4} y={py(380)-4} fill="#C8A84B" fontSize={9}>Pmax 380 MPa</text>
          </svg>
        </div>
        {/* Velocity chart */}
        <div style={{ background: "#141820", border: "1px solid #1e2535", borderRadius: 6, padding: "10px 12px" }}>
          <div style={{ color: "#6b7a99", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>Projectile Velocity vs Time</div>
          <svg width={pw} height={ph} style={{ display: "block" }}>
            {[200,400,600,800].map(v=>(
              <g key={v}>
                <line x1={40} y1={py(v * pYmax/820)} x2={pw-20} y2={py(v * pYmax/820)} stroke="#1e2535" strokeWidth={1}/>
                <text x={34} y={py(v * pYmax/820)+4} textAnchor="end" fill="#4a5568" fontSize={9}>{v}</text>
              </g>
            ))}
            {[0,2,4,6].map(v=>(
              <text key={v} x={px(v)} y={ph-1} textAnchor="middle" fill="#4a5568" fontSize={9}>{v}ms</text>
            ))}
            <text x={10} y={ph/2} textAnchor="middle" fill="#4a5568" fontSize={9} transform={`rotate(-90,10,${ph/2})`}>m/s</text>
            <path d={`${vdPath} L${px(6)},${py(0)} L${px(0)},${py(0)} Z`} fill="#9aaccc22"/>
            <path d={vdPath} fill="none" stroke="#9aaccc" strokeWidth={2}/>
            <line x1={px(4.5)} y1={py(0)} x2={px(4.5)} y2={py(795 * pYmax/820)} stroke="#9aaccc55" strokeDasharray="3,3" strokeWidth={1}/>
            <text x={px(4.5)+4} y={py(795 * pYmax/820)-4} fill="#9aaccc" fontSize={9}>MV 795 m/s</text>
          </svg>
        </div>
      </div>
    </div>
  );
}
