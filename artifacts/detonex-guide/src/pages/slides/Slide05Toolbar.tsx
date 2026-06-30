export default function Slide05Toolbar() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Reference</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Toolbar Reference</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="grid gap-[1.8vh]" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div className="flex items-start gap-[1.5vw] p-[1.8vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
            <span className="font-display font-800 text-[2.2vw] w-[5vw] flex-shrink-0" style={{ color: "#C8A84B" }}>New</span>
            <span className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Start a fresh session</span>
          </div>
          <div className="flex items-start gap-[1.5vw] p-[1.8vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
            <span className="font-display font-800 text-[2.2vw] w-[5vw] flex-shrink-0" style={{ color: "#C8A84B" }}>Open</span>
            <span className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Load a saved session file</span>
          </div>
          <div className="flex items-start gap-[1.5vw] p-[1.8vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
            <span className="font-display font-800 text-[2.2vw] w-[5vw] flex-shrink-0" style={{ color: "#C8A84B" }}>Save</span>
            <span className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Store the current session</span>
          </div>
          <div className="flex items-start gap-[1.5vw] p-[1.8vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
            <span className="font-display font-800 text-[2.2vw] w-[5vw] flex-shrink-0" style={{ color: "#C8A84B" }}>Run</span>
            <span className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Execute the simulation (requires platform + objective)</span>
          </div>
          <div className="flex items-start gap-[1.5vw] p-[1.8vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
            <span className="font-display font-800 text-[2.2vw] w-[5vw] flex-shrink-0" style={{ color: "#C8A84B" }}>Compare</span>
            <span className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Open multi-candidate comparison view</span>
          </div>
          <div className="flex items-start gap-[1.5vw] p-[1.8vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
            <span className="font-display font-800 text-[2.2vw] w-[5vw] flex-shrink-0" style={{ color: "#C8A84B" }}>Export</span>
            <span className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Download results as CSV, PNG, or JSON</span>
          </div>
          <div className="flex items-start gap-[1.5vw] p-[1.8vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
            <span className="font-display font-800 text-[2.2vw] w-[5vw] flex-shrink-0" style={{ color: "#C8A84B" }}>Lab</span>
            <span className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Navigate to the Virtual Chemistry Lab</span>
          </div>
          <div className="flex items-start gap-[1.5vw] p-[1.8vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
            <span className="font-display font-800 text-[2.2vw] w-[5vw] flex-shrink-0" style={{ color: "#C8A84B" }}>Database</span>
            <span className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Open the material and formulation library</span>
          </div>
        </div>
      </div>
    </div>
  );
}
