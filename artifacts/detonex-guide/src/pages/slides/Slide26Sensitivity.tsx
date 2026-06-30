export default function Slide26Sensitivity() {
  const base = import.meta.env.BASE_URL;
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results Tab 6 of 6</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Sensitivity Tab</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1">
            <p className="font-body text-[2.2vw] mb-[2.5vh]" style={{ color: "#4A5568" }}>Mechanical and electrostatic sensitivity ratings for handling, transport, and storage classification.</p>
            <div className="grid gap-[1.5vh]" style={{ gridTemplateColumns: "1fr 1fr" }}>
              {[
                ["Impact","Drop-hammer impact sensitivity (J)"],
                ["Friction","BAM friction sensitivity (N)"],
                ["ESD","Electrostatic discharge threshold (mJ)"],
                ["UN Class","Recommended UN transport classification"],
              ].map(([k,d]) => (
                <div key={k} className="p-[2vh_1.8vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
                  <p className="font-display font-700 text-[2.2vw] mb-[0.3vh]" style={{ color: "#1A2332" }}>{k}</p>
                  <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>{d}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="w-[34vw] flex-shrink-0 flex flex-col gap-[1vh]">
            <img
              src={`${base}screenshot-results-sensitivity.jpg`}
              alt="Detonex Sensitivity tab showing impact, friction, ESD and UN class ratings"
              className="w-full rounded-[0.6vw]"
              style={{ border: "1px solid rgba(26,35,50,0.15)" }}
            />
            <p className="font-body text-[1.7vw] text-center" style={{ color: "#4A5568" }}>Impact · Friction · ESD · UN Class · comparative ratings</p>
            <div className="p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
              <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Results cross-referenced to BAM Federal Institute test standards for regulatory filings.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
