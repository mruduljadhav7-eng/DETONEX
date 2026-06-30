import Callout from "../../components/Callout";

export default function Slide19ResultsModal() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#1A2332" }}>
      <div className="absolute top-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[7vh] left-[6vw] right-[6vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Results</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#F8F7F4" }}>The Results Modal — Structure</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="w-[22vw] relative flex flex-col gap-[1.5vh]">
            <p className="font-display font-700 text-[2.2vw] mb-[0.5vh]" style={{ color: "#C8A84B" }}>Left sidebar</p>
            <div className="relative p-[1.8vh_1.5vw] rounded-[0.5vw]" style={{ background: "#243044" }}>
              <Callout number={1} top="50%" left="-0.2vw" direction="left" label="Result tabs" dark lineWidth="2.2vw" />
              <p className="font-body text-[2vw]" style={{ color: "rgba(248,247,244,0.85)" }}>Vertical result tabs (Overview, Rocket Performance, IB, Detonation, Stability, Sensitivity)</p>
            </div>
            <div className="relative p-[1.8vh_1.5vw] rounded-[0.5vw]" style={{ background: "#243044" }}>
              <Callout number={2} top="50%" left="-0.2vw" direction="left" label="Candidate select" dark lineWidth="2.2vw" />
              <p className="font-body text-[2vw] font-600 mb-[0.5vh]" style={{ color: "#C8A84B" }}>Candidate buttons</p>
              <div className="flex gap-[0.8vw]">
                <div className="w-[4vw] py-[0.6vh] rounded text-center font-display font-800 text-[2vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>A</div>
                <div className="w-[4vw] py-[0.6vh] rounded text-center font-display font-800 text-[2vw]" style={{ background: "#243044", color: "rgba(248,247,244,0.5)", border: "1px solid rgba(200,168,75,0.3)" }}>B</div>
                <div className="w-[4vw] py-[0.6vh] rounded text-center font-display font-800 text-[2vw]" style={{ background: "#243044", color: "rgba(248,247,244,0.5)", border: "1px solid rgba(200,168,75,0.3)" }}>C</div>
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col gap-[1.5vh]">
            <p className="font-display font-700 text-[2.2vw] mb-[0.5vh]" style={{ color: "#C8A84B" }}>Right panel — six result tabs</p>
            <div className="relative grid gap-[1vh]" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
              <Callout number={3} top="-1.4vh" left="0" direction="right" label="Six independent tabs" dark lineWidth="3vw" />
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw] mt-[2.2vh]" style={{ background: "#243044" }}>
                <p className="font-display font-700 text-[2vw]" style={{ color: "#F8F7F4" }}>Overview</p>
                <p className="font-body text-[1.8vw] mt-[0.3vh]" style={{ color: "rgba(248,247,244,0.55)" }}>Composition summary</p>
              </div>
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw] mt-[2.2vh]" style={{ background: "#243044" }}>
                <p className="font-display font-700 text-[2vw]" style={{ color: "#F8F7F4" }}>Rocket Perf.</p>
                <p className="font-body text-[1.8vw] mt-[0.3vh]" style={{ color: "rgba(248,247,244,0.55)" }}>Isp, thrust, C*</p>
              </div>
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#243044" }}>
                <p className="font-display font-700 text-[2vw]" style={{ color: "#F8F7F4" }}>Interior Bal.</p>
                <p className="font-body text-[1.8vw] mt-[0.3vh]" style={{ color: "rgba(248,247,244,0.55)" }}>Pressure, velocity</p>
              </div>
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#243044" }}>
                <p className="font-display font-700 text-[2vw]" style={{ color: "#F8F7F4" }}>Detonation</p>
                <p className="font-body text-[1.8vw] mt-[0.3vh]" style={{ color: "rgba(248,247,244,0.55)" }}>VoD, PCJ, TNT eq.</p>
              </div>
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#243044" }}>
                <p className="font-display font-700 text-[2vw]" style={{ color: "#F8F7F4" }}>Stability</p>
                <p className="font-body text-[1.8vw] mt-[0.3vh]" style={{ color: "rgba(248,247,244,0.55)" }}>Shelf-life, thermal</p>
              </div>
              <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#243044" }}>
                <p className="font-display font-700 text-[2vw]" style={{ color: "#F8F7F4" }}>Sensitivity</p>
                <p className="font-body text-[1.8vw] mt-[0.3vh]" style={{ color: "rgba(248,247,244,0.55)" }}>Impact, friction, ESD</p>
              </div>
            </div>
            <div className="mt-[1vh] p-[1.8vh_2vw] rounded-[0.5vw]" style={{ background: "rgba(200,168,75,0.12)", border: "1px solid rgba(200,168,75,0.3)" }}>
              <p className="font-body text-[2.1vw]" style={{ color: "rgba(248,247,244,0.8)" }}>Each candidate (A, B, C) has an independent result set — switching candidates reloads all six tabs for that formulation.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
